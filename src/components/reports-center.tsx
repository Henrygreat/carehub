"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Download,
  FileSpreadsheet,
  Pill,
  ShieldCheck,
} from "lucide-react";

interface ReportsCenterProps {
  canExportAudit: boolean;
  summary: {
    visits30d: number;
    completed30d: number;
    mar30d: number;
    openIncidents: number;
  };
}

function getDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export function ReportsCenter({ canExportAudit, summary }: ReportsCenterProps) {
  const [startDate, setStartDate] = useState(() => getDateOffset(-30));
  const [endDate, setEndDate] = useState(() => getDateOffset(0));

  function buildUrl(type: string) {
    const params = new URLSearchParams({ type, startDate, endDate });
    return `/api/v1/reports/export?${params.toString()}`;
  }

  const exportsList = [
    {
      type: "timesheets",
      title: "Staff timesheets & payroll hours",
      description:
        "Aggregated scheduled vs actual ECM hours and variance per carer for payroll processing.",
      icon: CalendarClock,
      tileTone: "bg-[#DCF0FE] text-[#0C4A6E]",
      allowed: true,
    },
    {
      type: "visits",
      title: "Care visits & GPS ECM log",
      description:
        "Line-by-line visit delivery report with actual check-in/out times, variance, and GPS coordinates.",
      icon: FileSpreadsheet,
      tileTone: "bg-[#DCF6E8] text-[#065F46]",
      allowed: true,
    },
    {
      type: "emar",
      title: "eMAR medication administration log",
      description:
        "Complete CQC-ready MAR export including Controlled Drug witnesses, PRN reasons, and outcomes.",
      icon: Pill,
      tileTone: "bg-[#ECE6FE] text-[#4C1D95]",
      allowed: true,
    },
    {
      type: "incidents",
      title: "Incidents, safeguarding & body map summary",
      description:
        "All reported incidents with severity, safeguarding/CQC/RIDDOR flags, and resolution notes.",
      icon: AlertTriangle,
      tileTone: "bg-[#FDE7DC] text-[#9A3412]",
      allowed: true,
    },
    {
      type: "audit",
      title: "Organisation audit trail",
      description:
        "Tamper-evident security and operational audit log for CQC inspections and governance reviews.",
      icon: ShieldCheck,
      tileTone: "bg-amber-100 text-amber-900",
      allowed: canExportAudit,
    },
  ].filter((item) => item.allowed);

  const completionPct =
    summary.visits30d > 0 ? Math.round((summary.completed30d / summary.visits30d) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* 30-day compliance snapshot */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="pastel-card-sky rounded-3xl border p-5">
          <p className="text-xs font-semibold text-[#0C4A6E]/80">Visits (30 days)</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{summary.visits30d}</p>
        </div>
        <div className="pastel-card-mint rounded-3xl border p-5">
          <p className="text-xs font-semibold text-[#065F46]/80">Delivery rate</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{completionPct}%</p>
        </div>
        <div className="pastel-card-lavender rounded-3xl border p-5">
          <p className="text-xs font-semibold text-[#4C1D95]/80">eMAR entries (30 days)</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{summary.mar30d}</p>
        </div>
        <div className="pastel-card-peach rounded-3xl border p-5">
          <p className="text-xs font-semibold text-[#9A3412]/80">Open incidents</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{summary.openIncidents}</p>
        </div>
      </section>

      {/* Date Range Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="report-start" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                From date
              </label>
              <input
                id="report-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="report-end" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                To date
              </label>
              <input
                id="report-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setStartDate(getDateOffset(-7));
                setEndDate(getDateOffset(0));
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Last 7 days
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(getDateOffset(-30));
                setEndDate(getDateOffset(0));
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Last 30 days
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
                setStartDate(firstOfMonth.toISOString().split("T")[0]);
                setEndDate(getDateOffset(0));
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              This month
            </button>
          </div>
        </div>
      </section>

      {/* Export Cards */}
      <section className="grid gap-4 md:grid-cols-2">
        {exportsList.map(({ type, title, description, icon: Icon, tileTone }) => (
          <article
            key={type}
            className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:shadow-md"
          >
            <div>
              <div className={`inline-grid size-11 place-items-center rounded-2xl ${tileTone}`}>
                <Icon size={20} aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">{title}</h2>
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            </div>

            <div className="mt-5">
              <a
                href={buildUrl(type)}
                className="inline-flex items-center gap-2 rounded-full bg-[#1B8754] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#146C43]"
              >
                <Download size={14} aria-hidden="true" /> Download CSV
              </a>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
