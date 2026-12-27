"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import {
  autoMapHeaders,
  buildMappedClientRows,
  CLIENT_IMPORT_FIELDS,
  parseTabularText,
  type ClientImportField,
} from "@/lib/client-import";

interface ClientImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

interface ImportApiResponse {
  summary: {
    total: number;
    created: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  errors: { rowNumber: number; message: string }[];
  error?: string;
}

export function ClientImportModal({ open, onClose, onImported }: ClientImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"upload" | "preview" | "done">("upload");
  const [fileName, setFileName] = useState("");
  const [pasteMode, setPasteMode] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<number, ClientImportField | "">>({});
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportApiResponse | null>(null);

  const previewRows = useMemo(
    () => buildMappedClientRows(rawRows, mapping),
    [rawRows, mapping],
  );

  const validRows = useMemo(
    () => previewRows.filter((r) => r.data !== null),
    [previewRows],
  );

  const invalidRows = useMemo(
    () => previewRows.filter((r) => r.data === null),
    [previewRows],
  );

  if (!open) return null;

  function resetAll() {
    setStep("upload");
    setFileName("");
    setPasteMode(false);
    setPastedText("");
    setParseError(null);
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setDuplicateMode("skip");
    setSubmitting(false);
    setSubmitError(null);
    setResult(null);
  }

  function handleClose() {
    if (result && (result.summary.created > 0 || result.summary.updated > 0)) {
      onImported();
    }
    resetAll();
    onClose();
  }

  function ingestText(text: string, sourceLabel: string) {
    setParseError(null);
    const parsed = parseTabularText(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setParseError(
        "No customer rows detected. Make sure your file includes a header row and at least one data row.",
      );
      return;
    }
    if (parsed.rows.length > 500) {
      setParseError(
        `This file has ${parsed.rows.length} rows. Please split imports into batches of up to 500 customers.`,
      );
      return;
    }
    setFileName(sourceLabel);
    setHeaders(parsed.headers);
    setRawRows(parsed.rows);
    setMapping(autoMapHeaders(parsed.headers));
    setSubmitError(null);
    setStep("preview");
  }

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      setParseError(
        "Excel binary (.xlsx/.xls) detected — in Excel click File → Save As → CSV (UTF-8), or copy & paste the rows directly using the Paste option below.",
      );
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setParseError("File is larger than 4 MB. Please upload a smaller CSV batch.");
      return;
    }
    try {
      const content = await file.text();
      ingestText(content, file.name);
    } catch {
      setParseError("Could not read the selected file.");
    }
  }

  async function handleRunImport() {
    if (validRows.length === 0) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/v1/clients/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duplicateMode,
          rows: validRows.map((r) => r.data),
        }),
      });

      const payload = (await response.json()) as ImportApiResponse;
      if (!response.ok) {
        setSubmitError(payload.error || "Import failed. Please review your data and try again.");
        return;
      }

      setResult(payload);
      setStep("done");
    } catch {
      setSubmitError("Network error while importing clients.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-import-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#DCF6E8] text-[#146C43]">
              <FileSpreadsheet size={20} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="client-import-title"
                className="text-lg font-bold tracking-tight text-slate-900"
              >
                Import Customers / Clients
              </h2>
              <p className="text-xs text-slate-500">
                Upload a CSV or paste rows from Excel/Google Sheets — up to 500 customers per batch.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {step === "upload" && (
            <div className="space-y-5">
              {/* Template Download Callout */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-[#DCF6E8]/50 p-4">
                <div>
                  <p className="text-xs font-bold text-[#0E2F2D]">Need a starting spreadsheet?</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Download our Excel-ready CSV template with UK date formats, key safe, allergies,
                    DNACPR, and Next of Kin columns.
                  </p>
                </div>
                <a
                  href="/api/v1/clients/import"
                  download="encare-clients-import-template.csv"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#146C43] shadow-2xs ring-1 ring-emerald-200 transition hover:bg-emerald-50"
                >
                  <Download size={14} aria-hidden="true" />
                  Download CSV template
                </a>
              </div>

              {/* Mode Switcher */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPasteMode(false);
                    setParseError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                    !pasteMode
                      ? "bg-[#237E78] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Upload size={13} />
                  Upload CSV file
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPasteMode(true);
                    setParseError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                    pasteMode
                      ? "bg-[#237E78] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <ClipboardPaste size={13} />
                  Paste from Excel / Sheets
                </button>
              </div>

              {!pasteMode ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const dropped = e.dataTransfer.files?.[0];
                    void handleFileSelected(dropped);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition ${
                    dragActive
                      ? "border-[#237E78] bg-[#DCF6E8]/40"
                      : "border-slate-300 bg-slate-50/70 hover:border-[#237E78] hover:bg-slate-50"
                  }`}
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-white text-[#237E78] shadow-xs ring-1 ring-slate-200">
                    <Upload size={22} />
                  </span>
                  <p className="mt-3 text-sm font-bold text-slate-900">
                    Drop your customer CSV here, or click to browse
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Supports comma, semicolon, or tab-separated files (.csv, .tsv, .txt). Columns
                    are matched automatically.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
                    className="hidden"
                    onChange={(e) => {
                      void handleFileSelected(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Copy rows (including the header row) from Excel or Google Sheets and paste below:
                  </label>
                  <textarea
                    rows={8}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder={"First Name\tLast Name\tPhone\tPostcode\nMargaret\tEvans\t07700 900111\tLS6 3AA"}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-900 outline-none focus:border-[#237E78] focus:bg-white"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => ingestText(pastedText, "Pasted spreadsheet data")}
                      disabled={!pastedText.trim()}
                      className="inline-flex items-center gap-2 rounded-full bg-[#237E78] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#19635e] disabled:opacity-50"
                    >
                      Preview pasted rows
                    </button>
                  </div>
                </div>
              )}

              {parseError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-5">
              {/* File Info & Duplicate Strategy */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Source: {fileName} ({rawRows.length} rows detected)
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCF6E8] px-2.5 py-0.5 font-semibold text-[#146C43]">
                      <CheckCircle2 size={12} /> {validRows.length} ready to import
                    </span>
                    {invalidRows.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-700">
                        <AlertCircle size={12} /> {invalidRows.length} need attention
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-600">If Client Ref exists:</span>
                  <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-slate-200">
                    <button
                      type="button"
                      onClick={() => setDuplicateMode("skip")}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        duplicateMode === "skip"
                          ? "bg-[#237E78] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Skip existing
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuplicateMode("update")}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        duplicateMode === "update"
                          ? "bg-[#237E78] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Update existing
                    </button>
                  </div>
                </div>
              </div>

              {/* Column Mapper */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Check Column Mapping
                </h3>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {headers.map((header, idx) => (
                    <div
                      key={`${header}-${idx}`}
                      className="rounded-2xl border border-slate-200/80 bg-white p-3"
                    >
                      <p className="truncate text-xs font-bold text-slate-800" title={header}>
                        {header || `Column ${idx + 1}`}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        e.g. {rawRows[0]?.[idx] || "—"}
                      </p>
                      <select
                        aria-label={`Map column ${header || idx + 1}`}
                        value={mapping[idx] ?? ""}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [idx]: e.target.value as ClientImportField | "",
                          }))
                        }
                        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#237E78] focus:bg-white"
                      >
                        <option value="">Ignore column</option>
                        {CLIENT_IMPORT_FIELDS.map((field) => (
                          <option key={field.key} value={field.key}>
                            {field.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Row Preview */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Validation Preview (showing first {Math.min(25, previewRows.length)} of{" "}
                  {previewRows.length} rows)
                </h3>
                <div className="mt-2.5 overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Row</th>
                        <th className="px-3 py-2.5">Reference</th>
                        <th className="px-3 py-2.5">Customer</th>
                        <th className="px-3 py-2.5">Postcode</th>
                        <th className="px-3 py-2.5">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewRows.slice(0, 25).map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={row.errors.length > 0 ? "bg-rose-50/50" : "bg-white"}
                        >
                          <td className="px-3 py-2 font-mono text-slate-500">#{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono text-slate-600">
                            {row.clientReference}
                          </td>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {row.displayName}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{row.postcode || "—"}</td>
                          <td className="px-3 py-2">
                            {row.errors.length === 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCF6E8] px-2 py-0.5 text-[11px] font-semibold text-[#146C43]">
                                <CheckCircle2 size={11} /> Ready
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-rose-700">
                                {row.errors.join("; ")}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                >
                  {submitError}
                </div>
              )}
            </div>
          )}

          {step === "done" && result && (
            <div className="space-y-5 py-2">
              <div className="text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#DCF6E8] text-[#146C43]">
                  <CheckCircle2 size={28} />
                </span>
                <h3 className="mt-3 text-xl font-bold text-slate-900">Import complete</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Processed {result.summary.total} customer row
                  {result.summary.total === 1 ? "" : "s"} into your organisation.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-[#DCF6E8] p-4 text-center">
                  <p className="text-2xl font-extrabold text-[#146C43]">{result.summary.created}</p>
                  <p className="text-xs font-semibold text-[#146C43]">Created</p>
                </div>
                <div className="rounded-2xl bg-[#DCF0FE] p-4 text-center">
                  <p className="text-2xl font-extrabold text-[#0C4A6E]">{result.summary.updated}</p>
                  <p className="text-xs font-semibold text-[#0C4A6E]">Updated</p>
                </div>
                <div className="rounded-2xl bg-[#FEF3C7] p-4 text-center">
                  <p className="text-2xl font-extrabold text-[#92400E]">{result.summary.skipped}</p>
                  <p className="text-xs font-semibold text-[#92400E]">Skipped</p>
                </div>
                <div className="rounded-2xl bg-rose-50 p-4 text-center">
                  <p className="text-2xl font-extrabold text-rose-700">{result.summary.failed}</p>
                  <p className="text-xs font-semibold text-rose-700">Failed</p>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
                  <p className="text-xs font-bold text-rose-800">Row warnings / errors</p>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-rose-700">
                    {result.errors.map((err, i) => (
                      <li key={`${err.rowNumber}-${i}`}>
                        Row #{err.rowNumber}: {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          {step === "upload" && (
            <>
              <p className="text-[11px] text-slate-500">
                Tip: Leave Client Reference blank to auto-generate unique IDs.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
              >
                Cancel
              </button>
            </>
          )}

          {step === "preview" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep("upload");
                  setSubmitError(null);
                }}
                disabled={submitting}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
              >
                ← Choose another file
              </button>
              <button
                type="button"
                onClick={handleRunImport}
                disabled={submitting || validRows.length === 0}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#1B8754] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#146C43] disabled:opacity-50"
              >
                <Upload size={14} />
                {submitting
                  ? "Importing customers..."
                  : `Import ${validRows.length} valid customer${validRows.length === 1 ? "" : "s"}`}
              </button>
            </>
          )}

          {step === "done" && (
            <>
              <button
                type="button"
                onClick={resetAll}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
              >
                Import another batch
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#237E78] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#19635e]"
              >
                Done — View customers
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
