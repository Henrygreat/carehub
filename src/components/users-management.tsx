"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2, UserCheck, UserX } from "lucide-react";

type MembershipItem = {
  id: string;
  userId: string;
  role: "ORG_ADMIN" | "MANAGER" | "COORDINATOR" | "CARE_WORKER";
  active: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    disabledAt: string | null;
  };
};

type InvitationItem = {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
};

const ROLE_OPTIONS = [
  { value: "ORG_ADMIN", label: "Organisation Admin" },
  { value: "MANAGER", label: "Manager" },
  { value: "COORDINATOR", label: "Coordinator" },
  { value: "CARE_WORKER", label: "Care Worker" },
] as const;

export function UsersManagement({ currentUserId }: { currentUserId: string }) {
  const [members, setMembers] = useState<MembershipItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, iRes] = await Promise.all([
        fetch("/api/v1/users"),
        fetch("/api/v1/invitations"),
      ]);
      if (uRes.ok) {
        const uData = await uRes.json();
        setMembers(uData.data ?? []);
      }
      if (iRes.ok) {
        const iData = await iRes.json();
        setInvitations(iData.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function updateMember(
    id: string,
    payload: { role?: MembershipItem["role"]; active?: boolean }
  ) {
    setBusyId(id);
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Unable to update user.");
      setFeedback("User access updated.");
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Unable to update user.");
    } finally {
      setBusyId(null);
    }
  }

  async function resendInvite(id: string) {
    setBusyId(id);
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/invitations/${id}`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed to resend invitation.");
      setFeedback("Invitation email resent.");
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to resend invitation.");
    } finally {
      setBusyId(null);
    }
  }

  async function revokeInvite(id: string) {
    setBusyId(id);
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/invitations/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed to revoke invitation.");
      setFeedback("Invitation revoked.");
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to revoke invitation.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingInvites = invitations.filter((inv) => !inv.acceptedAt);

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
        >
          {feedback}
        </div>
      )}

      {/* Active Users Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Organisation Users ({members.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage role permissions and account access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <th className="pb-2 font-medium">User</th>
                  <th className="pb-2 font-medium">Role</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => {
                  const isSelf = m.userId === currentUserId;
                  return (
                    <tr key={m.id}>
                      <td className="py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {m.user.name}
                          {isSelf && (
                            <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{m.user.email}</p>
                      </td>
                      <td className="py-3">
                        <select
                          aria-label={`Role for ${m.user.name}`}
                          disabled={isSelf || busyId === m.id}
                          value={m.role}
                          onChange={(e) =>
                            updateMember(m.id, {
                              role: e.target.value as MembershipItem["role"],
                            })
                          }
                          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            m.active
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {m.active ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {!isSelf && (
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() => updateMember(m.id, { active: !m.active })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {m.active ? (
                              <>
                                <UserX size={14} /> Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck size={14} /> Reactivate
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Pending / Expired Invitations */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
          Pending Invitations ({pendingInvites.length})
        </h2>
        {pendingInvites.length === 0 ? (
          <p className="text-sm text-slate-500">No pending invitations.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pendingInvites.map((inv) => {
              const expired = new Date(inv.expiresAt) < new Date();
              return (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {inv.email}
                    </p>
                    <p className="text-xs text-slate-500">
                      Role: {inv.role.replace("_", " ")} &middot;{" "}
                      {expired ? "Expired" : `Expires ${new Date(inv.expiresAt).toLocaleDateString("en-GB")}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => resendInvite(inv.id)}
                      className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                    >
                      Resend
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => revokeInvite(inv.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300"
                    >
                      <Trash2 size={13} /> Revoke
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
