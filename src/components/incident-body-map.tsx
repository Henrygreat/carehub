"use client";

import { useState } from "react";
import { Save, ShieldAlert, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";

export type BodyMapMarker = {
  id: string;
  view: "front" | "back";
  x: number;
  y: number;
  injuryType:
    | "BRUISE"
    | "SKIN_TEAR"
    | "PRESSURE_SORE"
    | "BURN"
    | "LACERATION"
    | "SWELLING"
    | "OTHER";
  notes?: string;
};

const injuryMeta: Record<BodyMapMarker["injuryType"], { label: string; color: string }> = {
  BRUISE: { label: "Bruise", color: "#7c3aed" },
  SKIN_TEAR: { label: "Skin tear", color: "#dc2626" },
  PRESSURE_SORE: { label: "Pressure sore", color: "#ea580c" },
  BURN: { label: "Burn", color: "#d97706" },
  LACERATION: { label: "Laceration", color: "#b91c1c" },
  SWELLING: { label: "Swelling", color: "#2563eb" },
  OTHER: { label: "Other", color: "#475569" },
};

interface IncidentBodyMapProps {
  incidentId: string;
  canEdit: boolean;
  initialMarkers: BodyMapMarker[];
  initialSafeguarding: boolean;
  initialCqc: boolean;
  initialRiddor: boolean;
  initialFamilyNotifiedAt: string | null;
  onSaved?: () => void;
}

export function IncidentBodyMap({
  incidentId,
  canEdit,
  initialMarkers,
  initialSafeguarding,
  initialCqc,
  initialRiddor,
  initialFamilyNotifiedAt,
  onSaved,
}: IncidentBodyMapProps) {
  const toast = useToast();
  const [markers, setMarkers] = useState<BodyMapMarker[]>(initialMarkers);
  const [selectedType, setSelectedType] = useState<BodyMapMarker["injuryType"]>("BRUISE");
  const [safeguardingReferred, setSafeguardingReferred] = useState(initialSafeguarding);
  const [cqcNotifiable, setCqcNotifiable] = useState(initialCqc);
  const [riddorReportable, setRiddorReportable] = useState(initialRiddor);
  const [familyNotified, setFamilyNotified] = useState(Boolean(initialFamilyNotifiedAt));
  const [saving, setSaving] = useState(false);

  function handleSvgClick(view: "front" | "back", event: React.MouseEvent<SVGSVGElement>) {
    if (!canEdit) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round(((event.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((event.clientY - rect.top) / rect.height) * 100);

    const newMarker: BodyMapMarker = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      view,
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
      injuryType: selectedType,
      notes: "",
    };
    setMarkers((prev) => [...prev, newMarker]);
  }

  function updateMarkerNote(id: string, notes: string) {
    setMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, notes } : m)));
  }

  function removeMarker(id: string) {
    setMarkers((prev) => prev.filter((m) => m.id !== id));
  }

  async function saveChanges() {
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/incidents/${incidentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyMapMarkers: markers,
          safeguardingReferred,
          cqcNotifiable,
          riddorReportable,
          familyNotifiedAt: familyNotified
            ? initialFamilyNotifiedAt ?? new Date().toISOString()
            : null,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to save body map.");
      toast.success("Clinical body map & compliance flags saved");
      onSaved?.();
    } catch (reason) {
      toast.error(
        "Unable to save body map",
        reason instanceof Error ? reason.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <ShieldAlert size={18} className="text-teal-700" />
            Body map &amp; CQC / RIDDOR compliance
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {canEdit
              ? "Select an injury category and click on the front or back diagram to record marks."
              : "Recorded injury locations and statutory notification flags."}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#237E78] px-4 text-xs font-semibold text-white hover:bg-[#1a5f5a] disabled:opacity-60 print:hidden"
          >
            <Save size={14} /> {saving ? "Saving..." : "Save clinical flags"}
          </button>
        )}
      </div>

      {/* Statutory notification toggles */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={safeguardingReferred}
            onChange={(e) => setSafeguardingReferred(e.target.checked)}
            className="size-4 rounded border-slate-300"
          />
          Safeguarding referred
        </label>
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={cqcNotifiable}
            onChange={(e) => setCqcNotifiable(e.target.checked)}
            className="size-4 rounded border-slate-300"
          />
          CQC notifiable
        </label>
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={riddorReportable}
            onChange={(e) => setRiddorReportable(e.target.checked)}
            className="size-4 rounded border-slate-300"
          />
          RIDDOR reportable
        </label>
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={familyNotified}
            onChange={(e) => setFamilyNotified(e.target.checked)}
            className="size-4 rounded border-slate-300"
          />
          Family / NOK notified
        </label>
      </div>

      {/* Marker Type Selector */}
      {canEdit && (
        <div className="mt-5 flex flex-wrap gap-2 print:hidden">
          {(Object.keys(injuryMeta) as Array<BodyMapMarker["injuryType"]>).map((type) => {
            const active = selectedType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedType(type)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span
                  className="inline-block size-2.5 rounded-full"
                  style={{ backgroundColor: injuryMeta[type].color }}
                />
                {injuryMeta[type].label}
              </button>
            );
          })}
        </div>
      )}

      {/* Front & Back Silhouettes */}
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        {(["front", "back"] as const).map((view) => {
          const viewMarkers = markers.filter((m) => m.view === view);
          return (
            <div key={view} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                {view === "front" ? "Anterior (Front)" : "Posterior (Back)"}
              </p>
              <svg
                viewBox="0 0 100 180"
                onClick={(e) => handleSvgClick(view, e)}
                className={`mx-auto mt-2 h-64 w-36 select-none ${canEdit ? "cursor-crosshair" : ""}`}
                role="img"
                aria-label={`${view} body map diagram`}
              >
                {/* Head */}
                <circle cx="50" cy="18" r="11" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.5" />
                {/* Neck */}
                <rect x="45" y="29" width="10" height="6" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
                {/* Torso */}
                <path
                  d="M32 36 L68 36 L64 92 L36 92 Z"
                  fill="#e2e8f0"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />
                {/* Left Arm */}
                <path
                  d="M32 38 L18 86 L25 89 L35 50"
                  fill="#e2e8f0"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />
                {/* Right Arm */}
                <path
                  d="M68 38 L82 86 L75 89 L65 50"
                  fill="#e2e8f0"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />
                {/* Left Leg */}
                <path
                  d="M36 92 L32 166 L44 166 L48 104"
                  fill="#e2e8f0"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />
                {/* Right Leg */}
                <path
                  d="M64 92 L68 166 L56 166 L52 104"
                  fill="#e2e8f0"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />

                {/* Recorded Markers */}
                {viewMarkers.map((marker, idx) => (
                  <g key={marker.id}>
                    <circle
                      cx={marker.x}
                      cy={(marker.y / 100) * 180}
                      r="5.5"
                      fill={injuryMeta[marker.injuryType].color}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={marker.x}
                      y={(marker.y / 100) * 180 + 2.2}
                      textAnchor="middle"
                      fontSize="6"
                      fontWeight="bold"
                      fill="#ffffff"
                    >
                      {idx + 1}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          );
        })}
      </div>

      {/* Marker Notes List */}
      {markers.length > 0 && (
        <div className="mt-5 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Recorded marks ({markers.length})
          </h3>
          {markers.map((marker, idx) => (
            <div
              key={marker.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              <span
                className="inline-flex size-5 items-center justify-center rounded-full font-bold text-white"
                style={{ backgroundColor: injuryMeta[marker.injuryType].color }}
              >
                {idx + 1}
              </span>
              <span className="font-semibold text-slate-800">
                {injuryMeta[marker.injuryType].label} ({marker.view})
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={marker.notes ?? ""}
                onChange={(e) => updateMarkerNote(marker.id, e.target.value)}
                placeholder="Size, appearance, dressing applied..."
                className="min-w-[180px] flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => removeMarker(marker.id)}
                  aria-label="Remove marker"
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 print:hidden"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
