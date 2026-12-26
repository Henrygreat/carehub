"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Pill,
  Plus,
  Printer,
  ShieldAlert,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";
import { ResponsiveSelect } from "@/components/ui/dropdown-menu";

type ClientOption = {
  id: string;
  firstName: string;
  lastName: string;
  clientReference: string;
};

type WitnessOption = {
  id: string;
  name: string;
  role: string;
};

type MedicationItem = {
  id: string;
  clientId: string;
  name: string;
  dosage: string;
  route: string;
  scheduleTimes: string[];
  instructions: string | null;
  isPrn: boolean;
  prnProtocol: string | null;
  isControlledDrug: boolean;
  stockCount: number | null;
  prescriber: string | null;
  client: {
    id: string;
    firstName: string;
    lastName: string;
    preferredName: string | null;
    clientReference: string;
    allergies: string | null;
  };
  administrations: Array<{
    id: string;
    status: string;
    doseGiven: string | null;
    administeredAt: string;
    administeredBy: { user: { name: string } };
    witnessedBy: { user: { name: string } } | null;
  }>;
};

type MarLogEntry = {
  id: string;
  status: string;
  doseGiven: string | null;
  prnReason: string | null;
  outcomeNotes: string | null;
  administeredAt: string;
  client: { id: string; firstName: string; lastName: string; clientReference: string };
  medication: {
    id: string;
    name: string;
    dosage: string;
    route: string;
    isControlledDrug: boolean;
    isPrn: boolean;
  };
  administeredBy: { user: { name: string } };
  witnessedBy: { user: { name: string } } | null;
};

const statusBadges: Record<string, string> = {
  GIVEN: "bg-emerald-50 text-emerald-800 border-emerald-200",
  SELF_ADMINISTERED: "bg-teal-50 text-teal-800 border-teal-200",
  REFUSED: "bg-rose-50 text-rose-800 border-rose-200",
  OMITTED: "bg-amber-50 text-amber-800 border-amber-200",
  NOT_AVAILABLE: "bg-orange-50 text-orange-800 border-orange-200",
  HOSPITAL: "bg-slate-100 text-slate-700 border-slate-200",
};

interface EmarManagerProps {
  canPrescribe: boolean;
  canRecord: boolean;
  currentMembershipId: string;
  clients: ClientOption[];
  witnesses: WitnessOption[];
  initialClientId?: string;
}

