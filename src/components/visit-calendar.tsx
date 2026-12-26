"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, MapPin, Plus, User } from "lucide-react";

type Visit = {
  id: string;
  scheduledDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart?: string | null;
  actualEnd?: string | null;
  status: string;
  visitType?: string | null;
  client: {
    id: string;
    firstName: string;
    lastName: string;
    preferredName?: string | null;
    addressLine1?: string | null;
    postcode?: string | null;
  };
  staffProfile?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
};

type VisitsResponse = {
  data: Visit[];
  pagination: { total: number };
};

const statusColors: Record<string, string> = {
  SCHEDULED: "bg-[#D8ECFD] border-[#B2D9FB] text-[#0C4A6E]",
  IN_PROGRESS: "bg-[#FEF0B8] border-[#F8D86B] text-[#854D0E]",
  COMPLETED: "bg-[#D9F4E5] border-[#A7E6C5] text-[#065F46]",
  MISSED: "bg-[#FDE2E4] border-[#F9B4BC] text-[#9F1239]",
  CANCELLED: "bg-slate-100 border-slate-200 text-slate-500",
};

const statusLabel: Record<string, string> = {
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  MISSED: "Missed",
  CANCELLED: "Cancelled",
};

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function formatDateRange(start: Date, end: Date): string[] {
  const dates: string[] = [];
  const current = new Date(start);
  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function VisitCalendar({ canCreate }: { canCreate: boolean }) {
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  const [selectedMobileDay, setSelectedMobileDay] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const weekEnd = new Date(currentWeekStart);
  weekEnd.setDate(currentWeekStart.getDate() + 6);

  const weekDates = formatDateRange(currentWeekStart, weekEnd);

  // Keep selectedMobileDay synced when navigating weeks
  useEffect(() => {
    if (!weekDates.includes(selectedMobileDay)) {
      const todayKey = new Date().toISOString().split("T")[0];
      setSelectedMobileDay(weekDates.includes(todayKey) ? todayKey : weekDates[0]);
    }
  }, [currentWeekStart]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const startDate = currentWeekStart.toISOString().split("T")[0];
    const endDate = weekEnd.toISOString().split("T")[0];

    fetch(`/api/v1/visits?startDate=${startDate}&endDate=${endDate}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Unable to load visits.");
        return body as VisitsResponse;
      })
      .then((body) => {
        if (active) {
          setVisits(body.data);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active && reason instanceof Error && reason.name !== "AbortError") {
          setError(reason.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [currentWeekStart]);

  function previousWeek() {
    setLoading(true);
    setCurrentWeekStart((prev) => {
      const newDate = new Date(prev);
      newDate.setDate(prev.getDate() - 7);
      return newDate;
    });
  }

  function nextWeek() {
    setLoading(true);
    setCurrentWeekStart((prev) => {
      const newDate = new Date(prev);
      newDate.setDate(prev.getDate() + 7);
      return newDate;
    });
  }

  function goToToday() {
    setLoading(true);
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    setCurrentWeekStart(monday);
    setSelectedMobileDay(today.toISOString().split("T")[0]);
  }

  const visitsByDate: Record<string, Visit[]> = {};
  for (const date of weekDates) {
    visitsByDate[date] = [];
  }
  for (const visit of visits) {
    const dateKey = visit.scheduledDate.split("T")[0];
    if (visitsByDate[dateKey]) {
      visitsByDate[dateKey].push(visit);
    }
  }
  for (const date of weekDates) {
    visitsByDate[date].sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  }

  const todayKey = new Date().toISOString().split("T")[0];
  const weekLabel = `${currentWeekStart.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${weekEnd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  const mobileVisits = visitsByDate[selectedMobileDay] ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex rounded-full bg-[#DCF0FE] px-3 py-0.5 text-xs font-semibold text-[#0C4A6E]">
            Care
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Care visits
          </h1>
          <p className="mt-1 text-sm text-slate-500">Schedule and track client care visits.</p>
        </div>
        {canCreate && (
          <Link
            href="/visits/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#146C43]"
          >
            <Plus size={16} aria-hidden="true" /> Schedule visit
          </Link>
        )}
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        {/* Week Pager Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={previousWeek}
              className="rounded-full p-1.5 text-slate-600 hover:bg-white"
              aria-label="Previous week"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={goToToday}
              className="px-3 py-1 text-xs font-semibold text-slate-800 hover:text-[#1B8754]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={nextWeek}
              className="rounded-full p-1.5 text-slate-600 hover:bg-white"
              aria-label="Next week"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">{weekLabel}</h2>
        </div>

        {error ? (
          <div role="alert" className="p-8 text-center text-sm text-rose-700">
            {error}
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading visits…</div>
        ) : (
          <>
            {/* Mobile Day-Pill Switcher + Vertical Agenda (< md) */}
            <div className="md:hidden">
              <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 py-3">
                {weekDates.map((dateStr) => {
                  const date = new Date(dateStr + "T00:00:00");
                  const active = dateStr === selectedMobileDay;
                  const isToday = dateStr === todayKey;
                  const count = visitsByDate[dateStr]?.length ?? 0;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setSelectedMobileDay(dateStr)}
                      className={`flex min-w-[54px] shrink-0 flex-col items-center rounded-2xl border px-2.5 py-2 transition ${
                        active
                          ? "border-[#1B8754] bg-[#1B8754] text-white shadow-xs"
                          : isToday
                            ? "border-emerald-200 bg-[#DCF6E8] text-[#065F46]"
                            : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span className="text-[10px] font-semibold uppercase opacity-80">
                        {date.toLocaleDateString("en-GB", { weekday: "short" })}
                      </span>
                      <span className="mt-0.5 text-base font-bold">{date.getDate()}</span>
                      <span
                        className={`mt-1 inline-flex size-1.5 rounded-full ${
                          count === 0
                            ? "opacity-0"
                            : active
                              ? "bg-white"
                              : "bg-[#1B8754]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3 p-4">
                {mobileVisits.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 py-10 text-center text-sm text-slate-500">
                    No visits scheduled for this day.
                  </p>
                ) : (
                  mobileVisits.map((visit) => (
                    <Link
                      key={visit.id}
                      href={`/visits/${visit.id}`}
                      className={`block rounded-2xl border p-4 shadow-2xs transition active:scale-[0.99] ${
                        statusColors[visit.status] ?? "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold">
                          <Clock size={13} />
                          {formatTime(visit.scheduledStart)} – {formatTime(visit.scheduledEnd)}
                        </span>
                        <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold">
                          {statusLabel[visit.status] ?? visit.status}
                        </span>
                      </div>
                      <p className="mt-2 text-base font-bold text-slate-900">
                        {visit.client.preferredName || visit.client.firstName}{" "}
                        {visit.client.lastName}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs opacity-85">
                        {visit.client.postcode && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} /> {visit.client.postcode}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <User size={12} />
                          {visit.staffProfile
                            ? `${visit.staffProfile.firstName} ${visit.staffProfile.lastName}`
                            : "Unassigned"}
                        </span>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Desktop 7-Column Week Grid (md+) */}
            <div className="hidden grid-cols-7 divide-x divide-slate-200 md:grid">
              {weekDates.map((dateStr) => {
                const date = new Date(dateStr + "T00:00:00");
                const isToday = dateStr === todayKey;
                const dayVisits = visitsByDate[dateStr];

                return (
                  <div key={dateStr} className="min-h-[300px]">
                    <div
                      className={`border-b border-slate-200 p-3 text-center ${
                        isToday ? "bg-[#DCF6E8]" : "bg-slate-50"
                      }`}
                    >
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        {date.toLocaleDateString("en-GB", { weekday: "short" })}
                      </p>
                      <p
                        className={`mt-1 text-lg font-bold ${
                          isToday ? "text-[#146C43]" : "text-slate-900"
                        }`}
                      >
                        {date.getDate()}
                      </p>
                    </div>
                    <div className="space-y-2 p-2">
                      {dayVisits.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-400">No visits</p>
                      ) : (
                        dayVisits.map((visit) => (
                          <Link
                            key={visit.id}
                            href={`/visits/${visit.id}`}
                            className={`block rounded-xl border p-2.5 text-xs transition hover:shadow-sm ${
                              statusColors[visit.status] ?? "bg-slate-50 border-slate-200"
                            }`}
                          >
                            <div className="flex items-center gap-1 font-mono text-[11px] font-bold">
                              <Clock size={11} />
                              {formatTime(visit.scheduledStart)} – {formatTime(visit.scheduledEnd)}
                            </div>
                            <p className="mt-1 font-bold text-slate-900">
                              {visit.client.preferredName || visit.client.firstName}{" "}
                              {visit.client.lastName}
                            </p>
                            {visit.client.postcode && (
                              <p className="mt-0.5 flex items-center gap-1 opacity-80">
                                <MapPin size={10} /> {visit.client.postcode}
                              </p>
                            )}
                            {visit.staffProfile && (
                              <p className="mt-1 flex items-center gap-1 opacity-80">
                                <User size={10} /> {visit.staffProfile.firstName}{" "}
                                {visit.staffProfile.lastName.charAt(0)}.
                              </p>
                            )}
                            <span className="mt-1.5 inline-block rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold">
                              {statusLabel[visit.status]}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
