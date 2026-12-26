"use client";

import { useEffect, useState } from "react";

type OrganisationSettings = {
  name: string;
  brandName: string | null;
  brandColour: string;
  tradingName: string | null;
  companyRegistrationNo: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  registeredAddressLine1: string | null;
  registeredAddressLine2: string | null;
  registeredCity: string | null;
  registeredPostcode: string | null;
  cqcProviderId: string | null;
  cqcProviderName: string | null;
  cqcRegisteredManager: string | null;
  timezone: string;
};

export function OrganisationSettingsForm() {
  const [settings, setSettings] = useState<OrganisationSettings>();
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/v1/organisation")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to load organisation.");
        setSettings(result.data);
      })
      .catch((error: unknown) => {
        setIsError(true);
        setMessage(error instanceof Error ? error.message : "Unable to load organisation.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/v1/organisation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to save settings.");
      setSettings(result.data);
      setMessage("Organisation settings saved.");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Unable to save settings.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl space-y-4">
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
      </div>
    );
  }
  if (!settings) {
    return (
      <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">
        {message}
      </p>
    );
  }

  const setField = <K extends keyof OrganisationSettings>(
    key: K,
    value: OrganisationSettings[K]
  ) => setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <form onSubmit={save} className="max-w-3xl space-y-6">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Identity &amp; Branding
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Organisation legal name"
            required
            value={settings.name}
            onChange={(v) => setField("name", v)}
          />
          <Field
            label="Trading name (optional)"
            value={settings.tradingName ?? ""}
            onChange={(v) => setField("tradingName", v || null)}
          />
          <Field
            label="Display brand name (optional)"
            value={settings.brandName ?? ""}
            onChange={(v) => setField("brandName", v || null)}
          />
          <Field
            label="Company registration number"
            value={settings.companyRegistrationNo ?? ""}
            onChange={(v) => setField("companyRegistrationNo", v || null)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Brand accent colour
            <div className="mt-1.5 flex h-11 items-center gap-3 rounded-lg border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950">
              <input
                type="color"
                value={settings.brandColour}
                onChange={(event) => setField("brandColour", event.target.value)}
                aria-label="Brand accent colour"
                className="size-7 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-sm text-slate-600 dark:text-slate-300">
                {settings.brandColour}
              </span>
            </div>
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Operational timezone
            <select
              value={settings.timezone || "Europe/London"}
              onChange={(e) => setField("timezone", e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="Europe/London">Europe/London (UK)</option>
              <option value="Europe/Dublin">Europe/Dublin</option>
              <option value="UTC">UTC</option>
            </select>
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Contact &amp; Registered Address
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Contact email"
            type="email"
            value={settings.contactEmail ?? ""}
            onChange={(v) => setField("contactEmail", v || null)}
          />
          <Field
            label="Contact phone"
            value={settings.contactPhone ?? ""}
            onChange={(v) => setField("contactPhone", v || null)}
          />
          <Field
            label="Registered address line 1"
            value={settings.registeredAddressLine1 ?? ""}
            onChange={(v) => setField("registeredAddressLine1", v || null)}
          />
          <Field
            label="Registered address line 2"
            value={settings.registeredAddressLine2 ?? ""}
            onChange={(v) => setField("registeredAddressLine2", v || null)}
          />
          <Field
            label="City"
            value={settings.registeredCity ?? ""}
            onChange={(v) => setField("registeredCity", v || null)}
          />
          <Field
            label="Postcode"
            value={settings.registeredPostcode ?? ""}
            onChange={(v) => setField("registeredPostcode", v || null)}
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          CQC Regulatory Registration
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="CQC Provider ID"
            value={settings.cqcProviderId ?? ""}
            onChange={(v) => setField("cqcProviderId", v || null)}
          />
          <Field
            label="CQC Provider Name"
            value={settings.cqcProviderName ?? ""}
            onChange={(v) => setField("cqcProviderName", v || null)}
          />
          <Field
            label="Registered Manager"
            value={settings.cqcRegisteredManager ?? ""}
            onChange={(v) => setField("cqcRegisteredManager", v || null)}
          />
        </div>
      </section>

      {message && (
        <p
          role="status"
          className={`text-sm font-medium ${isError ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}
        >
          {message}
        </p>
      )}

      <button
        disabled={busy}
        className="h-11 rounded-lg bg-[#237E78] px-6 text-sm font-semibold text-white transition hover:bg-[#1b635e] disabled:opacity-60"
      >
        {busy ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  required = false,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
      {label}
      <input
        type={type}
        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#237E78] focus:outline-none focus:ring-2 focus:ring-[#237E78]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      />
    </label>
  );
}