export function EmarManager({
  canPrescribe,
  canRecord,
  currentMembershipId,
  clients,
  witnesses,
  initialClientId = "",
}: EmarManagerProps) {
  const toast = useToast();
  const [tab, setTab] = useState<"charts" | "log">("charts");
  const [selectedClientId, setSelectedClientId] = useState(initialClientId);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [marLog, setMarLog] = useState<MarLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Add medication modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newMed, setNewMed] = useState({
    clientId: initialClientId || clients[0]?.id || "",
    name: "",
    dosage: "",
    route: "Oral",
    scheduleTimesText: "08:00, 20:00",
    instructions: "",
    isPrn: false,
    prnProtocol: "",
    isControlledDrug: false,
    stockCount: "",
    prescriber: "",
  });

  // Record MAR modal
  const [adminTarget, setAdminTarget] = useState<MedicationItem | null>(null);
  const [adminForm, setAdminForm] = useState({
    status: "GIVEN",
    doseGiven: "",
    prnReason: "",
    outcomeNotes: "",
    witnessedById: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const medParams = new URLSearchParams();
      if (selectedClientId) medParams.set("clientId", selectedClientId);

      const logParams = new URLSearchParams({ date: selectedDate });
      if (selectedClientId) logParams.set("clientId", selectedClientId);

      const [medRes, logRes] = await Promise.all([
        fetch(`/api/v1/medications?${medParams.toString()}`),
        fetch(`/api/v1/medications/administrations?${logParams.toString()}`),
      ]);
      const [medBody, logBody] = await Promise.all([medRes.json(), logRes.json()]);
      if (!medRes.ok) throw new Error(medBody.error ?? "Unable to load medications.");
      if (!logRes.ok) throw new Error(logBody.error ?? "Unable to load MAR log.");
      setMedications(medBody.data ?? []);
      setMarLog(logBody.data ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load eMAR data.");
    } finally {
      setLoading(false);
    }
  }, [selectedClientId, selectedDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateMedication(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const scheduleTimes = newMed.scheduleTimesText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const response = await fetch("/api/v1/medications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: newMed.clientId,
          name: newMed.name,
          dosage: newMed.dosage,
          route: newMed.route,
          scheduleTimes: scheduleTimes.length > 0 ? scheduleTimes : ["08:00"],
          instructions: newMed.instructions || null,
          isPrn: newMed.isPrn,
          prnProtocol: newMed.isPrn ? newMed.prnProtocol || null : null,
          isControlledDrug: newMed.isControlledDrug,
          stockCount: newMed.stockCount ? Number(newMed.stockCount) : null,
          prescriber: newMed.prescriber || null,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to add medication.");

      toast.success("Medication added", `${newMed.name} has been added to the client's MAR chart.`);
      setShowAddModal(false);
      setNewMed((prev) => ({
        ...prev,
        name: "",
        dosage: "",
        instructions: "",
        prnProtocol: "",
        stockCount: "",
        prescriber: "",
        isPrn: false,
        isControlledDrug: false,
      }));
      await loadData();
    } catch (reason) {
      toast.error("Unable to add medication", reason instanceof Error ? reason.message : undefined);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordAdmin(event: React.FormEvent) {
    event.preventDefault();
    if (!adminTarget) return;
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/medications/administrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicationId: adminTarget.id,
          status: adminForm.status,
          doseGiven: adminForm.doseGiven || adminTarget.dosage,
          prnReason: adminForm.prnReason || null,
          outcomeNotes: adminForm.outcomeNotes || null,
          witnessedById: adminForm.witnessedById || null,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to record MAR entry.");

      toast.success("MAR entry recorded", `${adminTarget.name} marked as ${adminForm.status.replace("_", " ")}.`);
      setAdminTarget(null);
      await loadData();
    } catch (reason) {
      toast.error("Unable to record MAR entry", reason instanceof Error ? reason.message : undefined);
    } finally {
      setSubmitting(false);
    }
  }

  const eligibleWitnesses = witnesses.filter((w) => w.id !== currentMembershipId);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("charts")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === "charts" ? "bg-[#12372A] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Pill size={15} /> Active MAR charts ({medications.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("log")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === "log" ? "bg-[#12372A] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <ClipboardCheck size={15} /> MAR log ({marLog.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ResponsiveSelect
            label="Filter by client"
            value={selectedClientId}
            onChange={setSelectedClientId}
            options={[
              { value: "", label: "All clients" },
              ...clients.map((c) => ({
                value: c.id,
                label: `${c.firstName} ${c.lastName}`,
                description: c.clientReference,
              })),
            ]}
          />

          {tab === "log" && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="MAR log date"
              className="h-10 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium"
            />
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer size={14} /> Print MAR
          </button>

          {canPrescribe && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#146C43]"
            >
              <Plus size={15} /> Add medication
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading eMAR records...
        </div>
      ) : tab === "charts" ? (
        medications.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <Pill className="mx-auto text-slate-400" size={32} />
            <p className="mt-3 text-sm font-medium text-slate-700">No active medications found.</p>
            <p className="mt-1 text-xs text-slate-500">
              {canPrescribe
                ? "Add a client prescription to start recording electronic MAR rounds."
                : "Assigned client medications will appear here."}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {medications.map((med) => {
              const latest = med.administrations[0];
              return (
                <article
                  key={med.id}
                  className={`flex flex-col justify-between rounded-3xl border p-5 shadow-xs ${
                    med.isControlledDrug
                      ? "border-rose-200 bg-[#FFF5F6]"
                      : med.isPrn
                        ? "border-amber-200 bg-[#FFFDF2]"
                        : "border-slate-200/80 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-teal-700">
                          {med.client.preferredName || med.client.firstName} {med.client.lastName} ·{" "}
                          {med.client.clientReference}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold text-slate-900">{med.name}</h3>
                        <p className="text-sm text-slate-600">
                          {med.dosage} · {med.route}
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {med.isControlledDrug && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                            <ShieldAlert size={12} /> Controlled Drug
                          </span>
                        )}
                        {med.isPrn && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            PRN (As needed)
                          </span>
                        )}
                      </div>
                    </div>

                    {med.client.allergies && (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800">
                        <AlertTriangle size={14} className="shrink-0" />
                        Allergies: {med.client.allergies}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {med.scheduleTimes.map((time) => (
                        <span
                          key={time}
                          className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700"
                        >
                          {time}
                        </span>
                      ))}
                      {med.stockCount !== null && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            med.stockCount <= 5
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          Stock: {med.stockCount}
                        </span>
                      )}
                    </div>

                    {med.instructions && (
                      <p className="mt-3 text-xs text-slate-600">{med.instructions}</p>
                    )}
                    {med.isPrn && med.prnProtocol && (
                      <p className="mt-2 rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                        <strong>PRN protocol:</strong> {med.prnProtocol}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div className="text-xs text-slate-500">
                      {latest ? (
                        <span>
                          Last:{" "}
                          <strong className="text-slate-700">{latest.status.replace("_", " ")}</strong>{" "}
                          at{" "}
                          {new Date(latest.administeredAt).toLocaleTimeString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          by {latest.administeredBy.user.name}
                        </span>
                      ) : (
                        <span>No administrations recorded yet</span>
                      )}
                    </div>

                    {canRecord && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdminTarget(med);
                          setAdminForm({
                            status: "GIVEN",
                            doseGiven: med.dosage,
                            prnReason: "",
                            outcomeNotes: "",
                            witnessedById: "",
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#237E78] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a5f5a] print:hidden"
                      >
                        <CheckCircle2 size={14} /> Record round
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          {marLog.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              No MAR entries recorded for {selectedDate}.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Medication</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Staff / Witness</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {marLog.map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                      {new Date(entry.administeredAt).toLocaleTimeString("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {entry.client.firstName} {entry.client.lastName}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{entry.medication.name}</p>
                      <p className="text-xs text-slate-500">
                        {entry.doseGiven || entry.medication.dosage} · {entry.medication.route}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          statusBadges[entry.status] ?? "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {entry.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{entry.administeredBy.user.name}</p>
                      {entry.witnessedBy && (
                        <p className="text-teal-700">Witness: {entry.witnessedBy.user.name}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {entry.prnReason && <p>PRN: {entry.prnReason}</p>}
                      {entry.outcomeNotes && <p>{entry.outcomeNotes}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Add Medication Modal (Bottom Sheet on mobile) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4 backdrop-blur-xs">
          <div className="animate-sheet-up pb-safe max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Add client medication</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateMedication} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Client *
                </label>
                <select
                  required
                  value={newMed.clientId}
                  onChange={(e) => setNewMed({ ...newMed, clientId: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                >
                  <option value="">Select client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} ({c.clientReference})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Medication name *
                  </label>
                  <input
                    required
                    type="text"
                    value={newMed.name}
                    onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
                    placeholder="e.g. Paracetamol"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Dosage *
                  </label>
                  <input
                    required
                    type="text"
                    value={newMed.dosage}
                    onChange={(e) => setNewMed({ ...newMed, dosage: e.target.value })}
                    placeholder="e.g. 500mg (2 tablets)"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Route
                  </label>
                  <select
                    value={newMed.route}
                    onChange={(e) => setNewMed({ ...newMed, route: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  >
                    <option value="Oral">Oral</option>
                    <option value="Topical">Topical</option>
                    <option value="Inhaled">Inhaled</option>
                    <option value="Subcutaneous">Subcutaneous</option>
                    <option value="Eye/Ear Drops">Eye/Ear Drops</option>
                    <option value="Transdermal Patch">Transdermal Patch</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Schedule times (HH:MM)
                  </label>
                  <input
                    type="text"
                    value={newMed.scheduleTimesText}
                    onChange={(e) => setNewMed({ ...newMed, scheduleTimesText: e.target.value })}
                    placeholder="08:00, 12:00, 20:00"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Starting stock count
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newMed.stockCount}
                    onChange={(e) => setNewMed({ ...newMed, stockCount: e.target.value })}
                    placeholder="Optional"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Prescriber
                  </label>
                  <input
                    type="text"
                    value={newMed.prescriber}
                    onChange={(e) => setNewMed({ ...newMed, prescriber: e.target.value })}
                    placeholder="GP / Pharmacy name"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={newMed.isControlledDrug}
                    onChange={(e) => setNewMed({ ...newMed, isControlledDrug: e.target.checked })}
                    className="size-4 rounded border-slate-300"
                  />
                  Controlled Drug (requires witness)
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={newMed.isPrn}
                    onChange={(e) => setNewMed({ ...newMed, isPrn: e.target.checked })}
                    className="size-4 rounded border-slate-300"
                  />
                  PRN (as needed)
                </label>
              </div>

              {newMed.isPrn && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    PRN protocol
                  </label>
                  <textarea
                    rows={2}
                    value={newMed.prnProtocol}
                    onChange={(e) => setNewMed({ ...newMed, prnProtocol: e.target.value })}
                    placeholder="Max doses per 24h, minimum interval, clinical triggers..."
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Administration instructions
                </label>
                <textarea
                  rows={2}
                  value={newMed.instructions}
                  onChange={(e) => setNewMed({ ...newMed, instructions: e.target.value })}
                  placeholder="Take with food and a full glass of water..."
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#237E78] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a5f5a] disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save medication"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Administration Modal (Bottom Sheet on mobile) */}
      {adminTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4 backdrop-blur-xs">
          <div className="animate-sheet-up pb-safe w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Record MAR round</h3>
                <p className="text-xs text-slate-500">
                  {adminTarget.name} ({adminTarget.dosage}) · {adminTarget.client.firstName}{" "}
                  {adminTarget.client.lastName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminTarget(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordAdmin} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Outcome *
                </label>
                <select
                  value={adminForm.status}
                  onChange={(e) => setAdminForm({ ...adminForm, status: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                >
                  <option value="GIVEN">Given</option>
                  <option value="SELF_ADMINISTERED">Self-administered</option>
                  <option value="REFUSED">Refused by client</option>
                  <option value="OMITTED">Omitted</option>
                  <option value="NOT_AVAILABLE">Medication not available</option>
                  <option value="HOSPITAL">Client in hospital</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Dose given
                </label>
                <input
                  type="text"
                  value={adminForm.doseGiven}
                  onChange={(e) => setAdminForm({ ...adminForm, doseGiven: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              {adminTarget.isControlledDrug && adminForm.status === "GIVEN" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-rose-800">
                    Second staff witness (required for Controlled Drugs) *
                  </label>
                  <select
                    required
                    value={adminForm.witnessedById}
                    onChange={(e) => setAdminForm({ ...adminForm, witnessedById: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-rose-300 bg-white px-3 text-sm"
                  >
                    <option value="">Select witness...</option>
                    {eligibleWitnesses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.role.replace("_", " ")})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {adminTarget.isPrn && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    PRN reason
                  </label>
                  <input
                    type="text"
                    value={adminForm.prnReason}
                    onChange={(e) => setAdminForm({ ...adminForm, prnReason: e.target.value })}
                    placeholder="Reason for PRN administration..."
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Outcome / clinical notes
                </label>
                <textarea
                  rows={2}
                  value={adminForm.outcomeNotes}
                  onChange={(e) => setAdminForm({ ...adminForm, outcomeNotes: e.target.value })}
                  placeholder="Optional observation or refusal reason..."
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAdminTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#237E78] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a5f5a] disabled:opacity-60"
                >
                  {submitting ? "Recording..." : "Confirm MAR entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
