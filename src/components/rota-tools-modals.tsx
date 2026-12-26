"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Repeat,
  Save,
  Sparkles,
  UserCheck,
  UserMinus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";

export type RotaStaffOption = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNumber: string | null;
  jobTitle?: string | null;
  contractedWeeklyHours?: number;
};

export type RotaClientOption = {
  id: string;
  firstName: string;
  lastName: string;
  postcode: string | null;
};

const DURATION_PRESETS = [30, 45, 60, 90];
const VISIT_TYPES = ["Personal care", "Medication", "Meal prep", "Companionship", "Domestic"];
const WEEKDAYS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

function addMinutesToHm(hm: string, minutesToAdd: number): string {
  const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return "09:30";
  const total = Math.min(23 * 60 + 55, h * 60 + m + minutesToAdd);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

interface QuickVisitModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  clients: RotaClientOption[];
  staffList: RotaStaffOption[];
  initialDate: string;
  initialStartTime?: string;
  initialStaffId?: string;
}

export function QuickVisitModal({
  open,
  onClose,
  onCreated,
  clients,
  staffList,
  initialDate,
  initialStartTime = "09:00",
  initialStaffId = "",
}: QuickVisitModalProps) {
  const toast = useToast();
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [staffProfileId, setStaffProfileId] = useState(initialStaffId);
  const [isDoubleUp, setIsDoubleUp] = useState(false);
  const [secondStaffProfileId, setSecondStaffProfileId] = useState("");
  const [startDate, setStartDate] = useState(initialDate);
  const [scheduledStart, setScheduledStart] = useState(initialStartTime);
  const [durationMins, setDurationMins] = useState(30);
  const [visitType, setVisitType] = useState("Personal care");
  const [notes, setNotes] = useState("");
  const [enableRepeat, setEnableRepeat] = useState(false);
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeks, setWeeks] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setStartDate(initialDate);
    setScheduledStart(initialStartTime);
    setStaffProfileId(initialStaffId);
    if (!clientId && clients[0]) setClientId(clients[0].id);
    setError("");
  }, [open, initialDate, initialStartTime, initialStaffId, clients, clientId]);

  if (!open) return null;

  const scheduledEnd = addMinutesToHm(scheduledStart, durationMins);

  function toggleDay(day: number) {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!clientId) {
      setError("Please select a client.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/v1/rota/quick-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          staffProfileId: staffProfileId || null,
          isDoubleUp,
          secondStaffProfileId: isDoubleUp ? secondStaffProfileId || null : null,
          startDate,
          scheduledStart,
          scheduledEnd,
          visitType,
          notes: notes.trim() || null,
          ...(enableRepeat && repeatDays.length > 0 ? { repeatDays, weeks } : {}),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to schedule visit.");

      const { createdCount, assignedCount, openShiftCount } = body.data;
      toast.success(
        `Scheduled ${createdCount} visit${createdCount === 1 ? "" : "s"}`,
        openShiftCount > 0
          ? `${assignedCount} assigned, ${openShiftCount} left in Open shifts.`
          : "All visits assigned cleanly."
      );
      setNotes("");
      setEnableRepeat(false);
      onCreated();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to schedule visit.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up pb-safe max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#DCF6E8] text-[#146C43]">
              <CalendarPlus size={18} />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">Quick schedule visit</h3>
              <p className="text-xs text-slate-500">Add a single call or repeating care pattern</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Person / Client *</label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName}
                    {c.postcode ? ` (${c.postcode})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Assign carer</label>
              <select
                value={staffProfileId}
                onChange={(e) => setStaffProfileId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
              >
                <option value="">Leave as Open shift</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Start date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Start time ({scheduledStart} – {scheduledEnd})
              </label>
              <input
                type="time"
                required
                value={scheduledStart}
                onChange={(e) => setScheduledStart(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
              />
            </div>
          </div>

          {/* One-Tap Duration Presets */}
          <div>
            <p className="text-xs font-semibold text-slate-700">Duration</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DURATION_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMins(mins)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    durationMins === mins
                      ? "bg-[#12372A] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          {/* Visit Type Pills */}
          <div>
            <p className="text-xs font-semibold text-slate-700">Visit type</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {VISIT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setVisitType(type)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    visitType === type
                      ? "bg-[#DCF0FE] font-semibold text-[#0C4A6E]"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Double-up (2-carer) call toggle */}
          <div className="rounded-2xl border border-violet-200/80 bg-[#ECE6FE]/45 p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#4C1D95]">
              <span className="flex items-center gap-2">
                <Users size={15} />
                Double-up call (2 carers required)
              </span>
              <input
                type="checkbox"
                checked={isDoubleUp}
                onChange={(e) => setIsDoubleUp(e.target.checked)}
                className="size-4 rounded accent-[#4C1D95]"
              />
            </label>
            {isDoubleUp && (
              <div className="mt-2.5 border-t border-violet-200/70 pt-2.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Second carer
                </label>
                <select
                  value={secondStaffProfileId}
                  onChange={(e) => setSecondStaffProfileId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-base sm:text-sm"
                >
                  <option value="">Leave 2nd slot as Open shift</option>
                  {staffList
                    .filter((s) => s.id !== staffProfileId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* One-Click Repeat Pattern (Birdie / RotaCloud style) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-slate-800">
              <span className="flex items-center gap-2">
                <Repeat size={15} className="text-[#1B8754]" />
                Repeat on multiple days (template pattern)
              </span>
              <input
                type="checkbox"
                checked={enableRepeat}
                onChange={(e) => setEnableRepeat(e.target.checked)}
                className="size-4 rounded accent-[#1B8754]"
              />
            </label>

            {enableRepeat && (
              <div className="mt-3 space-y-3 border-t border-slate-200/80 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map(({ day, label }) => {
                    const active = repeatDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? "bg-[#1B8754] text-white"
                            : "border border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-600">Roll forward for:</span>
                  {[1, 2, 3, 4].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWeeks(w)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        weeks === w
                          ? "bg-[#ECE6FE] text-[#4C1D95]"
                          : "border border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {w} wk{w > 1 ? "s" : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key instructions or handover note..."
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#1B8754] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#146C43] disabled:opacity-60"
            >
              {submitting ? "Scheduling..." : enableRepeat ? "Create pattern" : "Schedule visit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CopyRotaModalProps {
  open: boolean;
  onClose: () => void;
  onCopied: () => void;
  currentDateKey: string;
}

export function CopyRotaModal({ open, onClose, onCopied, currentDateKey }: CopyRotaModalProps) {
  const toast = useToast();
  const [mode, setMode] = useState<"week" | "day">("week");
  const [sourceDate, setSourceDate] = useState(currentDateKey);
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date(`${currentDateKey}T00:00:00`);
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  });
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [keepStaffAssignments, setKeepStaffAssignments] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSourceDate(currentDateKey);
    const next = new Date(`${currentDateKey}T00:00:00`);
    next.setDate(next.getDate() + (mode === "week" ? 7 : 1));
    setTargetDate(next.toISOString().split("T")[0]);
    setError("");
  }, [open, currentDateKey, mode]);

  if (!open) return null;

  async function handleCopy(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/v1/rota/copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          sourceDate,
          targetDate,
          repeatWeeks: mode === "week" ? repeatWeeks : 1,
          keepStaffAssignments,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to copy rota.");

      const { created, assigned, openShifts, skippedDuplicates } = body.data;
      toast.success(
        `Copied ${created} visit${created === 1 ? "" : "s"}`,
        `${assigned} assigned · ${openShifts} open shifts${skippedDuplicates > 0 ? ` · ${skippedDuplicates} duplicates skipped` : ""}`
      );
      onCopied();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to copy rota.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up pb-safe w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#DCF0FE] text-[#0C4A6E]">
              <Copy size={17} />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">Copy rota forward</h3>
              <p className="text-xs text-slate-500">Roll a proven day or week into upcoming dates</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <form onSubmit={handleCopy} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-full border border-slate-200 bg-slate-50 p-1">
            {(["week", "day"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-full py-1.5 text-xs font-semibold transition ${
                  mode === m ? "bg-[#12372A] text-white" : "text-slate-600"
                }`}
              >
                {m === "week" ? "Copy whole week" : "Copy single day"}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {mode === "week" ? "Source week (any day)" : "Source date"}
              </label>
              <input
                type="date"
                required
                value={sourceDate}
                onChange={(e) => setSourceDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {mode === "week" ? "Target week start" : "Target date"}
              </label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
              />
            </div>
          </div>

          {mode === "week" && (
            <div>
              <p className="text-xs font-semibold text-slate-700">Roll forward for</p>
              <div className="mt-1.5 flex gap-2">
                {[1, 2, 3, 4].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setRepeatWeeks(w)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      repeatWeeks === w
                        ? "bg-[#DCF0FE] text-[#0C4A6E]"
                        : "border border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {w} week{w > 1 ? "s" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={keepStaffAssignments}
              onChange={(e) => setKeepStaffAssignments(e.target.checked)}
              className="mt-0.5 size-4 rounded accent-[#1B8754]"
            />
            <span>
              <strong className="block text-slate-900">Keep carer assignments</strong>
              Carers on approved leave or double-booked will automatically move to Open shifts.
            </span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#1B8754] px-5 py-2 text-xs font-semibold text-white hover:bg-[#146C43] disabled:opacity-60"
            >
              {submitting ? "Copying..." : "Copy visits"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AutoAssignModalProps {
  open: boolean;
  onClose: () => void;
  onApplied: () => void;
  startDate: string;
  endDate: string;
}

type AutoAssignProposal = {
  visitId: string;
  scheduledDate: string;
  timeRange: string;
  clientName: string;
  staffProfileId: string;
  staffName: string;
  score: number;
  reasons: string[];
};

export function AutoAssignModal({
  open,
  onClose,
  onApplied,
  startDate,
  endDate,
}: AutoAssignModalProps) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{
    totalOpen: number;
    matchedCount: number;
    unmatchedCount: number;
    proposals: AutoAssignProposal[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError("");
    fetch("/api/v1/rota/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startDate, endDate, dryRun: true }),
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Unable to calculate matches.");
        setPreview(body.data);
      })
      .catch((reason) =>
        setError(reason instanceof Error ? reason.message : "Unable to calculate matches.")
      )
      .finally(() => setLoading(false));
  }, [open, startDate, endDate]);

  if (!open) return null;

  async function applyAll() {
    setApplying(true);
    setError("");
    try {
      const response = await fetch("/api/v1/rota/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate, endDate, dryRun: false }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to apply auto-assign.");
      toast.success(
        `Auto-assigned ${body.data.matchedCount} open shift${body.data.matchedCount === 1 ? "" : "s"}`,
        "Matched by continuity of care, availability, and postcode."
      );
      onApplied();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to apply auto-assign.");
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up pb-safe max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#ECE6FE] text-[#4C1D95]">
              <Sparkles size={18} />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">Smart auto-fill open shifts</h3>
              <p className="text-xs text-slate-500">
                Ranked by client continuity, availability, area &amp; contracted hours
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Analysing continuity, leave &amp; availability...
          </p>
        ) : preview ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[#DCF0FE] p-3">
                <p className="text-xl font-bold text-[#0C4A6E]">{preview.totalOpen}</p>
                <p className="text-[11px] font-semibold text-[#0C4A6E]/80">Open shifts</p>
              </div>
              <div className="rounded-2xl bg-[#DCF6E8] p-3">
                <p className="text-xl font-bold text-[#065F46]">{preview.matchedCount}</p>
                <p className="text-[11px] font-semibold text-[#065F46]/80">Ready to fill</p>
              </div>
              <div className="rounded-2xl bg-[#FDE7DC] p-3">
                <p className="text-xl font-bold text-[#9A3412]">{preview.unmatchedCount}</p>
                <p className="text-[11px] font-semibold text-[#9A3412]/80">Needs review</p>
              </div>
            </div>

            {preview.proposals.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 p-5 text-center text-sm text-slate-600">
                No conflict-free automatic matches found for this date range.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {preview.proposals.map((p) => (
                  <div
                    key={p.visitId}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">
                        {p.clientName} · <span className="font-mono text-[#1B8754]">{p.timeRange}</span>
                      </p>
                      <span className="rounded-full bg-[#DCF6E8] px-2 py-0.5 text-[11px] font-bold text-[#065F46]">
                        {p.score}% match
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#4C1D95]">
                      → {p.staffName}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {p.reasons.map((r) => (
                        <span
                          key={r}
                          className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={applying || preview.matchedCount === 0}
                onClick={applyAll}
                className="rounded-full bg-[#1B8754] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#146C43] disabled:opacity-50"
              >
                {applying
                  ? "Applying..."
                  : `Apply ${preview.matchedCount} assignment${preview.matchedCount === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

interface SuggestCarerModalProps {
  visit: {
    id: string;
    scheduledDate: string;
    scheduledStartStr: string;
    scheduledEndStr: string;
    client: { firstName: string; lastName: string; postcode: string | null };
  } | null;
  onClose: () => void;
  onAssigned: () => void;
}

type RankedCarerItem = {
  staffProfileId: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  score: number;
  available: boolean;
  reasons: string[];
  warning?: string;
  weeklyScheduledHours: number;
  contractedWeeklyHours: number;
};

export function SuggestCarerModal({ visit, onClose, onAssigned }: SuggestCarerModalProps) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<RankedCarerItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visit) return;
    setLoading(true);
    setError("");
    fetch(`/api/v1/rota/suggestions?visitId=${visit.id}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Unable to load carer suggestions.");
        setSuggestions(body.data.suggestions ?? []);
      })
      .catch((reason) =>
        setError(reason instanceof Error ? reason.message : "Unable to load carer suggestions.")
      )
      .finally(() => setLoading(false));
  }, [visit]);

  if (!visit) return null;

  async function assignCarer(staff: RankedCarerItem) {
    if (!visit) return;
    setAssigningId(staff.staffProfileId);
    try {
      const response = await fetch(`/api/v1/rota?visitId=${visit.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledDate: visit.scheduledDate.split("T")[0],
          scheduledStart: visit.scheduledStartStr,
          scheduledEnd: visit.scheduledEndStr,
          staffProfileId: staff.staffProfileId,
          overrideConflicts: false,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to assign carer.");
      toast.success(
        "Carer assigned",
        `${staff.firstName} ${staff.lastName} assigned to ${visit.client.firstName} ${visit.client.lastName}.`
      );
      onAssigned();
      onClose();
    } catch (reason) {
      toast.error(
        "Unable to assign carer",
        reason instanceof Error ? reason.message : undefined
      );
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up pb-safe max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF0B8] px-2.5 py-0.5 text-[11px] font-bold text-[#854D0E]">
              <UserCheck size={12} /> Open shift · Smart match
            </span>
            <h3 className="mt-1.5 text-base font-bold text-slate-900">
              {visit.client.firstName} {visit.client.lastName}
            </h3>
            <p className="text-xs text-slate-500">
              {visit.scheduledStartStr} – {visit.scheduledEndStr}
              {visit.client.postcode ? ` · ${visit.client.postcode}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href={`/visits/${visit.id}`}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Details <ArrowUpRight size={13} />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Finding best-matched carers...</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {suggestions.map((carer) => (
              <div
                key={carer.staffProfileId}
                className={`rounded-2xl border p-3.5 ${
                  carer.available
                    ? "border-slate-200 bg-white"
                    : "border-slate-100 bg-slate-50 opacity-65"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {carer.firstName} {carer.lastName}
                      </p>
                      {carer.available && (
                        <span className="rounded-full bg-[#DCF6E8] px-2 py-0.5 text-[10px] font-bold text-[#065F46]">
                          {carer.score}% match
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {carer.jobTitle} · {carer.weeklyScheduledHours}h / {carer.contractedWeeklyHours}h this week
                    </p>
                  </div>

                  {carer.available ? (
                    <button
                      type="button"
                      disabled={assigningId === carer.staffProfileId}
                      onClick={() => assignCarer(carer)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#1B8754] px-3.5 text-xs font-semibold text-white hover:bg-[#146C43] disabled:opacity-60"
                    >
                      <CheckCircle2 size={13} />
                      {assigningId === carer.staffProfileId ? "Assigning..." : "Assign"}
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-bold text-rose-700">
                      Unavailable
                    </span>
                  )}
                </div>

                {carer.reasons.length > 0 && carer.available && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {carer.reasons.map((r) => (
                      <span
                        key={r}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                )}

                {carer.warning && (
                  <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-amber-700">
                    <AlertTriangle size={12} /> {carer.warning}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export type QuickEditVisitTarget = {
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
    postcode: string | null;
  };
  staffProfile: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
};

interface VisitQuickEditDrawerProps {
  visit: QuickEditVisitTarget | null;
  staffList: RotaStaffOption[];
  canManage: boolean;
  onClose: () => void;
  onUpdated: () => void;
  onOpenSmartMatch: (visit: QuickEditVisitTarget) => void;
}

export function VisitQuickEditDrawer({
  visit,
  staffList,
  canManage,
  onClose,
  onUpdated,
  onOpenSmartMatch,
}: VisitQuickEditDrawerProps) {
  const toast = useToast();
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledStart, setScheduledStart] = useState("");
  const [scheduledEnd, setScheduledEnd] = useState("");
  const [staffProfileId, setStaffProfileId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflicts, setConflicts] = useState<Array<{ message: string; severity: string }>>([]);
  const [missReason, setMissReason] = useState("");
  const [showMissBox, setShowMissBox] = useState(false);

  useEffect(() => {
    if (!visit) return;
    setScheduledDate(visit.scheduledDate.split("T")[0]);
    setScheduledStart(visit.scheduledStartStr);
    setScheduledEnd(visit.scheduledEndStr);
    setStaffProfileId(visit.staffProfile?.id ?? "");
    setConflicts([]);
    setError("");
    setShowMissBox(false);
    setMissReason("");
  }, [visit]);

  if (!visit) return null;
  const activeVisit = visit;
  const isLocked = activeVisit.status === "COMPLETED" || activeVisit.status === "CANCELLED";

  async function saveChanges(overrideConflicts = false) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/rota?visitId=${activeVisit.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledDate,
          scheduledStart,
          scheduledEnd,
          staffProfileId: staffProfileId || null,
          overrideConflicts,
          overrideReason: overrideConflicts ? "Approved from rota quick-edit" : undefined,
        }),
      });
      const body = await response.json();
      if (response.status === 409) {
        setConflicts(body.conflicts ?? []);
        return;
      }
      if (!response.ok) throw new Error(body.error ?? "Unable to update visit.");
      toast.success("Visit updated", `${activeVisit.client.firstName} ${activeVisit.client.lastName}`);
      onUpdated();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update visit.");
    } finally {
      setBusy(false);
    }
  }

  async function markMissed() {
    if (!missReason.trim()) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/visits/${activeVisit.id}/miss`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: missReason.trim() }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to mark visit missed.");
      toast.info("Visit marked missed");
      onUpdated();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to mark visit missed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="animate-fade-in fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick edit visit"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-[#DCF0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#0C4A6E]">
              {activeVisit.status.replace("_", " ")}
            </span>
            <h3 className="mt-1.5 truncate text-lg font-bold text-slate-900">
              {activeVisit.client.firstName} {activeVisit.client.lastName}
            </h3>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
              <span>{activeVisit.visitType || "Care visit"}</span>
              {activeVisit.client.postcode && (
                <span className="inline-flex items-center gap-0.5">
                  · <MapPin size={11} /> {activeVisit.client.postcode}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          {canManage && !isLocked ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Assigned carer
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSmartMatch(activeVisit);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4C1D95] hover:underline"
                  >
                    <Sparkles size={12} /> Smart suggest
                  </button>
                </div>
                <select
                  value={staffProfileId}
                  onChange={(e) => setStaffProfileId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
                >
                  <option value="">Unassigned (Open shift)</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Start</label>
                  <input
                    type="time"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">End</label>
                  <input
                    type="time"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
                  />
                </div>
              </div>

              {conflicts.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-bold text-amber-900">Conflicts detected:</p>
                  {conflicts.map((c, idx) => (
                    <p key={idx} className="text-xs text-amber-800">
                      • {c.message}
                    </p>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveChanges(true)}
                    className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Override &amp; save
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => saveChanges(false)}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#146C43] disabled:opacity-60"
                >
                  <Save size={14} /> {busy ? "Saving..." : "Save changes"}
                </button>
                {activeVisit.staffProfile && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setStaffProfileId("");
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <UserMinus size={14} /> Unassign
                  </button>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                {!showMissBox ? (
                  <button
                    type="button"
                    onClick={() => setShowMissBox(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline"
                  >
                    <XCircle size={14} /> Mark visit as missed
                  </button>
                ) : (
                  <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                    <label className="block text-xs font-semibold text-rose-900">
                      Reason for missed visit
                    </label>
                    <input
                      type="text"
                      value={missReason}
                      onChange={(e) => setMissReason(e.target.value)}
                      placeholder="e.g. Client admitted to hospital / no access"
                      className="h-9 w-full rounded-xl border border-rose-200 bg-white px-3 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowMissBox(false)}
                        className="rounded-full px-3 py-1 text-xs font-medium text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy || !missReason.trim()}
                        onClick={markMissed}
                        className="rounded-full bg-rose-600 px-3.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Confirm missed
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5">
              <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Clock size={14} /> {activeVisit.scheduledStartStr} – {activeVisit.scheduledEndStr}
              </p>
              <p>
                Carer:{" "}
                <strong>
                  {activeVisit.staffProfile
                    ? `${activeVisit.staffProfile.firstName} ${activeVisit.staffProfile.lastName}`
                    : "Unassigned"}
                </strong>
              </p>
              {activeVisit.notes && <p className="pt-1">{activeVisit.notes}</p>}
            </div>
          )}
        </div>

        <div className="pb-safe border-t border-slate-200 px-5 py-3.5">
          <Link
            href={`/visits/${activeVisit.id}`}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Open full visit, tasks &amp; eMAR <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}

interface CoverRunModalProps {
  target: { staffId: string; staffName: string; visitCount: number; dateKey: string } | null;
  onClose: () => void;
  onCovered: (autoOpenAutoFill: boolean) => void;
}

export function CoverRunModal({ target, onClose, onCovered }: CoverRunModalProps) {
  const toast = useToast();
  const [reason, setReason] = useState("Carer called in sick");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!target) return null;
  const activeTarget = target;

  async function runCover(openAutoFillAfter: boolean) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/rota/cover-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffProfileId: activeTarget.staffId,
          date: activeTarget.dateKey,
          reason: reason.trim() || "Carer unavailable",
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to move visits to Open shifts.");
      toast.success(
        `Moved ${body.data.unassignedCount} visit${body.data.unassignedCount === 1 ? "" : "s"} to Open shifts`,
        openAutoFillAfter
          ? "Opening Smart Auto-Fill to cover the run..."
          : "Ready to reassign from Open shifts."
      );
      onClose();
      onCovered(openAutoFillAfter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cover run.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-sheet-up pb-safe w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#FDE7DC] text-[#9A3412]">
              <UserMinus size={18} />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">Cover {activeTarget.staffName}&apos;s run</h3>
              <p className="text-xs text-slate-500">
                {activeTarget.visitCount} scheduled visit{activeTarget.visitCount === 1 ? "" : "s"} on{" "}
                {activeTarget.dateKey}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-700">Reason (audit log)</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm"
          />
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => runCover(true)}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#146C43] disabled:opacity-60"
          >
            <Sparkles size={14} /> Unassign &amp; Auto-Fill with matched carers
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runCover(false)}
            className="inline-flex h-10 w-full items-center justify-center rounded-full border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
          >
            Move to Open shifts only
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
