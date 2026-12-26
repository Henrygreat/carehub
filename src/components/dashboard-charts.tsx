"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  ChevronDown,
  HeartHandshake,
  Pill,
  Plus,
  UserRoundPlus,
  X,
} from "lucide-react";

interface QuickNewMenuProps {
  canCreateVisit: boolean;
  canCreateClient: boolean;
  canCreateStaff: boolean;
  canCreateIncident: boolean;
}

export function QuickNewMenu({
  canCreateVisit,
  canCreateClient,
  canCreateStaff,
  canCreateIncident,
}: QuickNewMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const actions = [
    canCreateVisit && {
      href: "/visits/new",
      label: "Schedule visit",
      subtitle: "Assign carer & time slot",
      icon: CalendarPlus,
      color: "bg-[#DCF0FE] text-sky-700",
    },
    canCreateClient && {
      href: "/clients/new",
      label: "Add person / client",
      subtitle: "Create a care profile",
      icon: HeartHandshake,
      color: "bg-[#DCF6E8] text-emerald-700",
    },
    canCreateStaff && {
      href: "/staff/new",
      label: "Add team member",
      subtitle: "Onboard staff or manager",
      icon: UserRoundPlus,
      color: "bg-[#ECE6FE] text-violet-700",
    },
    {
      href: "/medications",
      label: "Record eMAR round",
      subtitle: "Log medication administration",
      icon: Pill,
      color: "bg-teal-100 text-teal-700",
    },
    canCreateIncident && {
      href: "/incidents/new",
      label: "Report incident",
      subtitle: "Log fall, safeguarding or error",
      icon: AlertTriangle,
      color: "bg-[#FDE7DC] text-rose-700",
    },
  ].filter(Boolean) as Array<{
    href: string;
    label: string;
    subtitle: string;
    icon: typeof Plus;
    color: string;
  }>;

  if (actions.length === 0) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1B8754] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#146C43]"
      >
        <Plus size={16} aria-hidden="true" />
        New
        <ChevronDown
          size={14}
          className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <>
          {/* Mobile Bottom Action Sheet (prevents viewport clipping on small screens) */}
          <div className="fixed inset-0 z-50 flex items-end sm:hidden">
            <div
              className="animate-fade-in fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              role="menu"
              aria-label="Create new"
              className="animate-sheet-up pb-safe relative z-10 w-full rounded-t-3xl bg-white p-4 shadow-2xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
              <div className="mb-3 flex items-center justify-between px-1">
                <p className="text-base font-bold text-slate-900">Create new</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-1.5">
                {actions.map(({ href, label, subtitle, icon: Icon, color }) => (
                  <Link
                    key={href}
                    href={href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[52px] items-center gap-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 active:bg-slate-100"
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${color}`}>
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate">{label}</span>
                      <span className="block truncate text-xs font-normal text-slate-500">
                        {subtitle}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Desktop Anchored Popover */}
          <div
            role="menu"
            aria-label="Create new"
            className="animate-dropdown-pop absolute right-0 top-12 z-40 hidden w-64 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl sm:block"
          >
            {actions.map(({ href, label, subtitle, icon: Icon, color }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-xl ${color}`}>
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-900">
                    {label}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">{subtitle}</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export type DailyBarPoint = {
  label: string;
  completed: number;
  scheduled: number;
  missed: number;
};

interface WeeklyDeliveryChartProps {
  points: DailyBarPoint[];
}

export function WeeklyDeliveryChart({ points }: WeeklyDeliveryChartProps) {
  const maxVal = Math.max(
    4,
    ...points.map((p) => p.completed + p.scheduled + p.missed)
  );

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">7-day visit activity</h2>
          <p className="text-xs text-slate-500">Completed, scheduled &amp; missed visits</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-[#10B981]" /> Completed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-[#38BDF8]" /> Scheduled
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-[#F43F5E]" /> Missed
          </span>
        </div>
      </div>

      <div className="mt-5 grid h-40 grid-cols-7 items-end gap-2.5">
        {points.map((pt) => {
          const total = pt.completed + pt.scheduled + pt.missed;
          const completedPct = (pt.completed / maxVal) * 100;
          const scheduledPct = (pt.scheduled / maxVal) * 100;
          const missedPct = (pt.missed / maxVal) * 100;

          return (
            <div key={pt.label} className="flex h-full flex-col items-center justify-end gap-1.5">
              <div
                title={`${pt.label}: ${pt.completed} completed, ${pt.scheduled} scheduled, ${pt.missed} missed`}
                className="flex h-32 w-full max-w-[30px] flex-col justify-end overflow-hidden rounded-xl bg-slate-100"
              >
                {pt.missed > 0 && (
                  <div
                    style={{ height: `${Math.max(6, missedPct)}%` }}
                    className="w-full bg-[#F43F5E] transition-all"
                  />
                )}
                {pt.scheduled > 0 && (
                  <div
                    style={{ height: `${Math.max(6, scheduledPct)}%` }}
                    className="w-full bg-[#38BDF8] transition-all"
                  />
                )}
                {pt.completed > 0 && (
                  <div
                    style={{ height: `${Math.max(8, completedPct)}%` }}
                    className="w-full bg-[#10B981] transition-all"
                  />
                )}
                {total === 0 && <div className="h-1 w-full bg-slate-200" />}
              </div>
              <span className="text-[11px] font-medium text-slate-500">{pt.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface StatusDonutChartProps {
  completed: number;
  inProgress: number;
  scheduled: number;
  missed: number;
}

export function StatusDonutChart({
  completed,
  inProgress,
  scheduled,
  missed,
}: StatusDonutChartProps) {
  const total = completed + inProgress + scheduled + missed;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: "Completed", value: completed, color: "#10B981" },
    { label: "In progress", value: inProgress, color: "#F59E0B" },
    { label: "Scheduled", value: scheduled, color: "#38BDF8" },
    { label: "Missed", value: missed, color: "#F43F5E" },
  ];

  let cumulativeOffset = 0;

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <h2 className="text-base font-bold text-slate-900">Today&apos;s mix</h2>
      <p className="text-xs text-slate-500">Live visit status breakdown</p>

      <div className="mt-4 flex flex-wrap items-center gap-6">
        <div className="relative size-28 shrink-0">
          <svg viewBox="0 0 110 110" className="size-full -rotate-90" role="img" aria-label="Visit status donut chart">
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="14"
            />
            {total > 0 &&
              segments.map((seg) => {
                if (seg.value === 0) return null;
                const dash = (seg.value / total) * circumference;
                const offset = -cumulativeOffset;
                cumulativeOffset += dash;
                return (
                  <circle
                    key={seg.label}
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold text-slate-900">{total}</span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
              Visits
            </span>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2.5 text-xs">
          {segments.map((seg) => (
            <div key={seg.label} className="rounded-xl bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-600">{seg.label}</span>
              </div>
              <p className="mt-1 text-base font-bold text-slate-900">{seg.value}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
