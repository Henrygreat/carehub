"use client";

import Link from "next/link";
import { ChevronRight, Phone, Search, Upload, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { ClientImportModal } from "@/components/client-import-modal";
import { ResponsiveSelect } from "@/components/ui/dropdown-menu";

type Client = {
  id: string;
  clientReference: string;
  firstName: string;
  lastName: string;
  preferredName?: string | null;
  phone?: string | null;
  postcode?: string | null;
  status: string;
};

type ClientResponse = {
  data: Client[];
  pagination: { page: number; totalPages: number; total: number };
};

const statusLabel: Record<string, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  ARCHIVED: "Archived",
};

const statusColors: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-800",
  INACTIVE: "bg-amber-50 text-amber-800",
  ARCHIVED: "bg-slate-100 text-slate-600",
};

export function ClientDirectory({ canCreate }: { canCreate: boolean }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ClientResponse>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const query = new URLSearchParams({ page: String(page) });
    if (search.trim()) query.set("q", search.trim());
    if (status) query.set("status", status);

    fetch(`/api/v1/clients?${query}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Unable to load clients.");
        return body as ClientResponse;
      })
      .then((body) => {
        if (active) {
          setResult(body);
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
  }, [page, search, status, refreshTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex rounded-full bg-[#DCF0FE] px-3 py-0.5 text-xs font-semibold text-[#0C4A6E]">
            Care
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            People supported
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Service users receiving care from your organisation.
          </p>
        </div>
        {canCreate && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#237E78] hover:text-[#237E78]"
            >
              <Upload size={15} aria-hidden="true" /> Import CSV
            </button>
            <Link
              href="/clients/new"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#146C43]"
            >
              <UserPlus size={15} aria-hidden="true" /> Register client
            </Link>
          </div>
        )}
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search clients</span>
            <Search
              className="absolute left-3 top-3 size-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-9 pr-3 text-base focus:border-[#1B8754] focus:bg-white focus:outline-none sm:text-sm"
              placeholder="Search name, reference or postcode"
              value={search}
              onChange={(event) => {
                setLoading(true);
                setPage(1);
                setSearch(event.target.value);
              }}
            />
          </label>
          <ResponsiveSelect
            label="Filter by status"
            value={status}
            onChange={(nextStatus) => {
              setLoading(true);
              setPage(1);
              setStatus(nextStatus);
            }}
            options={[
              { value: "", label: "Active clients" },
              { value: "ACTIVE", label: "Active" },
              { value: "INACTIVE", label: "Inactive" },
              { value: "ARCHIVED", label: "Archived" },
            ]}
          />
        </div>

        {error ? (
          <div role="alert" className="p-8 text-center text-sm text-rose-700">
            {error}
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading clients…
          </div>
        ) : !result?.data.length ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
              <Search size={20} />
            </div>
            <h2 className="mt-4 font-semibold text-slate-900">No clients found</h2>
            <p className="mt-1 text-sm text-slate-500">
              {search || status
                ? "Try changing your search or filters."
                : "Register your first client to get started."}
            </p>
            {canCreate && !search && !status && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/clients/new"
                  className="inline-flex text-sm font-semibold text-teal-700 hover:underline"
                >
                  Register a client
                </Link>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B8754] hover:underline"
                >
                  <Upload size={14} /> Import from CSV
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (< md) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {result.data.map((client) => (
                <div key={client.id} className="flex items-center justify-between gap-3 p-4">
                  <Link href={`/clients/${client.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#DCF0FE] text-xs font-bold text-[#0C4A6E]">
                      {client.firstName.charAt(0)}
                      {client.lastName.charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {client.firstName} {client.lastName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {client.clientReference}
                        {client.postcode ? ` · ${client.postcode}` : ""}
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          statusColors[client.status] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {statusLabel[client.status] ?? client.status}
                      </span>
                    </div>
                  </Link>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {client.phone && (
                      <a
                        href={`tel:${client.phone}`}
                        aria-label={`Call ${client.firstName}`}
                        className="grid size-9 place-items-center rounded-full bg-[#DCF6E8] text-[#146C43]"
                      >
                        <Phone size={15} />
                      </a>
                    )}
                    <Link
                      href={`/clients/${client.id}`}
                      aria-label={`View ${client.firstName}`}
                      className="grid size-9 place-items-center rounded-full text-slate-400 hover:bg-slate-100"
                    >
                      <ChevronRight size={18} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Client</th>
                    <th className="px-5 py-3 font-semibold">Reference</th>
                    <th className="px-5 py-3 font-semibold">Phone</th>
                    <th className="px-5 py-3 font-semibold">Postcode</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.data.map((client) => (
                    <tr key={client.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#DCF0FE] text-xs font-bold text-[#0C4A6E]">
                            {client.firstName.charAt(0)}
                            {client.lastName.charAt(0)}
                          </span>
                          <div>
                            <Link
                              href={`/clients/${client.id}`}
                              className="font-semibold text-slate-900 hover:text-[#1B8754]"
                            >
                              {client.firstName} {client.lastName}
                            </Link>
                            {client.preferredName && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                Prefers: {client.preferredName}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {client.clientReference}
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {client.phone || "—"}
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {client.postcode || "—"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            statusColors[client.status] ?? "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {statusLabel[client.status] ?? client.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/clients/${client.id}`}
                          className="text-sm font-semibold text-teal-700 hover:text-teal-900"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm">
              <p className="text-slate-500">
                {result.pagination.total} client
                {result.pagination.total === 1 ? "" : "s"}
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current - 1);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="px-1 text-slate-500">
                  {page} / {Math.max(1, result.pagination.totalPages)}
                </span>
                <button
                  disabled={page >= result.pagination.totalPages}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current + 1);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {canCreate && (
        <ClientImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          onImported={() => {
            setLoading(true);
            setPage(1);
            setRefreshTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}
