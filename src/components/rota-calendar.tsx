"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  GripVertical,
  MapPin,
  Palmtree,
  Plus,
  Printer,
  Search,
  Sparkles,
  User,
  UserMinus,
  Users,
} from "lucide-react";
import {
  AutoAssignModal,
  CopyRotaModal,
  CoverRunModal,
  QuickVisitModal,
  SuggestCarerModal,
  VisitQuickEditDrawer,
  type RotaClientOption,
} from "@/components/rota-tools-modals";

type Visit = {
  id: string;
  scheduledDate: string;
  scheduledStartStr: string;
  scheduledEndStr: string;
  status: string;
  visitType: string | null;
  notes: string | null;
  client: {
    id: string;
    firstName: string;
    lastName: string;
    clientReference: string | null;
    postcode: string | null;
  };
  staffProfile: {
    id: string;
    firstName: string;
    lastName: string;
    employeeNumber: string | null;
  } | null;
  recurrence: { id: string; frequency: string } | null;
};

type Shift = {
  id: string;
  scheduledDate: string;
  scheduledStartStr: string;
  scheduledEndStr: string;
  status: string;
  locationName: string;
  assignments: Array<{
    id: string;
    staffProfile: { id: string; firstName: string; lastName: string };
  }>;
};

type Absence = {
  id: string;
  staffProfileId: string;
  type: string;
  startDate: string;
  endDate: string;
  isFullDay: boolean;
  staffProfile: { firstName: string; lastName: string };
};

type RotaData = {
  visits: Visit[];
  shifts: Shift[];
  absences: Absence[];
  weeklyCapacity?: Record<string, { scheduledHours: number; contractedHours: number }>;
};

type StaffProfile = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNumber: string | null;
  jobTitle?: string | null;
  contractedWeeklyHours?: number;
};

type ViewMode = "day" | "matrix" | "week" | "month" | "list";
type GroupMode = "staff" | "client";
type ColorByMode = "status" | "type";
type StatusFilter = "ALL" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "MISSED" | "CANCELLED";
type TimeBand = "full" | "night" | "morning" | "afternoon" | "evening";

type Conflict = {
  type: string;
  severity: "warning" | "error";
  message: string;
  details: string;
};

const TIME_BANDS: Record<TimeBand, { label: string; startHour: number; endHour: number }> = {
  full: { label: "All day", startHour: 6, endHour: 22 },
  night: { label: "Night", startHour: 0, endHour: 8 },
  morning: { label: "Morning", startHour: 6, endHour: 13 },
  afternoon: { label: "Afternoon", startHour: 12, endHour: 19 },
  evening: { label: "Evening", startHour: 17, endHour: 24 },
};

const absenceTypeLabels: Record<string, string> = {
  ANNUAL_LEAVE: "Annual leave",
  SICK_LEAVE: "Sick leave",
  UNPAID_LEAVE: "Unpaid leave",
  COMPASSIONATE: "Compassionate",
  MATERNITY: "Maternity",
  PATERNITY: "Paternity",
  UNAVAILABLE: "Unavailable",
  OTHER: "Other",
};

function parseHmToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map((part) => parseInt(part, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function getVisitBlockStyle(visit: Visit, colorBy: ColorByMode = "status"): string {
  if (colorBy === "type") {
    const t = (visit.visitType ?? "").toLowerCase();
    if (t.includes("med")) return "bg-[#FDE2E4] border-[#F9B4BC] text-[#9F1239]";
    if (t.includes("meal")) return "bg-[#FEF0B8] border-[#F8D86B] text-[#854D0E]";
    if (t.includes("comp")) return "bg-[#D9F4E5] border-[#A7E6C5] text-[#065F46]";
    if (t.includes("dom") || t.includes("double")) {
      return "bg-[#EAE2FE] border-[#CFC0FC] text-[#4C1D95]";
    }
    return "bg-[#D8ECFD] border-[#B2D9FB] text-[#0C4A6E]";
  }

  if (visit.status === "COMPLETED") {
    return "bg-[#D9F4E5] border-[#A7E6C5] text-[#065F46]";
  }
  if (visit.status === "IN_PROGRESS") {
    return "bg-[#FEF0B8] border-[#F8D86B] text-[#854D0E]";
  }
  if (visit.status === "MISSED") {
    return "bg-[#FDE2E4] border-[#F9B4BC] text-[#9F1239]";
  }
  if (visit.status === "CANCELLED") {
    return "bg-slate-100 border-slate-200 text-slate-500 line-through";
  }
  const startMins = parseHmToMinutes(visit.scheduledStartStr);
  if (startMins >= 19 * 60) {
    return "bg-[#EAE2FE] border-[#CFC0FC] text-[#4C1D95]";
  }
  return "bg-[#D8ECFD] border-[#B2D9FB] text-[#0C4A6E]";
}

function getAvatarTone(seed: string): string {
  const tones = [
    "bg-[#DCF0FE] text-[#0C4A6E]",
    "bg-[#ECE6FE] text-[#4C1D95]",
    "bg-[#DCF6E8] text-[#065F46]",
    "bg-[#FDE7DC] text-[#9A3412]",
    "bg-amber-100 text-amber-900",
    "bg-rose-100 text-rose-800",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % tones.length;
  }
  return tones[Math.abs(hash) % tones.length];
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

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getMonthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function getMonthEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

interface RotaCalendarProps {
  canManage: boolean;
  canCreateVisit?: boolean;
  staffList?: StaffProfile[];
  clientList?: RotaClientOption[];
}

export function RotaCalendar({
  canManage,
  canCreateVisit = false,
  staffList = [],
  clientList = [],
}: RotaCalendarProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("day");
  const [groupMode, setGroupMode] = useState<GroupMode>("staff");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [timeBand, setTimeBand] = useState<TimeBand>("full");
  const [searchQuery, setSearchQuery] = useState("");
  const [withVisitsOnly, setWithVisitsOnly] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [nowClock, setNowClock] = useState(() => new Date());

  const [data, setData] = useState<RotaData>({ visits: [], shifts: [], absences: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [draggedVisit, setDraggedVisit] = useState<Visit | null>(null);
  const [rescheduleModal, setRescheduleModal] = useState<{
    visit: Visit;
    targetDate: string;
    targetStaffId?: string | null;
    targetStaffName?: string;
  } | null>(null);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [overrideReason, setOverrideReason] = useState("");
  const [rescheduleError, setRescheduleError] = useState("");
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Competitor-inspired quick-setup & smart-matching modals
  const [quickVisitState, setQuickVisitState] = useState<{
    open: boolean;
    dateKey?: string;
    startTime: string;
    staffId: string;
  }>({ open: false, startTime: "09:00", staffId: "" });
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [autoAssignOpen, setAutoAssignOpen] = useState(false);
  const [suggestVisit, setSuggestVisit] = useState<Visit | null>(null);
  const [quickEditVisit, setQuickEditVisit] = useState<Visit | null>(null);
  const [coverRunTarget, setCoverRunTarget] = useState<{
    staffId: string;
    staffName: string;
    visitCount: number;
    dateKey: string;
  } | null>(null);
  const [colorBy, setColorBy] = useState<ColorByMode>("status");
  const [compactRows, setCompactRows] = useState(false);

  // Tick live "Now" indicator every 60s
  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const getDateRange = useCallback(() => {
    let startDate: Date;
    let endDate: Date;

    if (viewMode === "day" || viewMode === "list") {
      startDate = new Date(currentDate);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(startDate);
    } else if (viewMode === "week" || viewMode === "matrix") {
      startDate = getWeekStart(currentDate);
      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 6);
    } else {
      startDate = getMonthStart(currentDate);
      endDate = getMonthEnd(currentDate);
    }

    return { startDate, endDate };
  }, [viewMode, currentDate]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const { startDate, endDate } = getDateRange();
    const params = new URLSearchParams({
      startDate: startDate.toISOString().split("T")[0],
      endDate: endDate.toISOString().split("T")[0],
    });
    if (statusFilter === "CANCELLED") {
      params.set("status", "CANCELLED");
    }

    setLoading(true);
    fetch(`/api/v1/rota?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Unable to load rota.");
        return body.data as RotaData;
      })
      .then((rotaData) => {
        if (active) {
          setData(rotaData);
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
  }, [getDateRange, statusFilter, refreshKey]);

  function navigate(direction: "prev" | "next" | "today") {
    setCurrentDate((prev) => {
      if (direction === "today") return new Date();
      const delta = direction === "prev" ? -1 : 1;
      const next = new Date(prev);
      if (viewMode === "day" || viewMode === "list") {
        next.setDate(prev.getDate() + delta);
      } else if (viewMode === "week" || viewMode === "matrix") {
        next.setDate(prev.getDate() + delta * 7);
      } else {
        next.setMonth(prev.getMonth() + delta);
      }
      return next;
    });
  }

  function handleDragStart(e: React.DragEvent, visit: Visit) {
    if (!canManage || visit.status === "COMPLETED" || visit.status === "CANCELLED") return;
    setDraggedVisit(visit);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent) {
    if (!draggedVisit) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  function handleDrop(
    e: React.DragEvent,
    targetDate: string,
    targetStaffId?: string | null,
    targetStaffName?: string
  ) {
    e.preventDefault();
    if (!draggedVisit || !canManage) return;
    setRescheduleModal({
      visit: draggedVisit,
      targetDate,
      targetStaffId,
      targetStaffName,
    });
    setDraggedVisit(null);
  }

  async function handleReschedule(overrideConflicts = false) {
    if (!rescheduleModal) return;

    setRescheduleLoading(true);
    setRescheduleError("");

    try {
      const { visit, targetDate, targetStaffId } = rescheduleModal;
      const resolvedStaffId =
        targetStaffId === undefined ? visit.staffProfile?.id ?? null : targetStaffId;

      const response = await fetch(`/api/v1/rota?visitId=${visit.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledDate: targetDate,
          scheduledStart: visit.scheduledStartStr,
          scheduledEnd: visit.scheduledEndStr,
          staffProfileId: resolvedStaffId,
          overrideConflicts,
          overrideReason: overrideConflicts ? overrideReason.trim() || undefined : undefined,
        }),
      });

      const body = await response.json();

      if (response.status === 409) {
        setConflicts(body.conflicts ?? []);
        return;
      }

      if (!response.ok) {
        throw new Error(body.error ?? "Failed to update visit.");
      }

      setRescheduleModal(null);
      setConflicts([]);
      setOverrideReason("");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setRescheduleError(err instanceof Error ? err.message : "An error occurred.");
    } finally {
      setRescheduleLoading(false);
    }
  }

  // Filter visits by search & status pill
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const filteredVisits = useMemo(() => {
    return data.visits.filter((v) => {
      if (statusFilter !== "ALL" && v.status !== statusFilter) return false;
      if (trimmedSearch) {
        const clientFull = `${v.client.firstName} ${v.client.lastName} ${v.client.postcode ?? ""}`.toLowerCase();
        const staffFull = v.staffProfile
          ? `${v.staffProfile.firstName} ${v.staffProfile.lastName}`.toLowerCase()
          : "unassigned open shift";
        if (!clientFull.includes(trimmedSearch) && !staffFull.includes(trimmedSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [data.visits, statusFilter, trimmedSearch]);

  // Top KPI Strip Stats
  const kpi = useMemo(() => {
    const all = data.visits;
    const nowMinutes = nowClock.getHours() * 60 + nowClock.getMinutes();
    const todayKey = nowClock.toISOString().split("T")[0];

    let completed = 0;
    let inProgress = 0;
    let missed = 0;
    let overdue = 0;
    let unassigned = 0;
    const activeStaffSet = new Set<string>();

    for (const v of all) {
      if (v.status === "COMPLETED") completed++;
      if (v.status === "IN_PROGRESS") inProgress++;
      if (v.status === "MISSED") missed++;
      if (!v.staffProfile) unassigned++;
      if (v.staffProfile) activeStaffSet.add(v.staffProfile.id);

      const vDate = v.scheduledDate.split("T")[0];
      if (
        v.status === "SCHEDULED" &&
        vDate === todayKey &&
        parseHmToMinutes(v.scheduledStartStr) + 15 < nowMinutes
      ) {
        overdue++;
      }
    }

    return {
      total: all.length,
      completed,
      inProgress,
      staffOnDuty: activeStaffSet.size,
      overdue,
      missed,
      openShifts: unassigned,
    };
  }, [data.visits, nowClock]);

  const { startDate, endDate } = getDateRange();
  const dates = formatDateRange(startDate, endDate);
  const currentDayKey = currentDate.toISOString().split("T")[0];
  const todayKey = nowClock.toISOString().split("T")[0];
  const isViewingToday = currentDayKey === todayKey;

  const headerSubtitle =
    viewMode === "day" || viewMode === "list"
      ? startDate.toLocaleDateString("en-GB", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : viewMode === "week" || viewMode === "matrix"
        ? `${startDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${endDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
        : startDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  // Swimlane timeline geometry
  const bandConfig = TIME_BANDS[timeBand];
  const hoursList = useMemo(() => {
    const hrs: number[] = [];
    for (let h = bandConfig.startHour; h < bandConfig.endHour; h++) {
      hrs.push(h);
    }
    return hrs;
  }, [bandConfig]);

  const timelineStartMins = bandConfig.startHour * 60;
  const timelineTotalMins = (bandConfig.endHour - bandConfig.startHour) * 60;
  const nowMinutes = nowClock.getHours() * 60 + nowClock.getMinutes();
  const nowPercent = ((nowMinutes - timelineStartMins) / timelineTotalMins) * 100;
  const showNowLine = isViewingToday && nowPercent >= 0 && nowPercent <= 100;
  const nowLabel = `${String(nowClock.getHours()).padStart(2, "0")}:${String(nowClock.getMinutes()).padStart(2, "0")}`;

  // Build Day Timeline Rows (By staff OR By client)
  const dayVisits = useMemo(
    () => filteredVisits.filter((v) => v.scheduledDate.split("T")[0] === currentDayKey),
    [filteredVisits, currentDayKey]
  );

  const unassignedDayVisits = useMemo(
    () => dayVisits.filter((v) => !v.staffProfile),
    [dayVisits]
  );

  const staffRows = useMemo(() => {
    // Merge passed staffList with any staff found in visits
    const map = new Map<string, StaffProfile>();
    for (const s of staffList) map.set(s.id, s);
    for (const v of dayVisits) {
      if (v.staffProfile && !map.has(v.staffProfile.id)) {
        map.set(v.staffProfile.id, {
          id: v.staffProfile.id,
          firstName: v.staffProfile.firstName,
          lastName: v.staffProfile.lastName,
          employeeNumber: v.staffProfile.employeeNumber,
          jobTitle: "Care Worker",
        });
      }
    }

    return Array.from(map.values())
      .map((staff) => {
        const visits = dayVisits.filter((v) => v.staffProfile?.id === staff.id);
        const dayShiftsForStaff = data.shifts.filter(
          (sh) =>
            sh.scheduledDate.split("T")[0] === currentDayKey &&
            sh.assignments.some((a) => a.staffProfile.id === staff.id)
        );
        const totalMins = visits.reduce((sum, v) => {
          const s = parseHmToMinutes(v.scheduledStartStr);
          let e = parseHmToMinutes(v.scheduledEndStr);
          if (e <= s) e += 24 * 60;
          return sum + (e - s);
        }, 0) + dayShiftsForStaff.reduce((sum, sh) => {
          const s = parseHmToMinutes(sh.scheduledStartStr);
          let e = parseHmToMinutes(sh.scheduledEndStr);
          if (e <= s) e += 24 * 60;
          return sum + (e - s);
        }, 0);
        const absence = data.absences.find((a) => {
          if (a.staffProfileId !== staff.id) return false;
          const d = new Date(currentDayKey);
          return d >= new Date(a.startDate) && d <= new Date(a.endDate);
        });
        const sortedVisits = [...visits].sort((a, b) =>
          a.scheduledStartStr.localeCompare(b.scheduledStartStr)
        );
        // Detect tight travel gaps (< 10 mins between visits for different clients)
        let tightGapCount = 0;
        for (let i = 1; i < sortedVisits.length; i++) {
          const prev = sortedVisits[i - 1];
          const curr = sortedVisits[i];
          if (prev.client.id !== curr.client.id) {
            const gap =
              parseHmToMinutes(curr.scheduledStartStr) - parseHmToMinutes(prev.scheduledEndStr);
            if (gap >= 0 && gap < 10) tightGapCount++;
          }
        }
        const weeklyCap = data.weeklyCapacity?.[staff.id] ?? {
          scheduledHours: Math.round((totalMins / 60) * 10) / 10,
          contractedHours: staff.contractedWeeklyHours ?? 37.5,
        };
        return {
          staff,
          visits: sortedVisits,
          shifts: dayShiftsForStaff,
          totalHours: Math.round((totalMins / 60) * 10) / 10,
          weeklyCap,
          tightGapCount,
          absence,
        };
      })
      .filter((row) => {
        if (withVisitsOnly && row.visits.length === 0 && row.shifts.length === 0) return false;
        if (trimmedSearch) {
          const staffMatch = `${row.staff.firstName} ${row.staff.lastName} ${row.staff.jobTitle ?? ""}`
            .toLowerCase()
            .includes(trimmedSearch);
          return staffMatch || row.visits.length > 0 || row.shifts.length > 0;
        }
        return true;
      });
  }, [staffList, dayVisits, data.shifts, data.absences, data.weeklyCapacity, currentDayKey, withVisitsOnly, trimmedSearch]);

  const clientRows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; postcode: string | null; visits: Visit[] }>();
    for (const v of dayVisits) {
      const existing = map.get(v.client.id) ?? {
        id: v.client.id,
        name: `${v.client.firstName} ${v.client.lastName}`,
        postcode: v.client.postcode,
        visits: [],
      };
      existing.visits.push(v);
      map.set(v.client.id, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [dayVisits]);

  // Group visits by date for Week/Month views
  const visitsByDate = useMemo(() => {
    const grouped: Record<string, Visit[]> = {};
    for (const d of dates) grouped[d] = [];
    for (const v of filteredVisits) {
      const key = v.scheduledDate.split("T")[0];
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(v);
    }
    for (const key of Object.keys(grouped)) {
      grouped[key].sort((a, b) => a.scheduledStartStr.localeCompare(b.scheduledStartStr));
    }
    return grouped;
  }, [dates, filteredVisits]);

  function getVisitPositionStyle(visit: Visit) {
    const startMins = parseHmToMinutes(visit.scheduledStartStr);
    let endMins = parseHmToMinutes(visit.scheduledEndStr);
    if (endMins <= startMins) endMins += 24 * 60;

    const clampedStart = Math.max(startMins, timelineStartMins);
    const clampedEnd = Math.min(endMins, timelineStartMins + timelineTotalMins);
    if (clampedEnd <= clampedStart) return null;

    const leftPct = ((clampedStart - timelineStartMins) / timelineTotalMins) * 100;
    const widthPct = Math.max(4.5, ((clampedEnd - clampedStart) / timelineTotalMins) * 100);
    return { left: `${leftPct}%`, width: `${widthPct}%` };
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Visits and roster
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">{headerSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Printer size={14} aria-hidden="true" /> Print
          </button>
          {canManage && canCreateVisit && (
            <button
              type="button"
              onClick={() => setCopyModalOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-sky-200 bg-[#DCF0FE] px-3.5 text-xs font-semibold text-[#0C4A6E] shadow-2xs transition hover:bg-[#c8e6fc]"
            >
              <Copy size={14} aria-hidden="true" /> Copy week
            </button>
          )}
          {canManage && kpi.openShifts > 0 && (
            <button
              type="button"
              onClick={() => setAutoAssignOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-violet-200 bg-[#ECE6FE] px-3.5 text-xs font-semibold text-[#4C1D95] shadow-2xs transition hover:bg-[#ddd3fc]"
            >
              <Sparkles size={14} aria-hidden="true" /> Auto-fill ({kpi.openShifts})
            </button>
          )}
          {canCreateVisit && (
            <button
              type="button"
              onClick={() =>
                setQuickVisitState({ open: true, dateKey: currentDayKey, startTime: "09:00", staffId: "" })
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#146C43]"
            >
              <Plus size={15} aria-hidden="true" /> Quick visit
            </button>
          )}
        </div>
      </header>

      {/* Compact 7-Stat KPI Summary Strip (single swipeable row on mobile) */}
      <section className="no-scrollbar flex gap-5 overflow-x-auto rounded-3xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs sm:grid sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
        <div className="shrink-0">
          <p className="text-2xl font-bold text-slate-900">{kpi.total}</p>
          <p className="whitespace-nowrap text-xs text-slate-500">
            {viewMode === "day" || viewMode === "list" ? "visits today" : "visits shown"}
          </p>
        </div>
        <div className="shrink-0">
          <p className="text-2xl font-bold text-[#1B8754]">{kpi.completed}</p>
          <p className="whitespace-nowrap text-xs text-slate-500">completed</p>
        </div>
        <div className="shrink-0">
          <p className="text-2xl font-bold text-amber-600">{kpi.inProgress}</p>
          <p className="whitespace-nowrap text-xs text-slate-500">in progress</p>
        </div>
        <div className="shrink-0">
          <p className="text-2xl font-bold text-sky-700">{kpi.staffOnDuty}</p>
          <p className="whitespace-nowrap text-xs text-slate-500">staff on duty</p>
        </div>
        <div className="shrink-0">
          <p className={`text-2xl font-bold ${kpi.overdue > 0 ? "text-amber-600" : "text-slate-900"}`}>
            {kpi.overdue}
          </p>
          <p className="whitespace-nowrap text-xs text-slate-500">overdue</p>
        </div>
        <div className="shrink-0">
          <p className={`text-2xl font-bold ${kpi.missed > 0 ? "text-rose-600" : "text-slate-900"}`}>
            {kpi.missed}
          </p>
          <p className="whitespace-nowrap text-xs text-slate-500">missed</p>
        </div>
        <div className="shrink-0">
          <p className={`text-2xl font-bold ${kpi.openShifts > 0 ? "text-orange-600" : "text-slate-900"}`}>
            {kpi.openShifts}
          </p>
          <p className="whitespace-nowrap text-xs text-slate-500">open shifts</p>
        </div>
      </section>

      {/* Filter & Navigation Pill Controls */}
      <section className="space-y-3">
        {/* Row 1: View Mode + Grouping + Date Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* View Mode Pills */}
            <div className="no-scrollbar inline-flex max-w-full items-center overflow-x-auto rounded-full border border-slate-200 bg-white p-1 shadow-xs">
              {(
                [
                  ["day", "Day"],
                  ["matrix", "Matrix"],
                  ["week", "Week"],
                  ["month", "Month"],
                  ["list", "List"],
                ] as Array<[ViewMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    viewMode === mode
                      ? "bg-[#12372A] text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Colour-By & Density Quick Toggles */}
            <div className="hidden items-center gap-1.5 sm:inline-flex">
              <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setColorBy("status")}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    colorBy === "status" ? "bg-[#DCF6E8] text-[#146C43]" : "text-slate-500"
                  }`}
                >
                  By status
                </button>
                <button
                  type="button"
                  onClick={() => setColorBy("type")}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    colorBy === "type" ? "bg-[#ECE6FE] text-[#4C1D95]" : "text-slate-500"
                  }`}
                >
                  By type
                </button>
              </div>
              {viewMode === "day" && (
                <button
                  type="button"
                  onClick={() => setCompactRows((v) => !v)}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                    compactRows
                      ? "border-[#12372A] bg-[#12372A] text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {compactRows ? "Compact" : "Comfortable"}
                </button>
              )}
            </div>

            {/* Group By Toggle (Day Timeline) */}
            {viewMode === "day" && (
              <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setGroupMode("staff")}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    groupMode === "staff"
                      ? "bg-[#12372A] text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  By staff
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode("client")}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    groupMode === "client"
                      ? "bg-[#12372A] text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  By client
                </button>
              </div>
            )}
          </div>

          {/* Date Pager */}
          <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => navigate("prev")}
              aria-label="Previous period"
              className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => navigate("today")}
              className="px-3 py-1 text-xs font-semibold text-slate-800 hover:text-[#1B8754]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate("next")}
              aria-label="Next period"
              className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Row 2: Search + Horizontally Scrollable Status Filter Pills + With visits only */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-56">
              <Search
                size={14}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search staff or client"
                className="h-10 w-full rounded-full border border-slate-200 bg-white pl-9 pr-3 text-base text-slate-800 placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none sm:h-9 sm:text-xs"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {(
                [
                  ["ALL", "All visits"],
                  ["SCHEDULED", "Scheduled"],
                  ["IN_PROGRESS", "In progress"],
                  ["COMPLETED", "Completed"],
                  ["MISSED", "Missed"],
                  ["CANCELLED", "Cancelled"],
                ] as Array<[StatusFilter, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    statusFilter === val
                      ? "bg-[#12372A] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {viewMode === "day" && groupMode === "staff" && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={withVisitsOnly}
                onChange={(e) => setWithVisitsOnly(e.target.checked)}
                className="size-4 rounded border-slate-300 accent-[#1B8754]"
              />
              With visits only
            </label>
          )}
        </div>

        {/* Row 3: Horizontally Scrollable Time-of-Day Jump Pills (Day Timeline only) */}
        {viewMode === "day" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  navigate("today");
                  setTimeBand("full");
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <span className="size-1.5 rounded-full bg-rose-600" />
                Now, {nowLabel}
              </button>
              {(["full", "night", "morning", "afternoon", "evening"] as TimeBand[]).map(
                (band) => (
                  <button
                    key={band}
                    type="button"
                    onClick={() => setTimeBand(band)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      timeBand === band
                        ? "bg-[#DCF6E8] text-[#146C43]"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {TIME_BANDS[band].label}
                  </button>
                )
              )}
            </div>

            <p className="text-xs font-medium text-slate-500">
              {groupMode === "staff" ? `${staffRows.length} staff` : `${clientRows.length} clients`},{" "}
              {unassignedDayVisits.length} unassigned
            </p>
          </div>
        )}
      </section>

      {/* Main Schedule Surface */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        {error ? (
          <div role="alert" className="p-8 text-center text-sm text-rose-700">
            {error}
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading roster...</div>
        ) : viewMode === "day" ? (
          /* HOURLY SWIMLANE TIMELINE VIEW */
          <div className="overflow-x-auto">
            <div className="min-w-[920px]">
              {/* Timeline Column Header (sticky left label on mobile horizontal scroll) */}
              <div className="flex border-b border-slate-200 bg-slate-50/70">
                <div className="sticky left-0 z-20 w-36 shrink-0 border-r border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-500 sm:w-56 sm:px-4">
                  {groupMode === "staff" ? "Staff" : "Client"}
                </div>
                <div className="relative flex flex-1">
                  {hoursList.map((hr) => (
                    <div
                      key={hr}
                      className="flex-1 border-r border-slate-200/70 px-2 py-3 text-center font-mono text-[11px] font-medium text-slate-500 last:border-r-0"
                    >
                      {String(hr).padStart(2, "0")}:00
                    </div>
                  ))}
                  {showNowLine && (
                    <div
                      style={{ left: `${nowPercent}%` }}
                      className="pointer-events-none absolute -bottom-2.5 z-20 -translate-x-1/2 rounded-full bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow-sm"
                    >
                      {nowLabel}
                    </div>
                  )}
                </div>
              </div>

              {/* Open Shifts / Unassigned Swimlane */}
              {groupMode === "staff" && (
                <div
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, currentDayKey, null, "Unassigned (Open shift)")}
                  className="flex border-b border-amber-200/80 bg-[#FFF9E6]"
                >
                  <div className="sticky left-0 z-20 flex w-36 shrink-0 flex-col justify-center border-r border-amber-200/80 bg-[#FFF9E6] px-3 py-3 sm:w-56 sm:px-4">
                    <p className="text-xs font-bold text-slate-900 sm:text-sm">Open shifts</p>
                    <p className="text-[11px] font-medium text-amber-800 sm:text-xs">
                      {unassignedDayVisits.length} unassigned
                    </p>
                  </div>
                  <div className="relative min-h-[64px] flex-1">
                    {/* Vertical Hour Gridlines */}
                    <div className="pointer-events-none absolute inset-0 flex">
                      {hoursList.map((hr) => (
                        <div key={hr} className="flex-1 border-r border-amber-200/50 last:border-r-0" />
                      ))}
                    </div>
                    {showNowLine && (
                      <div
                        style={{ left: `${nowPercent}%` }}
                        className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rose-500"
                      />
                    )}
                    {unassignedDayVisits.map((visit) => {
                      const pos = getVisitPositionStyle(visit);
                      if (!pos) return null;
                      return (
                        <button
                          key={visit.id}
                          type="button"
                          draggable={canManage}
                          onDragStart={(e) => handleDragStart(e, visit)}
                          onClick={() =>
                            canManage ? setSuggestVisit(visit) : undefined
                          }
                          style={pos}
                          title={`Click to smart-assign ${visit.client.firstName} ${visit.client.lastName} (${visit.scheduledStartStr}–${visit.scheduledEndStr})`}
                          className="absolute top-2 bottom-2 z-10 flex flex-col justify-center overflow-hidden rounded-xl border border-amber-300 bg-[#FEF0B8] px-2.5 text-left text-amber-950 shadow-2xs transition hover:z-20 hover:shadow-md"
                        >
                          <p className="truncate text-xs font-bold">
                            {visit.client.firstName} {visit.client.lastName}
                          </p>
                          <p className="truncate text-[10px] opacity-85">
                            {visit.scheduledStartStr}–{visit.scheduledEndStr} · Tap to assign
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Staff or Client Swimlane Rows */}
              {groupMode === "staff" ? (
                staffRows.length === 0 ? (
                  <p className="p-10 text-center text-sm text-slate-500">
                    No staff match your current filter.
                  </p>
                ) : (
                  staffRows.map(({ staff, visits, shifts: staffShifts, totalHours, weeklyCap, tightGapCount, absence }) => {
                    const capPct =
                      weeklyCap.contractedHours > 0
                        ? Math.min(100, Math.round((weeklyCap.scheduledHours / weeklyCap.contractedHours) * 100))
                        : 0;
                    const capColor =
                      weeklyCap.scheduledHours > weeklyCap.contractedHours
                        ? "bg-rose-500"
                        : capPct >= 85
                          ? "bg-amber-500"
                          : "bg-[#1B8754]";
                    const scheduledCount = visits.filter((v) => v.status === "SCHEDULED").length;

                    return (
                    <div
                      key={staff.id}
                      onDragOver={handleDragOver}
                      onDrop={(e) =>
                        handleDrop(
                          e,
                          currentDayKey,
                          staff.id,
                          `${staff.firstName} ${staff.lastName}`
                        )
                      }
                      className="flex border-b border-slate-100 last:border-b-0 hover:bg-slate-50/40"
                    >
                      <div className={`sticky left-0 z-20 flex w-36 shrink-0 items-center gap-2 border-r border-slate-200/80 bg-white px-3 sm:w-56 sm:gap-3 sm:px-4 ${compactRows ? "py-1.5" : "py-3"}`}>
                        <span
                          className={`grid shrink-0 place-items-center rounded-full font-bold ${compactRows ? "size-7 text-[10px]" : "size-8 text-[11px] sm:size-9 sm:text-xs"} ${getAvatarTone(staff.id)}`}
                        >
                          {staff.firstName.charAt(0)}
                          {staff.lastName.charAt(0)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="truncate text-xs font-semibold text-slate-900 sm:text-sm">
                              {staff.firstName} {staff.lastName}
                            </p>
                            {canManage && scheduledCount > 0 && (
                              <button
                                type="button"
                                title={`Cover ${staff.firstName}'s run (e.g. sick call)`}
                                onClick={() =>
                                  setCoverRunTarget({
                                    staffId: staff.id,
                                    staffName: `${staff.firstName} ${staff.lastName}`,
                                    visitCount: scheduledCount,
                                    dateKey: currentDayKey,
                                  })
                                }
                                className="hidden shrink-0 items-center gap-0.5 rounded-full bg-[#FDE7DC] px-1.5 py-0.5 text-[9px] font-bold text-[#9A3412] transition hover:bg-[#fbd5c2] sm:inline-flex print:hidden"
                              >
                                <UserMinus size={9} /> Cover
                              </button>
                            )}
                          </div>
                          <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">
                            <span className="font-semibold text-[#1B8754]">{totalHours}h</span> today
                            <span className="hidden sm:inline">
                              {" "}· {weeklyCap.scheduledHours}/{weeklyCap.contractedHours}h wk
                            </span>
                          </p>
                          {/* Weekly Capacity Bar */}
                          {!compactRows && (
                            <div className="mt-1 hidden h-1.5 w-full overflow-hidden rounded-full bg-slate-100 sm:block">
                              <div
                                style={{ width: `${capPct}%` }}
                                className={`h-full rounded-full transition-all ${capColor}`}
                              />
                            </div>
                          )}
                          {tightGapCount > 0 && (
                            <span className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">
                              <AlertTriangle size={9} /> {tightGapCount} tight travel
                            </span>
                          )}
                          {absence && (
                            <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <Palmtree size={10} /> {absenceTypeLabels[absence.type] ?? absence.type}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className={`relative flex-1 ${compactRows ? "min-h-[50px]" : "min-h-[72px]"}`}>
                        {/* Clickable Empty Hour Slots */}
                        <div className="absolute inset-0 flex">
                          {hoursList.map((hr) => (
                            <button
                              key={hr}
                              type="button"
                              disabled={!canCreateVisit}
                              title={
                                canCreateVisit
                                  ? `Click to schedule ${staff.firstName} at ${String(hr).padStart(2, "0")}:00`
                                  : undefined
                              }
                              onClick={() =>
                                canCreateVisit &&
                                setQuickVisitState({
                                  open: true,
                                  dateKey: currentDayKey,
                                  startTime: `${String(hr).padStart(2, "0")}:00`,
                                  staffId: staff.id,
                                })
                              }
                              className={`flex-1 border-r border-slate-100 last:border-r-0 ${
                                canCreateVisit ? "transition hover:bg-[#DCF6E8]/40" : ""
                              }`}
                            />
                          ))}
                        </div>

                        {showNowLine && (
                          <div
                            style={{ left: `${nowPercent}%` }}
                            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rose-500/80"
                          />
                        )}

                        {/* Unified Fixed-Location Shifts on Carer Swimlane */}
                        {staffShifts.map((shift) => {
                          const sStart = parseHmToMinutes(shift.scheduledStartStr);
                          let sEnd = parseHmToMinutes(shift.scheduledEndStr);
                          if (sEnd <= sStart) sEnd += 24 * 60;
                          const cStart = Math.max(sStart, timelineStartMins);
                          const cEnd = Math.min(sEnd, timelineStartMins + timelineTotalMins);
                          if (cEnd <= cStart) return null;
                          const left = `${((cStart - timelineStartMins) / timelineTotalMins) * 100}%`;
                          const width = `${Math.max(5, ((cEnd - cStart) / timelineTotalMins) * 100)}%`;

                          return (
                            <Link
                              key={`shift-${shift.id}`}
                              href={`/shifts/${shift.id}`}
                              style={{ left, width }}
                              title={`Shift: ${shift.locationName} (${shift.scheduledStartStr}–${shift.scheduledEndStr})`}
                              className="absolute top-1.5 bottom-1.5 z-10 flex flex-col justify-center overflow-hidden rounded-xl border border-indigo-300 bg-[#E8E4FE] px-2.5 text-indigo-950 shadow-2xs transition hover:z-20 hover:shadow-md"
                            >
                              <p className="flex items-center gap-1 truncate text-[11px] font-bold">
                                <Building2 size={10} className="shrink-0" /> {shift.locationName}
                              </p>
                              {!compactRows && (
                                <p className="truncate text-[10px] opacity-80">
                                  Shift · {shift.scheduledStartStr}–{shift.scheduledEndStr}
                                </p>
                              )}
                            </Link>
                          );
                        })}

                        {/* Care Visits (click opens Slide-Over Quick-Edit Drawer!) */}
                        {visits.map((visit) => {
                          const pos = getVisitPositionStyle(visit);
                          if (!pos) return null;
                          return (
                            <button
                              key={visit.id}
                              type="button"
                              draggable={
                                canManage &&
                                visit.status !== "COMPLETED" &&
                                visit.status !== "CANCELLED"
                              }
                              onDragStart={(e) => handleDragStart(e, visit)}
                              onClick={() => setQuickEditVisit(visit)}
                              style={pos}
                              title={`${visit.client.firstName} ${visit.client.lastName} · ${visit.scheduledStartStr}–${visit.scheduledEndStr} (${visit.status})`}
                              className={`absolute top-1.5 bottom-1.5 z-10 flex flex-col justify-center overflow-hidden rounded-xl border px-2.5 text-left shadow-2xs transition hover:z-20 hover:shadow-md ${getVisitBlockStyle(visit, colorBy)}`}
                            >
                              <p className="truncate text-xs font-bold">
                                {visit.client.firstName} {visit.client.lastName}
                              </p>
                              {!compactRows && (
                                <p className="truncate text-[10px] font-medium opacity-80">
                                  {visit.scheduledStartStr} to {visit.scheduledEndStr}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                  })
                )
              ) : clientRows.length === 0 ? (
                <p className="p-10 text-center text-sm text-slate-500">
                  No client visits scheduled for this day.
                </p>
              ) : (
                clientRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex border-b border-slate-100 last:border-b-0 hover:bg-slate-50/40"
                  >
                    <div className="flex w-56 shrink-0 items-center gap-3 border-r border-slate-200/80 px-4 py-3">
                      <span
                        className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ${getAvatarTone(row.id)}`}
                      >
                        {row.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{row.name}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {row.postcode || `${row.visits.length} visit(s)`}
                        </p>
                      </div>
                    </div>
                    <div className="relative min-h-[68px] flex-1">
                      <div className="pointer-events-none absolute inset-0 flex">
                        {hoursList.map((hr) => (
                          <div
                            key={hr}
                            className="flex-1 border-r border-slate-100 last:border-r-0"
                          />
                        ))}
                      </div>
                      {showNowLine && (
                        <div
                          style={{ left: `${nowPercent}%` }}
                          className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rose-500/80"
                        />
                      )}
                      {row.visits.map((visit) => {
                        const pos = getVisitPositionStyle(visit);
                        if (!pos) return null;
                        return (
                          <Link
                            key={visit.id}
                            href={`/visits/${visit.id}`}
                            style={pos}
                            className={`absolute top-2 bottom-2 z-10 flex flex-col justify-center overflow-hidden rounded-xl border px-2.5 shadow-2xs transition hover:z-20 hover:shadow-md ${getVisitBlockStyle(visit)}`}
                          >
                            <p className="truncate text-xs font-bold">
                              {visit.staffProfile
                                ? `${visit.staffProfile.firstName} ${visit.staffProfile.lastName}`
                                : "Unassigned"}
                            </p>
                            <p className="truncate text-[10px] font-medium opacity-80">
                              {visit.scheduledStartStr} to {visit.scheduledEndStr}
                            </p>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : viewMode === "matrix" ? (
          /* STAFF × 7-DAY WEEKLY MATRIX GRID (RotaCloud / Deputy / CareLineLive style) */
          <div className="overflow-x-auto">
            <div className="min-w-[920px]">
              <div className="grid grid-cols-[200px_repeat(7,minmax(100px,1fr))] border-b border-slate-200 bg-slate-50">
                <div className="sticky left-0 z-20 border-r border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500">
                  Team member
                </div>
                {dates.map((dateStr) => {
                  const d = new Date(`${dateStr}T00:00:00`);
                  const isToday = dateStr === todayKey;
                  return (
                    <div
                      key={dateStr}
                      className={`border-r border-slate-200/80 px-2 py-2.5 text-center last:border-r-0 ${
                        isToday ? "bg-[#DCF6E8]" : ""
                      }`}
                    >
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        {d.toLocaleDateString("en-GB", { weekday: "short" })}
                      </p>
                      <p className={`text-sm font-bold ${isToday ? "text-[#146C43]" : "text-slate-900"}`}>
                        {d.getDate()} {d.toLocaleDateString("en-GB", { month: "short" })}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Open Shifts Row */}
              <div className="grid grid-cols-[200px_repeat(7,minmax(100px,1fr))] border-b border-amber-200 bg-[#FFF9E6]">
                <div className="sticky left-0 z-20 flex flex-col justify-center border-r border-amber-200 bg-[#FFF9E6] px-4 py-3">
                  <p className="text-xs font-bold text-slate-900">Open shifts</p>
                  <p className="text-[11px] font-medium text-amber-800">{kpi.openShifts} unassigned</p>
                </div>
                {dates.map((dateStr) => {
                  const openItems = (visitsByDate[dateStr] ?? []).filter((v) => !v.staffProfile);
                  return (
                    <div
                      key={dateStr}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, dateStr, null, "Unassigned (Open shift)")}
                      className="min-h-[66px] space-y-1 border-r border-amber-200/60 p-1.5 last:border-r-0"
                    >
                      {openItems.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => (canManage ? setSuggestVisit(v) : setQuickEditVisit(v))}
                          className="block w-full truncate rounded-lg border border-amber-300 bg-[#FEF0B8] px-1.5 py-1 text-left text-[10px] font-bold text-amber-950 hover:shadow-xs"
                        >
                          {v.scheduledStartStr} {v.client.lastName}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* Staff Matrix Rows */}
              {staffList.map((staff) => {
                const cap = data.weeklyCapacity?.[staff.id] ?? {
                  scheduledHours: 0,
                  contractedHours: staff.contractedWeeklyHours ?? 37.5,
                };
                const capPct =
                  cap.contractedHours > 0
                    ? Math.min(100, Math.round((cap.scheduledHours / cap.contractedHours) * 100))
                    : 0;
                const capColor =
                  cap.scheduledHours > cap.contractedHours
                    ? "bg-rose-500"
                    : capPct >= 85
                      ? "bg-amber-500"
                      : "bg-[#1B8754]";

                return (
                  <div
                    key={staff.id}
                    className="grid grid-cols-[200px_repeat(7,minmax(100px,1fr))] border-b border-slate-100 last:border-b-0 hover:bg-slate-50/40"
                  >
                    <div className="sticky left-0 z-20 flex items-center gap-2.5 border-r border-slate-200/80 bg-white px-3.5 py-2.5">
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold ${getAvatarTone(staff.id)}`}
                      >
                        {staff.firstName.charAt(0)}
                        {staff.lastName.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {staff.firstName} {staff.lastName}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {cap.scheduledHours}h / {cap.contractedHours}h
                        </p>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div style={{ width: `${capPct}%` }} className={`h-full rounded-full ${capColor}`} />
                        </div>
                      </div>
                    </div>

                    {dates.map((dateStr) => {
                      const cellVisits = (visitsByDate[dateStr] ?? []).filter(
                        (v) => v.staffProfile?.id === staff.id
                      );
                      const cellShifts = data.shifts.filter(
                        (sh) =>
                          sh.scheduledDate.split("T")[0] === dateStr &&
                          sh.assignments.some((a) => a.staffProfile.id === staff.id)
                      );
                      const cellAbsence = data.absences.find((a) => {
                        if (a.staffProfileId !== staff.id) return false;
                        const d = new Date(dateStr);
                        return d >= new Date(a.startDate) && d <= new Date(a.endDate);
                      });

                      return (
                        <div
                          key={dateStr}
                          onDragOver={handleDragOver}
                          onDrop={(e) =>
                            handleDrop(e, dateStr, staff.id, `${staff.firstName} ${staff.lastName}`)
                          }
                          className="group relative min-h-[76px] space-y-1 border-r border-slate-100 p-1.5 last:border-r-0"
                        >
                          {cellAbsence && (
                            <span className="block truncate rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              {absenceTypeLabels[cellAbsence.type] ?? cellAbsence.type}
                            </span>
                          )}
                          {cellShifts.map((sh) => (
                            <Link
                              key={`msh-${sh.id}`}
                              href={`/shifts/${sh.id}`}
                              className="block truncate rounded-lg border border-indigo-300 bg-[#E8E4FE] px-1.5 py-1 text-[10px] font-bold text-indigo-950"
                            >
                              Shift {sh.scheduledStartStr}
                            </Link>
                          ))}
                          {cellVisits.map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              draggable={canManage && v.status !== "COMPLETED" && v.status !== "CANCELLED"}
                              onDragStart={(e) => handleDragStart(e, v)}
                              onClick={() => setQuickEditVisit(v)}
                              className={`block w-full truncate rounded-lg border px-1.5 py-1 text-left text-[10px] font-bold transition hover:shadow-xs ${getVisitBlockStyle(v, colorBy)}`}
                            >
                              {v.scheduledStartStr} {v.client.lastName}
                            </button>
                          ))}
                          {canCreateVisit && (
                            <button
                              type="button"
                              title={`Add visit for ${staff.firstName} on ${dateStr}`}
                              onClick={() =>
                                setQuickVisitState({
                                  open: true,
                                  dateKey: dateStr,
                                  startTime: "09:00",
                                  staffId: staff.id,
                                })
                              }
                              className="mt-0.5 flex h-5 w-full items-center justify-center rounded-md border border-dashed border-slate-200 text-slate-400 opacity-0 transition hover:border-emerald-400 hover:bg-[#DCF6E8]/50 hover:text-[#146C43] group-hover:opacity-100 print:hidden"
                            >
                              <Plus size={11} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : viewMode === "list" ? (
          /* LIST VIEW */
          <div className="divide-y divide-slate-100">
            {dayVisits.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No visits scheduled for this day.
              </p>
            ) : (
              dayVisits.map((visit) => (
                <Link
                  key={visit.id}
                  href={`/visits/${visit.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-bold ${getVisitBlockStyle(visit)}`}
                    >
                      {visit.scheduledStartStr} – {visit.scheduledEndStr}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {visit.client.firstName} {visit.client.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {visit.visitType || "Care visit"}
                        {visit.client.postcode ? ` · ${visit.client.postcode}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-slate-700">
                      {visit.staffProfile
                        ? `${visit.staffProfile.firstName} ${visit.staffProfile.lastName}`
                        : "Unassigned"}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getVisitBlockStyle(visit)}`}
                    >
                      {visit.status.replace("_", " ")}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        ) : viewMode === "week" ? (
          /* WEEK VIEW */
          <div className="overflow-x-auto">
            <div className="grid min-w-[780px] grid-cols-7 divide-x divide-slate-200">
              {dates.map((dateStr) => {
                const date = new Date(dateStr + "T00:00:00");
                const isToday = dateStr === todayKey;
                const items = visitsByDate[dateStr] ?? [];

                return (
                  <div
                    key={dateStr}
                    className="min-h-[320px]"
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, dateStr)}
                  >
                    <div
                      className={`border-b border-slate-200 p-3 text-center ${
                        isToday ? "bg-[#DCF6E8]" : "bg-slate-50"
                      }`}
                    >
                      <p className="text-[11px] font-semibold uppercase text-slate-500">
                        {date.toLocaleDateString("en-GB", { weekday: "short" })}
                      </p>
                      <p
                        className={`mt-0.5 text-lg font-bold ${
                          isToday ? "text-[#146C43]" : "text-slate-900"
                        }`}
                      >
                        {date.getDate()}
                      </p>
                    </div>

                    <div className="space-y-2 p-2">
                      {items.length === 0 ? (
                        <p className="py-5 text-center text-xs text-slate-400">No visits</p>
                      ) : (
                        items.map((visit) => (
                          <div
                            key={visit.id}
                            draggable={
                              canManage &&
                              visit.status !== "COMPLETED" &&
                              visit.status !== "CANCELLED"
                            }
                            onDragStart={(e) => handleDragStart(e, visit)}
                            className={`group relative rounded-xl border p-2.5 text-xs transition hover:shadow-sm ${getVisitBlockStyle(visit)} ${
                              canManage &&
                              visit.status !== "COMPLETED" &&
                              visit.status !== "CANCELLED"
                                ? "cursor-grab active:cursor-grabbing"
                                : ""
                            }`}
                          >
                            {canManage &&
                              visit.status !== "COMPLETED" &&
                              visit.status !== "CANCELLED" && (
                                <GripVertical
                                  size={12}
                                  className="absolute right-1.5 top-2 opacity-0 transition group-hover:opacity-60"
                                />
                              )}
                            <Link href={`/visits/${visit.id}`} className="block">
                              <div className="flex items-center gap-1 font-mono text-[11px] font-semibold">
                                <Clock size={11} />
                                {visit.scheduledStartStr}–{visit.scheduledEndStr}
                              </div>
                              <p className="mt-1 truncate font-bold">
                                {visit.client.firstName} {visit.client.lastName}
                              </p>
                              {visit.staffProfile ? (
                                <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] opacity-80">
                                  <User size={10} /> {visit.staffProfile.firstName}{" "}
                                  {visit.staffProfile.lastName.charAt(0)}.
                                </p>
                              ) : (
                                <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                  <AlertCircle size={10} /> Open shift
                                </p>
                              )}
                              {visit.recurrence && (
                                <p className="mt-0.5 flex items-center gap-1 text-[10px] opacity-70">
                                  <Calendar size={9} /> {visit.recurrence.frequency}
                                </p>
                              )}
                            </Link>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* MONTH VIEW */
          <div className="overflow-x-auto">
            <div className="grid min-w-[760px] grid-cols-7">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div
                  key={day}
                  className="border-b border-slate-200 bg-slate-50 p-2.5 text-center text-xs font-semibold text-slate-600"
                >
                  {day}
                </div>
              ))}
              {(() => {
                const monthStart = getMonthStart(currentDate);
                const monthEnd = getMonthEnd(currentDate);
                const startDay = monthStart.getDay() || 7;
                const cells: React.ReactNode[] = [];

                for (let i = 1; i < startDay; i++) {
                  cells.push(
                    <div
                      key={`empty-${i}`}
                      className="min-h-[108px] border-b border-r border-slate-100 bg-slate-50/50"
                    />
                  );
                }

                for (let day = 1; day <= monthEnd.getDate(); day++) {
                  const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const isToday = dateStr === todayKey;
                  const items = visitsByDate[dateStr] ?? [];

                  cells.push(
                    <div
                      key={dateStr}
                      className={`min-h-[108px] border-b border-r border-slate-100 p-1.5 ${
                        isToday ? "bg-[#DCF6E8]/40" : ""
                      }`}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, dateStr)}
                    >
                      <p
                        className={`text-right text-xs font-bold ${
                          isToday ? "text-[#146C43]" : "text-slate-700"
                        }`}
                      >
                        {day}
                      </p>
                      <div className="mt-1 space-y-1">
                        {items.slice(0, 3).map((visit) => (
                          <Link
                            key={visit.id}
                            href={`/visits/${visit.id}`}
                            className={`block truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${getVisitBlockStyle(visit)}`}
                          >
                            {visit.scheduledStartStr} {visit.client.lastName}
                          </Link>
                        ))}
                        {items.length > 3 && (
                          <p className="text-center text-[10px] font-medium text-slate-500">
                            +{items.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }
                return cells;
              })()}
            </div>
          </div>
        )}
      </section>

      {/* Shifts Section */}
      {data.shifts.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-200/80 bg-[#ECE6FE]/40 px-5 py-3">
            <h3 className="text-sm font-bold text-[#4C1D95]">Fixed-location shifts</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {data.shifts.map((shift) => (
              <Link
                key={shift.id}
                href={`/shifts/${shift.id}`}
                className="flex items-center justify-between px-5 py-3.5 transition hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {new Date(shift.scheduledDate).toLocaleDateString("en-GB", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {shift.scheduledStartStr} – {shift.scheduledEndStr}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin size={13} /> {shift.locationName}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Users size={14} className="text-violet-600" />
                  {shift.assignments.length === 0 ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">
                      Unassigned
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#DCF6E8] px-2.5 py-0.5 text-[#065F46]">
                      {shift.assignments.length} staff
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Quick Visit, Copy Week, Smart Auto-Assign, Carer Suggest, Quick-Edit & Cover Modals */}
      <QuickVisitModal
        open={quickVisitState.open}
        onClose={() => setQuickVisitState((s) => ({ ...s, open: false }))}
        onCreated={() => setRefreshKey((k) => k + 1)}
        clients={clientList}
        staffList={staffList}
        initialDate={quickVisitState.dateKey ?? currentDayKey}
        initialStartTime={quickVisitState.startTime}
        initialStaffId={quickVisitState.staffId}
      />

      <CopyRotaModal
        open={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        onCopied={() => setRefreshKey((k) => k + 1)}
        currentDateKey={currentDayKey}
      />

      <AutoAssignModal
        open={autoAssignOpen}
        onClose={() => setAutoAssignOpen(false)}
        onApplied={() => setRefreshKey((k) => k + 1)}
        startDate={startDate.toISOString().split("T")[0]}
        endDate={endDate.toISOString().split("T")[0]}
      />

      <SuggestCarerModal
        visit={suggestVisit}
        onClose={() => setSuggestVisit(null)}
        onAssigned={() => setRefreshKey((k) => k + 1)}
      />

      <VisitQuickEditDrawer
        visit={quickEditVisit}
        staffList={staffList}
        canManage={canManage}
        onClose={() => setQuickEditVisit(null)}
        onUpdated={() => setRefreshKey((k) => k + 1)}
        onOpenSmartMatch={(v) => {
          const found = data.visits.find((item) => item.id === v.id);
          if (found) setSuggestVisit(found);
        }}
      />

      <CoverRunModal
        target={coverRunTarget}
        onClose={() => setCoverRunTarget(null)}
        onCovered={(openAutoFill) => {
          setRefreshKey((k) => k + 1);
          if (openAutoFill) setAutoAssignOpen(true);
        }}
      />

      {/* Reschedule / Reassign Confirmation Modal (Bottom Sheet on mobile) */}
      {rescheduleModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4 backdrop-blur-xs">
          <div className="animate-sheet-up pb-safe w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
            <h3 className="text-lg font-bold text-slate-900">Update visit schedule</h3>
            <p className="mt-2 text-sm text-slate-600">
              Move{" "}
              <strong>
                {rescheduleModal.visit.client.firstName} {rescheduleModal.visit.client.lastName}
              </strong>{" "}
              to{" "}
              <strong>
                {new Date(rescheduleModal.targetDate).toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </strong>
              {rescheduleModal.targetStaffName ? (
                <>
                  {" "}
                  assigned to <strong>{rescheduleModal.targetStaffName}</strong>
                </>
              ) : null}
              ?
            </p>

            {conflicts.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-rose-700">
                  Scheduling conflicts detected
                </p>
                {conflicts.map((c, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-3 text-xs ${
                      c.severity === "error"
                        ? "bg-rose-50 text-rose-800"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    <p className="font-semibold">{c.message}</p>
                    <p className="mt-0.5 opacity-90">{c.details}</p>
                  </div>
                ))}
                <div className="pt-2">
                  <label
                    htmlFor="override-reason"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Override justification (recorded in audit log)
                  </label>
                  <input
                    id="override-reason"
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g. Emergency cover agreed with carer"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {rescheduleError && (
              <p className="mt-4 text-sm text-rose-700">{rescheduleError}</p>
            )}

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRescheduleModal(null);
                  setConflicts([]);
                  setOverrideReason("");
                  setRescheduleError("");
                }}
                className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                disabled={rescheduleLoading}
              >
                Cancel
              </button>
              {conflicts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleReschedule(true)}
                  className="rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  disabled={rescheduleLoading}
                >
                  {rescheduleLoading ? "Saving..." : "Override & Save"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleReschedule(false)}
                  className="rounded-full bg-[#1B8754] px-4 py-2 text-xs font-semibold text-white hover:bg-[#146C43] disabled:opacity-50"
                  disabled={rescheduleLoading}
                >
                  {rescheduleLoading ? "Saving..." : "Confirm"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
