"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Palmtree,
  Pill,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

export interface CarerShiftItem {
  shiftId: string;
  assignmentId: string;
  shiftReference: string;
  locationName: string;
  locationAddress: string | null;
  scheduledDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  isOvernight: boolean;
  shiftStatus: string;
  assignmentStatus: string;
  actualStart: string | null;
  actualEnd: string | null;
  handoverNote: string | null;
}

export interface CarerVisitItem {
  id: string;
  scheduledDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  visitType: string | null;
  status: string;
  actualStart: string | null;
  actualEnd: string | null;
  client: {
    id: string;
    firstName: string;
    lastName: string;
    preferredName: string | null;
    addressLine1: string | null;
    city: string | null;
    postcode: string | null;
    keySafeHint: string | null;
    allergies: string[];
    dnacprStatus: string | null;
  };
}

export interface CarerUpcomingItem {
  id: string;
  kind: "visit" | "shift";
  title: string;
  subtitle: string;
  dateIso: string;
  startTime: string;
  endTime: string;
  href: string;
  status: string;
}

export interface CarerStaffHubProps {
  userName: string;
  orgName: string;
  staffProfileId: string | null;
  jobTitle: string | null;
  contractedWeeklyHours: number;
  workedHoursThisWeek: number;
  completedVisitsThisWeek: number;
  unreadNotifications: number;
  pendingAbsencesCount: number;
  todaysShifts: CarerShiftItem[];
  todaysVisits: CarerVisitItem[];
  upcomingItems: CarerUpcomingItem[];
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatClock(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatElapsed(startIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, "0")}m`;
  return `${mins}m`;
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

async function captureOptionalGps(): Promise<{ latitude?: number; longitude?: number }> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return {};
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }),
      () => resolve({}),
      { enableHighAccuracy: false, timeout: 3000, maximumAge: 60000 },
    );
  });
}

const STATUS_BADGE: Record<string, string> = {
  SCHEDULED: "bg-[#DCF0FE] text-[#0C4A6E]",
  IN_PROGRESS: "bg-[#FEF3C7] text-[#92400E]",
  COMPLETED: "bg-[#DCF6E8] text-[#146C43]",
  MISSED: "bg-[#FDE2DD] text-[#B91C1C]",
  CANCELLED: "bg-slate-100 text-slate-600",
};

const STATUS_LABEL: Record<string, string> = {
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  MISSED: "Missed",
  CANCELLED: "Cancelled",
};

export function CarerStaffHub({
  userName,
  orgName,
  staffProfileId,
  jobTitle,
  contractedWeeklyHours,
  workedHoursThisWeek,
  completedVisitsThisWeek,
  unreadNotifications,
  pendingAbsencesCount,
  todaysShifts,
  todaysVisits,
  upcomingItems,
}: CarerStaffHubProps) {
  const router = useRouter();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [clockOutShift, setClockOutShift] = useState<CarerShiftItem | null>(null);
  const [handoverNote, setHandoverNote] = useState("");

  const hasActiveClock = useMemo(
    () =>
      todaysShifts.some((s) => s.assignmentStatus === "IN_PROGRESS") ||
      todaysVisits.some((v) => v.status === "IN_PROGRESS"),
    [todaysShifts, todaysVisits],
  );

  useEffect(() => {
    if (!hasActiveClock) return;
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, [hasActiveClock]);

  const primaryShift = useMemo(() => {
    return (
      todaysShifts.find((s) => s.assignmentStatus === "IN_PROGRESS") ??
      todaysShifts.find((s) => s.assignmentStatus === "SCHEDULED") ??
      todaysShifts[0] ??
      null
    );
  }, [todaysShifts]);

  const nextVisit = useMemo(() => {
    return (
      todaysVisits.find((v) => v.status === "IN_PROGRESS") ??
      todaysVisits.find((v) => v.status === "SCHEDULED") ??
      null
    );
  }, [todaysVisits]);

  const completedTodayCount = todaysVisits.filter((v) => v.status === "COMPLETED").length;
  const totalTodayCount = todaysVisits.length;
  const weeklyPct =
    contractedWeeklyHours > 0
      ? Math.min(100, Math.round((workedHoursThisWeek / contractedWeeklyHours) * 100))
      : 0;

  const firstName = userName.trim().split(/\s+/)[0] || "there";

  async function handleClockInShift(shift: CarerShiftItem) {
    setBusyId(shift.shiftId);
    setFeedback(null);
    try {
      const gps = await captureOptionalGps();
      const res = await fetch(`/api/v1/shifts/${shift.shiftId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(gps),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Unable to clock in.");
      setFeedback({ tone: "ok", text: `Clocked in to ${shift.locationName}. Have a safe shift!` });
      router.refresh();
    } catch (err) {
      setFeedback({
        tone: "err",
        text: err instanceof Error ? err.message : "Unable to clock in.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmClockOut() {
    if (!clockOutShift) return;
    setBusyId(clockOutShift.shiftId);
    setFeedback(null);
    try {
      const gps = await captureOptionalGps();
      const res = await fetch(`/api/v1/shifts/${clockOutShift.shiftId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...gps,
          ...(handoverNote.trim() ? { notes: handoverNote.trim() } : {}),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Unable to clock out.");
      setFeedback({
        tone: "ok",
        text: `Clocked out of ${clockOutShift.locationName}. Thank you for your care today.`,
      });
      setClockOutShift(null);
      setHandoverNote("");
      router.refresh();
    } catch (err) {
      setFeedback({
        tone: "err",
        text: err instanceof Error ? err.message : "Unable to clock out.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleStartVisit(visit: CarerVisitItem) {
    setBusyId(visit.id);
    setFeedback(null);
    try {
      const gps = await captureOptionalGps();
      const res = await fetch(`/api/v1/visits/${visit.id}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(gps),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Unable to start visit.");
      setFeedback({
        tone: "ok",
        text: `Checked in to ${visit.client.firstName} ${visit.client.lastName}'s visit.`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        tone: "err",
        text: err instanceof Error ? err.message : "Unable to start visit.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Greeting & Weekly Progress Header */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0E2F2D] via-[#1B5550] to-[#237E78] p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-100">
              <Sparkles size={12} aria-hidden="true" />
              My Staff Hub · {orgName}
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
              {getGreeting()}, {firstName}
            </h1>
            <p className="mt-1 text-xs text-white/80 sm:text-sm">
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
              {jobTitle ? ` · ${jobTitle}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/notifications"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
            >
              <Bell size={15} />
              Notifications
              {unreadNotifications > 0 && (
                <span className="rounded-full bg-[#F18D68] px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            <Link
              href="/incidents/new"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-[#F18D68] px-4 py-2 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-[#e57c56]"
            >
              <AlertTriangle size={15} />
              Report Incident
            </Link>
          </div>
        </div>

        {/* 3 Compact Carer KPI Pills */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
            <p className="text-[11px] font-medium text-white/75">Today&apos;s Visits</p>
            <p className="mt-1 text-xl font-extrabold sm:text-2xl">
              {completedTodayCount}
              <span className="text-sm font-medium text-white/70">/{totalTodayCount}</span>
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
            <p className="text-[11px] font-medium text-white/75">Hours This Week</p>
            <p className="mt-1 text-xl font-extrabold sm:text-2xl">
              {workedHoursThisWeek.toFixed(1)}h
              {contractedWeeklyHours > 0 && (
                <span className="hidden text-xs font-medium text-white/70 sm:inline">
                  {" "}
                  / {contractedWeeklyHours}h
                </span>
              )}
            </p>
            {contractedWeeklyHours > 0 && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-[#F8C572]"
                  style={{ width: `${weeklyPct}%` }}
                />
              </div>
            )}
          </div>
          <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
            <p className="text-[11px] font-medium text-white/75">Completed (7d)</p>
            <p className="mt-1 text-xl font-extrabold sm:text-2xl">{completedVisitsThisWeek}</p>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.tone === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {!staffProfileId && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Your login isn&apos;t linked to a staff profile yet — ask your Care Manager to link your
          email on your Staff Profile so your shifts and visits appear here.
        </div>
      )}

      {/* 1-Tap Shift Clock-In / Clock-Out Card (when carer has a shift today) */}
      {primaryShift && (
        <section
          className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${
            primaryShift.assignmentStatus === "IN_PROGRESS"
              ? "border-amber-300 bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7]/70"
              : primaryShift.assignmentStatus === "COMPLETED"
                ? "border-emerald-200 bg-[#DCF6E8]/50"
                : "border-slate-200/80 bg-white"
          }`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    primaryShift.assignmentStatus === "IN_PROGRESS"
                      ? "bg-amber-500 text-white"
                      : STATUS_BADGE[primaryShift.assignmentStatus] ?? "bg-slate-100 text-slate-700"
                  }`}
                >
                  {primaryShift.assignmentStatus === "IN_PROGRESS" && (
                    <span className="size-2 animate-pulse rounded-full bg-white" />
                  )}
                  {primaryShift.assignmentStatus === "IN_PROGRESS"
                    ? "On Shift Now"
                    : STATUS_LABEL[primaryShift.assignmentStatus] ?? primaryShift.assignmentStatus}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {primaryShift.shiftReference}
                </span>
              </div>

              <h2 className="text-lg font-bold text-slate-900">{primaryShift.locationName}</h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Clock size={13} className="text-[#237E78]" />
                  {primaryShift.scheduledStart} – {primaryShift.scheduledEnd}
                </span>
                {primaryShift.actualStart && (
                  <span>
                    Clocked in {formatClock(primaryShift.actualStart)}
                    {primaryShift.assignmentStatus === "IN_PROGRESS" && (
                      <strong className="ml-1.5 text-amber-800">
                        · {formatElapsed(primaryShift.actualStart, nowMs)} elapsed
                      </strong>
                    )}
                    {primaryShift.actualEnd && ` · Out ${formatClock(primaryShift.actualEnd)}`}
                  </span>
                )}
              </p>
              {primaryShift.handoverNote && (
                <p className="text-xs text-slate-600">
                  <strong>Handover:</strong> {primaryShift.handoverNote}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {primaryShift.assignmentStatus === "SCHEDULED" && (
                <button
                  type="button"
                  disabled={busyId === primaryShift.shiftId}
                  onClick={() => handleClockInShift(primaryShift)}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#1B8754] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#146C43] disabled:opacity-60"
                >
                  <LogIn size={16} />
                  {busyId === primaryShift.shiftId ? "Clocking in..." : "Clock in to shift"}
                </button>
              )}

              {primaryShift.assignmentStatus === "IN_PROGRESS" && (
                <button
                  type="button"
                  disabled={busyId === primaryShift.shiftId}
                  onClick={() => setClockOutShift(primaryShift)}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0E2F2D] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  <LogOut size={16} />
                  Clock out &amp; handover
                </button>
              )}

              <Link
                href={`/shifts/${primaryShift.shiftId}`}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Shift details <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Main 2-Column Staff Hub Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Next Visit Hero + Today's Full Run */}
        <div className="space-y-6 lg:col-span-8">
          {/* Next Visit Up Hero Card */}
          {nextVisit && (
            <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCF6E8] px-3 py-1 text-xs font-bold text-[#146C43]">
                  <Clock size={13} />
                  {nextVisit.status === "IN_PROGRESS" ? "Current Visit In Progress" : "Next Visit Up"}
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {nextVisit.scheduledStart} – {nextVisit.scheduledEnd}
                </span>
              </div>

              <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-slate-900">
                    {nextVisit.client.firstName} {nextVisit.client.lastName}
                    {nextVisit.client.preferredName && (
                      <span className="ml-2 text-sm font-normal text-slate-500">
                        (&ldquo;{nextVisit.client.preferredName}&rdquo;)
                      </span>
                    )}
                  </h2>

                  {(nextVisit.client.addressLine1 || nextVisit.client.postcode) && (
                    <p className="flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin size={15} className="shrink-0 text-[#237E78]" />
                      {[nextVisit.client.addressLine1, nextVisit.client.city, nextVisit.client.postcode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}

                  {/* Critical Doorstep Safety Pills */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {nextVisit.client.keySafeHint && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-amber-900">
                        <KeyRound size={12} /> Key safe: {nextVisit.client.keySafeHint}
                      </span>
                    )}
                    {nextVisit.client.allergies.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800">
                        <ShieldAlert size={12} /> Allergies: {nextVisit.client.allergies.join(", ")}
                      </span>
                    )}
                    {nextVisit.client.dnacprStatus && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#ECE6FE] px-2.5 py-1 text-xs font-semibold text-violet-900">
                        DNACPR: {nextVisit.client.dnacprStatus}
                      </span>
                    )}
                  </div>
                </div>

                {nextVisit.client.postcode && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [nextVisit.client.addressLine1, nextVisit.client.postcode]
                        .filter(Boolean)
                        .join(" "),
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#DCF0FE] px-4 py-2 text-xs font-bold text-[#0C4A6E] transition hover:bg-sky-200/80"
                  >
                    <Navigation size={14} /> Directions
                  </a>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                {nextVisit.status === "SCHEDULED" && (
                  <button
                    type="button"
                    disabled={busyId === nextVisit.id}
                    onClick={() => handleStartVisit(nextVisit)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#1B8754] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#146C43] disabled:opacity-60"
                  >
                    <Play size={15} />
                    {busyId === nextVisit.id ? "Checking in..." : "Start visit (GPS)"}
                  </button>
                )}
                <Link
                  href={`/visits/${nextVisit.id}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#237E78] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#19635e]"
                >
                  {nextVisit.status === "IN_PROGRESS"
                    ? "Open visit tasks & complete"
                    : "Open visit details"}
                  <ArrowUpRight size={15} />
                </Link>
                <Link
                  href="/medications"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#ECE6FE] px-4 py-2.5 text-xs font-bold text-[#5B21B6] transition hover:bg-violet-200/70"
                >
                  <Pill size={14} /> eMAR
                </Link>
              </div>
            </section>
          )}

          {/* Today's Full Run */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Today&apos;s Care Run</h2>
                <p className="text-xs text-slate-500">
                  {todaysVisits.length} visit{todaysVisits.length === 1 ? "" : "s"} &amp;{" "}
                  {todaysShifts.length} shift{todaysShifts.length === 1 ? "" : "s"} scheduled today
                </p>
              </div>
              <Link
                href="/visits"
                className="text-xs font-semibold text-[#237E78] hover:underline"
              >
                All visits
              </Link>
            </div>

            {todaysVisits.length === 0 && todaysShifts.length === 0 ? (
              <div className="mt-4 rounded-2xl bg-slate-50 p-8 text-center">
                <CheckCircle2 size={28} className="mx-auto text-emerald-500" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  No visits or shifts scheduled today
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Check your upcoming schedule or update your availability if you&apos;d like extra
                  hours.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {todaysVisits.map((visit) => (
                  <Link
                    key={visit.id}
                    href={`/visits/${visit.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-[#FAFBFB] p-3.5 transition hover:border-emerald-200 hover:bg-white"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-16 shrink-0 rounded-xl bg-white px-2 py-1.5 text-center ring-1 ring-slate-200/80">
                        <p className="text-xs font-bold text-slate-900">{visit.scheduledStart}</p>
                        <p className="text-[10px] text-slate-400">{visit.scheduledEnd}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {visit.client.firstName} {visit.client.lastName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {visit.visitType || "Care visit"}
                          {visit.client.postcode ? ` · ${visit.client.postcode}` : ""}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        STATUS_BADGE[visit.status] ?? "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {STATUS_LABEL[visit.status] ?? visit.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Quick Carer Tools + Upcoming 7 Days */}
        <div className="space-y-6 lg:col-span-4">
          {/* Quick Staff Self-Service */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">Quick Actions</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <Link
                href={staffProfileId ? `/staff/${staffProfileId}/absences` : "/shifts"}
                className="flex flex-col gap-2 rounded-2xl bg-[#FEF3C7]/70 p-3.5 text-left transition hover:bg-[#FEF3C7]"
              >
                <span className="grid size-8 place-items-center rounded-xl bg-white text-amber-700 shadow-2xs">
                  <Palmtree size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Leave &amp; Sick</p>
                  <p className="text-[10.5px] text-slate-600">
                    {pendingAbsencesCount > 0
                      ? `${pendingAbsencesCount} pending`
                      : "Request time off"}
                  </p>
                </div>
              </Link>

              <Link
                href={staffProfileId ? `/staff/${staffProfileId}/availability` : "/shifts"}
                className="flex flex-col gap-2 rounded-2xl bg-[#DCF0FE]/70 p-3.5 text-left transition hover:bg-[#DCF0FE]"
              >
                <span className="grid size-8 place-items-center rounded-xl bg-white text-sky-700 shadow-2xs">
                  <CalendarClock size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Availability</p>
                  <p className="text-[10.5px] text-slate-600">Set weekly hours</p>
                </div>
              </Link>

              <Link
                href="/shifts"
                className="flex flex-col gap-2 rounded-2xl bg-[#DCF6E8]/70 p-3.5 text-left transition hover:bg-[#DCF6E8]"
              >
                <span className="grid size-8 place-items-center rounded-xl bg-white text-emerald-700 shadow-2xs">
                  <Clock size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">My Shifts</p>
                  <p className="text-[10.5px] text-slate-600">View shift calendar</p>
                </div>
              </Link>

              <Link
                href="/medications"
                className="flex flex-col gap-2 rounded-2xl bg-[#ECE6FE]/70 p-3.5 text-left transition hover:bg-[#ECE6FE]"
              >
                <span className="grid size-8 place-items-center rounded-xl bg-white text-violet-700 shadow-2xs">
                  <Pill size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">eMAR Rounds</p>
                  <p className="text-[10.5px] text-slate-600">Log medications</p>
                </div>
              </Link>
            </div>
          </section>

          {/* Upcoming 7 Days */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Calendar size={15} className="text-[#237E78]" />
                Upcoming (Next 7 Days)
              </h2>
            </div>

            {upcomingItems.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No upcoming visits or shifts scheduled over the next 7 days.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {upcomingItems.slice(0, 8).map((item) => (
                  <li key={`${item.kind}-${item.id}`}>
                    <Link
                      href={item.href}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F7F6] px-3 py-2.5 text-xs transition hover:bg-emerald-50/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">{item.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {formatShortDate(item.dateIso)} · {item.startTime}–{item.endTime}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.kind === "shift"
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {item.kind === "shift" ? "Shift" : "Visit"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Clock-Out Handover Modal */}
      {clockOutShift && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hub-clock-out-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 id="hub-clock-out-title" className="text-lg font-bold text-slate-900">
              Clock out of {clockOutShift.locationName}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Leave an optional handover note for the incoming team or office coordinator.
            </p>
            <textarea
              rows={4}
              value={handoverNote}
              onChange={(e) => setHandoverNote(e.target.value)}
              placeholder="e.g. Shift handover notes, any follow-up actions for the next carer..."
              className="mt-4 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 outline-none focus:border-[#237E78] focus:bg-white"
            />
            <div className="mt-4 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setClockOutShift(null);
                  setHandoverNote("");
                }}
                disabled={busyId === clockOutShift.shiftId}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClockOut}
                disabled={busyId === clockOutShift.shiftId}
                className="rounded-full bg-[#1B8754] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#146C43] disabled:opacity-60"
              >
                {busyId === clockOutShift.shiftId ? "Clocking out..." : "Confirm clock out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
