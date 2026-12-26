"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";

type StaffProfile = {
  id: string;
  firstName: string;
  lastName: string;
  employmentStatus: string;
};

type ShiftFormValues = {
  shiftReference: string;
  locationName: string;
  locationAddress: string;
  scheduledDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  isOvernight: boolean;
  notes: string;
  staffProfileIds: string[];
};

const SHIFT_PRESETS = [
  { label: "Early (07:00–15:00)", start: "07:00", end: "15:00", overnight: false },
  { label: "Day (08:00–20:00)", start: "08:00", end: "20:00", overnight: false },
  { label: "Late (14:00–22:00)", start: "14:00", end: "22:00", overnight: false },
  { label: "Night (20:00–08:00)", start: "20:00", end: "08:00", overnight: true },
];

const fieldClass =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base text-slate-900 focus:border-[#1B8754] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B8754]/15 sm:text-sm";
const labelClass = "block text-sm font-medium text-slate-700";

function formatApiError(result: {
  error?: string;
  details?: { formErrors?: string[]; fieldErrors?: Record<string, string[]> };
}): string {
  const fieldMessages = Object.entries(result.details?.fieldErrors ?? {})
    .flatMap(([field, msgs]) => (msgs?.length ? `${field}: ${msgs.join(", ")}` : []))
    .filter(Boolean);
  const formMessages = result.details?.formErrors ?? [];
  const all = [...formMessages, ...fieldMessages];
  if (all.length > 0) return `${result.error ?? "Validation failed."} (${all.join(" · ")})`;
  return result.error ?? "Unable to save shift.";
}

export function ShiftForm({
  id,
  initial,
}: {
  id?: string;
  initial?: Partial<ShiftFormValues>;
}) {
  const toast = useToast();
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [values, setValues] = useState<ShiftFormValues>({
    shiftReference: initial?.shiftReference ?? "",
    locationName: initial?.locationName ?? "",
    locationAddress: initial?.locationAddress ?? "",
    scheduledDate: initial?.scheduledDate ?? new Date().toISOString().split("T")[0],
    scheduledStart: initial?.scheduledStart ?? "08:00",
    scheduledEnd: initial?.scheduledEnd ?? "16:00",
    isOvernight: initial?.isOvernight ?? false,
    notes: initial?.notes ?? "",
    staffProfileIds: initial?.staffProfileIds ?? [],
  });
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch("/api/v1/staff");
        const body = await response.json();
        if (response.ok) {
          setStaff(body.data.filter((s: StaffProfile) => s.employmentStatus === "ACTIVE"));
        }
      } catch {
        // Silent fail
      } finally {
        setLoadingData(false);
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    if (message) {
      alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [message]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");

    if (!values.locationName.trim()) {
      setMessage("Please enter a location name.");
      return;
    }
    if (!values.scheduledDate) {
      setMessage("Please select a date.");
      return;
    }
    if (!values.scheduledStart || !values.scheduledEnd) {
      setMessage("Please enter start and end times.");
      return;
    }

    setBusy(true);
    try {
      const startDateTime = `${values.scheduledDate}T${values.scheduledStart}:00`;
      let endDateTime = `${values.scheduledDate}T${values.scheduledEnd}:00`;

      if (values.isOvernight && values.scheduledEnd < values.scheduledStart) {
        const nextDay = new Date(`${values.scheduledDate}T00:00:00`);
        nextDay.setDate(nextDay.getDate() + 1);
        endDateTime = `${nextDay.toISOString().split("T")[0]}T${values.scheduledEnd}:00`;
      }

      const payload = {
        shiftReference: values.shiftReference.trim() || undefined,
        locationName: values.locationName.trim(),
        locationAddress: values.locationAddress.trim() || null,
        scheduledDate: values.scheduledDate,
        scheduledStart: startDateTime,
        scheduledEnd: endDateTime,
        isOvernight: values.isOvernight,
        notes: values.notes.trim() || null,
        staffProfileIds: values.staffProfileIds.length > 0 ? values.staffProfileIds : undefined,
      };

      const response = await fetch(id ? `/api/v1/shifts/${id}` : "/api/v1/shifts", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(formatApiError(result));

      toast.success(
        id ? "Shift updated" : "Shift created",
        `${values.locationName.trim()} (${values.scheduledStart}–${values.scheduledEnd})`
      );
      router.push(`/shifts/${result.data.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save shift.");
    } finally {
      setBusy(false);
    }
  }

  function updateValue<K extends keyof ShiftFormValues>(field: K, value: ShiftFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  function applyPreset(preset: (typeof SHIFT_PRESETS)[number]) {
    setValues((prev) => ({
      ...prev,
      scheduledStart: preset.start,
      scheduledEnd: preset.end,
      isOvernight: preset.overnight,
    }));
  }

  function addStaff(staffId: string) {
    if (staffId && !values.staffProfileIds.includes(staffId)) {
      updateValue("staffProfileIds", [...values.staffProfileIds, staffId]);
    }
  }

  function removeStaff(staffId: string) {
    updateValue(
      "staffProfileIds",
      values.staffProfileIds.filter((existingId) => existingId !== staffId)
    );
  }

  if (loadingData) {
    return <p className="py-8 text-center text-sm text-slate-500">Loading...</p>;
  }

  const selectedStaff = staff.filter((s) => values.staffProfileIds.includes(s.id));
  const availableStaff = staff.filter((s) => !values.staffProfileIds.includes(s.id));

  return (
    <form onSubmit={submit} className="space-y-6">
      {message && (
        <p
          ref={alertRef}
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {message}
        </p>
      )}

      {/* Location Details */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Location details</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Shift reference
            <input
              type="text"
              className={fieldClass}
              placeholder="Auto-generated if empty"
              value={values.shiftReference}
              onChange={(e) => updateValue("shiftReference", e.target.value)}
            />
          </label>

          <label className={labelClass}>
            Location name <span className="text-rose-500">*</span>
            <input
              type="text"
              className={fieldClass}
              placeholder="e.g., Care Home A, Night Shift Station"
              value={values.locationName}
              onChange={(e) => updateValue("locationName", e.target.value)}
              required
            />
          </label>
        </div>

        <label className={labelClass}>
          Location address
          <input
            type="text"
            className={fieldClass}
            placeholder="Full address"
            value={values.locationAddress}
            onChange={(e) => updateValue("locationAddress", e.target.value)}
          />
        </label>
      </section>

      {/* Schedule */}
      <section className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">Schedule</h2>
          <div className="flex flex-wrap gap-1.5">
            {SHIFT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-[#DCF6E8] hover:text-[#146C43]"
              >
                <Clock size={11} aria-hidden="true" />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className={labelClass}>
            Date <span className="text-rose-500">*</span>
            <input
              type="date"
              className={fieldClass}
              value={values.scheduledDate}
              onChange={(e) => updateValue("scheduledDate", e.target.value)}
              required
            />
          </label>

          <label className={labelClass}>
            Start time <span className="text-rose-500">*</span>
            <input
              type="time"
              className={fieldClass}
              value={values.scheduledStart}
              onChange={(e) => updateValue("scheduledStart", e.target.value)}
              required
            />
          </label>

          <label className={labelClass}>
            End time <span className="text-rose-500">*</span>
            <input
              type="time"
              className={fieldClass}
              value={values.scheduledEnd}
              onChange={(e) => updateValue("scheduledEnd", e.target.value)}
              required
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={values.isOvernight}
            onChange={(e) => updateValue("isOvernight", e.target.checked)}
            className="size-4 rounded border-slate-300 accent-[#1B8754]"
          />
          Overnight shift (ends the next day)
        </label>
      </section>

      {/* Staff Assignments */}
      <section className="space-y-4 border-t border-slate-200 pt-6">
        <h2 className="text-sm font-bold text-slate-900">Staff assignments</h2>

        {selectedStaff.length > 0 && (
          <div className="space-y-2">
            {selectedStaff.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-[#DCF6E8]/50 px-4 py-2.5"
              >
                <span className="text-sm font-semibold text-slate-900">
                  {member.firstName} {member.lastName}
                </span>
                <button
                  type="button"
                  onClick={() => removeStaff(member.id)}
                  aria-label={`Remove ${member.firstName} ${member.lastName}`}
                  className="grid size-8 place-items-center rounded-full text-slate-500 transition hover:bg-rose-100 hover:text-rose-700"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {availableStaff.length > 0 && (
          <div className="flex gap-2">
            <select
              aria-label="Add staff member"
              className={fieldClass}
              defaultValue=""
              onChange={(e) => {
                addStaff(e.target.value);
                e.target.value = "";
              }}
            >
              <option value="">Add staff member...</option>
              {availableStaff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.firstName} {member.lastName}
                </option>
              ))}
            </select>
          </div>
        )}

        {staff.length === 0 && (
          <p className="text-sm text-slate-500">No active staff available to assign.</p>
        )}
      </section>

      {/* Notes */}
      <section className="space-y-4 border-t border-slate-200 pt-6">
        <h2 className="text-sm font-bold text-slate-900">Notes</h2>

        <label className={labelClass}>
          Shift notes
          <textarea
            className="mt-1.5 min-h-[100px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 focus:border-[#1B8754] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B8754]/15 sm:text-sm"
            placeholder="Any special instructions or notes for this shift..."
            value={values.notes}
            onChange={(e) => updateValue("notes", e.target.value)}
          />
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 items-center justify-center rounded-full bg-[#1B8754] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#146C43] disabled:opacity-60"
        >
          {busy ? "Saving..." : id ? "Update shift" : "Create shift"}
        </button>
        <a
          href={id ? `/shifts/${id}` : "/shifts"}
          className="inline-flex h-11 items-center rounded-full border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </a>
      </div>
    </form>
  );
}
