"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  Copy,
  KeyRound,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";

type OrgRole = "ORG_ADMIN" | "MANAGER" | "COORDINATOR" | "CARE_WORKER";
type AccessLevel = "PLATFORM_ONLY" | "ORGANISATION" | "BOTH";

interface BranchOption {
  id: string;
  name: string;
  code: string;
  isHeadOffice: boolean;
}

interface OrganisationOption {
  id: string;
  name: string;
  slug: string;
  status: string;
  branches: BranchOption[];
}

interface PlatformUserItem {
  id: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  disabledAt: string | null;
  createdAt: string;
  memberships: {
    id: string;
    organisationId: string;
    role: string;
    active: boolean;
    organisation: { id: string; name: string; slug: string; status: string };
    staffProfiles: {
      id: string;
      employeeNumber: string;
      jobTitle: string;
      phone: string | null;
      employmentStatus: string;
      employmentType: string;
      contractedWeeklyHours: number;
      branchAssignments: {
        id: string;
        isPrimary: boolean;
        role: string | null;
        branch: { id: string; name: string; code: string };
      }[];
    }[];
  }[];
}

interface PlatformStaffManagerProps {
  currentUserId: string;
  initialUsers: PlatformUserItem[];
  organisations: OrganisationOption[];
  initialFilters: {
    q: string;
    level: string;
    role: string;
    organisationId: string;
  };
  defaultOpenCreate?: boolean;
}

const ROLE_OPTIONS: { value: OrgRole; label: string; description: string; pill: string }[] = [
  {
    value: "ORG_ADMIN",
    label: "Account Owner (Org Admin)",
    description: "Full company control, branches, settings, users & access.",
    pill: "bg-[#FDE9E2] text-[#C85A34]",
  },
  {
    value: "MANAGER",
    label: "Care Manager",
    description: "Clinical oversight, staff directory, clients, care plans, rota & exports.",
    pill: "bg-[#E2F7EC] text-[#286452]",
  },
  {
    value: "COORDINATOR",
    label: "Care Coordinator",
    description: "Rota scheduling, visits, shifts, live monitoring & cover runs.",
    pill: "bg-[#FEF3DD] text-amber-800",
  },
  {
    value: "CARE_WORKER",
    label: "Care Worker",
    description: "Assigned visits, eMAR rounds, care notes & mobile app.",
    pill: "bg-[#EEF0FA] text-[#5B61A6]",
  },
];

function roleLabel(role: string): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
}

function roleBadgeStyle(role: string): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.pill ?? "bg-slate-100 text-slate-700";
}

function generateClientPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let out = "Ec!";
  for (let i = 0; i < 11; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function PlatformStaffManager({
  currentUserId,
  initialUsers,
  organisations,
  initialFilters,
  defaultOpenCreate = false,
}: PlatformStaffManagerProps) {
  const router = useRouter();
  const [users, setUsers] = useState<PlatformUserItem[]>(initialUsers);
  const [search, setSearch] = useState(initialFilters.q);
  const [levelFilter, setLevelFilter] = useState(initialFilters.level || "all");
  const [roleFilter, setRoleFilter] = useState(initialFilters.role);
  const [orgFilter, setOrgFilter] = useState(initialFilters.organisationId);

  const [createOpen, setCreateOpen] = useState(defaultOpenCreate);
  const [assignModalUser, setAssignModalUser] = useState<PlatformUserItem | null>(null);

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    title: string;
    detail?: string;
    tempPassword?: string | null;
    email?: string;
  } | null>(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  // Create form state
  const [accessLevel, setAccessLevel] = useState<AccessLevel>("ORGANISATION");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organisationId, setOrganisationId] = useState(organisations[0]?.id ?? "");
  const [role, setRole] = useState<OrgRole>("MANAGER");
  const [branchId, setBranchId] = useState("");
  const [branchRole, setBranchRole] = useState("");
  const [createStaffProfile, setCreateStaffProfile] = useState(true);
  const [jobTitle, setJobTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [employmentType, setEmploymentType] = useState<
    "FULL_TIME" | "PART_TIME" | "ZERO_HOURS" | "CONTRACTOR" | "TEMPORARY"
  >("FULL_TIME");
  const [contractedWeeklyHours, setContractedWeeklyHours] = useState("37.5");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Assign existing user to another org state
  const [assignOrgId, setAssignOrgId] = useState(organisations[0]?.id ?? "");
  const [assignOrgRole, setAssignOrgRole] = useState<OrgRole>("MANAGER");
  const [assignBusy, setAssignBusy] = useState(false);

  const selectedOrg = useMemo(
    () => organisations.find((o) => o.id === organisationId) ?? null,
    [organisations, organisationId],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (q) {
        const matchesBasic =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.memberships.some(
            (m) =>
              m.organisation.name.toLowerCase().includes(q) ||
              m.staffProfiles.some((sp) => sp.jobTitle.toLowerCase().includes(q)),
          );
        if (!matchesBasic) return false;
      }
      if (levelFilter === "platform" && !u.isPlatformAdmin) return false;
      if (levelFilter === "organisation" && u.isPlatformAdmin) return false;
      if (roleFilter && !u.memberships.some((m) => m.role === roleFilter && m.active)) {
        return false;
      }
      if (orgFilter && !u.memberships.some((m) => m.organisationId === orgFilter)) {
        return false;
      }
      return true;
    });
  }, [users, search, levelFilter, roleFilter, orgFilter]);

  const stats = useMemo(() => {
    let platformAdmins = 0;
    let orgAdmins = 0;
    let managers = 0;
    let coordinatorsAndCarers = 0;
    for (const u of users) {
      if (u.disabledAt) continue;
      if (u.isPlatformAdmin) platformAdmins += 1;
      for (const m of u.memberships) {
        if (!m.active) continue;
        if (m.role === "ORG_ADMIN") orgAdmins += 1;
        else if (m.role === "MANAGER") managers += 1;
        else if (m.role === "COORDINATOR" || m.role === "CARE_WORKER") coordinatorsAndCarers += 1;
      }
    }
    return { total: users.length, platformAdmins, orgAdmins, managers, coordinatorsAndCarers };
  }, [users]);

  async function refreshUsers() {
    const res = await fetch("/api/v1/platform-admin/staff", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { data: PlatformUserItem[] };
      setUsers(json.data);
    }
    router.refresh();
  }

  function resetCreateForm() {
    setName("");
    setEmail("");
    setPassword("");
    setBranchId("");
    setBranchRole("");
    setJobTitle("");
    setPhone("");
    setEmployeeNumber("");
    setContractedWeeklyHours("37.5");
    setFormError(null);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setCopiedPwd(false);

    try {
      const res = await fetch("/api/v1/platform-admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password: password.trim() || undefined,
          accessLevel,
          organisationId: accessLevel === "PLATFORM_ONLY" ? undefined : organisationId,
          role: accessLevel === "PLATFORM_ONLY" ? undefined : role,
          branchId: accessLevel === "PLATFORM_ONLY" ? undefined : branchId || undefined,
          branchRole: accessLevel === "PLATFORM_ONLY" ? undefined : branchRole || undefined,
          createStaffProfile: accessLevel === "PLATFORM_ONLY" ? false : createStaffProfile,
          jobTitle: jobTitle.trim() || undefined,
          phone: phone.trim() || undefined,
          employeeNumber: employeeNumber.trim() || undefined,
          employmentType,
          contractedWeeklyHours: Number(contractedWeeklyHours) || 37.5,
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        details?: { fieldErrors?: Record<string, string[]> };
        reusedExistingUser?: boolean;
        temporaryPassword?: string | null;
        data?: { name: string; email: string };
      };

      if (!res.ok) {
        const firstFieldErr = payload.details?.fieldErrors
          ? Object.values(payload.details.fieldErrors).flat()[0]
          : null;
        setFormError(firstFieldErr || payload.error || "Could not provision staff member.");
        return;
      }

      await refreshUsers();
      setCreateOpen(false);
      setBanner({
        tone: "success",
        title: payload.reusedExistingUser
          ? `Updated access for ${payload.data?.name ?? name}`
          : `Added ${payload.data?.name ?? name}`,
        detail: payload.temporaryPassword
          ? "A secure temporary password was generated below. Share it safely with the user."
          : payload.reusedExistingUser
            ? "Existing account was linked to the new access level/role."
            : "Account created and ready to sign in with the password you set.",
        tempPassword: payload.temporaryPassword ?? null,
        email: payload.data?.email ?? email,
      });
      resetCreateForm();
    } catch {
      setFormError("Network error while adding staff member.");
    } finally {
      setSubmitting(false);
    }
  }

  async function patchUser(
    userId: string,
    body: Record<string, unknown>,
    successMsg: string,
  ) {
    setBusyUserId(userId);
    setBanner(null);
    try {
      const res = await fetch(`/api/v1/platform-admin/staff/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ tone: "error", title: json.error || "Update failed." });
        return;
      }
      await refreshUsers();
      setBanner({ tone: "success", title: successMsg });
    } catch {
      setBanner({ tone: "error", title: "Network error while updating user." });
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleAssignOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!assignModalUser || !assignOrgId) return;
    setAssignBusy(true);
    try {
      await patchUser(
        assignModalUser.id,
        { addOrganisationId: assignOrgId, addRole: assignOrgRole },
        `Assigned ${assignModalUser.name} as ${roleLabel(assignOrgRole)}.`,
      );
      setAssignModalUser(null);
    } finally {
      setAssignBusy(false);
    }
  }

  async function copyTempPassword(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPwd(true);
      setTimeout(() => setCopiedPwd(false), 2500);
    } catch {
      // Clipboard not available
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Staff &amp; Access Levels
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Add staff at Platform level or inside any organisation, assign roles, and link branches.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#3D6B68] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#315855]"
        >
          <UserPlus size={16} aria-hidden="true" />
          Add Staff &amp; Role
        </button>
      </section>

      {/* Template-matched 4 Summary KPI Pills */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl bg-[#7E84B8] p-4 text-white shadow-xs">
          <p className="text-[11px] font-medium text-white/80">Level 1 · Platform</p>
          <p className="mt-1.5 text-3xl font-bold">{stats.platformAdmins}</p>
          <p className="mt-1 text-xs font-medium text-white/95">Platform Admins</p>
        </div>
        <div className="rounded-3xl bg-[#F18D68] p-4 text-slate-950 shadow-xs">
          <p className="text-[11px] font-medium text-slate-900/70">Level 2 · Executive</p>
          <p className="mt-1.5 text-3xl font-bold">{stats.orgAdmins}</p>
          <p className="mt-1 text-xs font-semibold">Account Owners</p>
        </div>
        <div className="rounded-3xl bg-[#3D6B68] p-4 text-white shadow-xs">
          <p className="text-[11px] font-medium text-white/80">Level 3 · Management</p>
          <p className="mt-1.5 text-3xl font-bold">{stats.managers}</p>
          <p className="mt-1 text-xs font-medium text-white/95">Care Managers</p>
        </div>
        <div className="rounded-3xl bg-[#F8C572] p-4 text-slate-950 shadow-xs">
          <p className="text-[11px] font-medium text-slate-900/70">Level 4 · Operations</p>
          <p className="mt-1.5 text-3xl font-bold">{stats.coordinatorsAndCarers}</p>
          <p className="mt-1 text-xs font-semibold">Coordinators &amp; Carers</p>
        </div>
      </section>

      {/* Feedback Banner (with copyable temp password if auto-generated) */}
      {banner && (
        <div
          role="status"
          className={`rounded-2xl border p-4 shadow-2xs ${
            banner.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-rose-200 bg-rose-50 text-rose-950"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold">{banner.title}</p>
              {banner.detail && <p className="text-xs opacity-85">{banner.detail}</p>}
              {banner.tempPassword && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs text-slate-800 ring-1 ring-emerald-200">
                  <KeyRound size={14} className="text-[#3D6B68]" aria-hidden="true" />
                  <span className="font-medium">{banner.email}</span>
                  <span className="text-slate-400">·</span>
                  <code className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-900">
                    {banner.tempPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyTempPassword(banner.tempPassword!)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3D6B68] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#315855]"
                  >
                    {copiedPwd ? <Check size={12} /> : <Copy size={12} />}
                    {copiedPwd ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-slate-500 hover:bg-black/5"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <section className="rounded-3xl bg-white p-4 shadow-xs ring-1 ring-slate-200/70">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, company, or job title..."
              className="w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] py-2.5 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#7E84B8] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 md:col-span-3">
            {[
              { id: "all", label: "All Levels" },
              { id: "platform", label: "Platform Admins" },
              { id: "organisation", label: "Org Staff" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLevelFilter(tab.id)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  levelFilter === tab.id
                    ? "bg-[#3D6B68] text-white"
                    : "bg-[#F4F5FA] text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="md:col-span-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-[#7E84B8] focus:bg-white"
            >
              <option value="">All roles</option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
              aria-label="Filter by organisation"
              className="w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-[#7E84B8] focus:bg-white"
            >
              <option value="">All organisations</option>
              {organisations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Users & Roles Directory */}
      <section className="space-y-3">
        {filteredUsers.length === 0 ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-xs ring-1 ring-slate-200/70">
            <Users size={36} className="mx-auto text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-800">No matching staff found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your filters or click &ldquo;Add Staff &amp; Role&rdquo; to provision a
              new account.
            </p>
          </div>
        ) : (
          filteredUsers.map((user) => {
            const isSelf = user.id === currentUserId;
            const isBusy = busyUserId === user.id;
            const isDisabled = Boolean(user.disabledAt);

            return (
              <article
                key={user.id}
                className={`rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 transition ${
                  isDisabled ? "opacity-65" : ""
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  {/* Left: Identity & Access Badges */}
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#EEF0FA] text-xs font-bold text-[#5B61A6]">
                        {user.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join("")
                          .toUpperCase() || "US"}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-sm font-bold text-slate-900">{user.name}</h2>
                          {isSelf && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              You
                            </span>
                          )}
                          {user.isPlatformAdmin && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECEBFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5B61A6]">
                              <Shield size={11} aria-hidden="true" />
                              Platform Admin
                            </span>
                          )}
                          {isDisabled && (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              Disabled
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">{user.email}</p>
                      </div>
                    </div>

                    {/* Organisation Memberships & Inline Role Switchers */}
                    {user.memberships.length > 0 ? (
                      <div className="space-y-2 pl-0 sm:pl-12">
                        {user.memberships.map((m) => {
                          const profile = m.staffProfiles[0];
                          const primaryBranch = profile?.branchAssignments[0]?.branch;

                          return (
                            <div
                              key={m.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F4F5FA] px-3.5 py-2.5"
                            >
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <Building2
                                  size={14}
                                  className="shrink-0 text-[#3D6B68]"
                                  aria-hidden="true"
                                />
                                <span className="text-xs font-semibold text-slate-800">
                                  {m.organisation.name}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${roleBadgeStyle(m.role)}`}
                                >
                                  {roleLabel(m.role)}
                                </span>
                                {profile && (
                                  <span className="text-[11px] text-slate-500">
                                    · {profile.jobTitle} ({profile.employeeNumber})
                                  </span>
                                )}
                                {primaryBranch && (
                                  <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-600 ring-1 ring-slate-200/80">
                                    {primaryBranch.name}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <select
                                  aria-label={`Change role for ${user.name} at ${m.organisation.name}`}
                                  value={m.role}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    patchUser(
                                      user.id,
                                      { membershipId: m.id, role: e.target.value },
                                      `Updated ${user.name}'s role at ${m.organisation.name}.`,
                                    )
                                  }
                                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#7E84B8]"
                                >
                                  {ROLE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="pl-0 text-xs text-slate-400 sm:pl-12">
                        Platform-level account (not assigned to a specific organisation).
                      </p>
                    )}
                  </div>

                  {/* Right: Quick Governance Actions */}
                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    {organisations.length > 0 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setAssignModalUser(user);
                          setAssignOrgId(organisations[0]?.id ?? "");
                          setAssignOrgRole("MANAGER");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEF0FA] px-3 py-2 text-xs font-semibold text-[#5B61A6] transition hover:bg-[#e1e4f6] disabled:opacity-50"
                      >
                        <Plus size={13} aria-hidden="true" />
                        Assign Org
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy || (isSelf && user.isPlatformAdmin)}
                      onClick={() =>
                        patchUser(
                          user.id,
                          { isPlatformAdmin: !user.isPlatformAdmin },
                          !user.isPlatformAdmin
                            ? `Granted Platform Admin access to ${user.name}.`
                            : `Removed Platform Admin access from ${user.name}.`,
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
                        user.isPlatformAdmin
                          ? "bg-[#FEF3DD] text-amber-900 hover:bg-amber-200/70"
                          : "bg-[#E2F7EC] text-[#286452] hover:bg-emerald-200/70"
                      }`}
                    >
                      {user.isPlatformAdmin ? (
                        <>
                          <ShieldOff size={13} aria-hidden="true" />
                          Remove Platform
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={13} aria-hidden="true" />
                          Make Platform Admin
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || isSelf}
                      onClick={() =>
                        patchUser(
                          user.id,
                          { disabled: !isDisabled },
                          isDisabled
                            ? `Reactivated ${user.name}'s account.`
                            : `Disabled ${user.name}'s account.`,
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
                        isDisabled
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                      }`}
                    >
                      {isDisabled ? (
                        <>
                          <UserCheck size={13} aria-hidden="true" />
                          Reactivate
                        </>
                      ) : (
                        <>
                          <UserX size={13} aria-hidden="true" />
                          Disable
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Modal 1: Add Staff & Role on Any Level */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-platform-staff-title"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="add-platform-staff-title"
                  className="text-lg font-bold tracking-tight text-slate-900"
                >
                  Add Staff on Any Level &amp; Role
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Create a new account or upgrade an existing email with Platform Admin and/or
                  Organisation-level role access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-5">
              {/* Step 1: Select Access Level */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Access Level
                </label>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: "PLATFORM_ONLY",
                        title: "Platform Level",
                        desc: "Platform Admin only (approve companies & global oversight)",
                        tone: "border-[#7E84B8] bg-[#ECEBFF]/60 text-[#3F4485]",
                      },
                      {
                        id: "ORGANISATION",
                        title: "Organisation Level",
                        desc: "Owner, Manager, Coordinator, or Care Worker inside a company",
                        tone: "border-[#3D6B68] bg-[#E2F7EC]/70 text-[#224A47]",
                      },
                      {
                        id: "BOTH",
                        title: "Platform + Org",
                        desc: "Platform Admin who also holds a role in a company",
                        tone: "border-[#F18D68] bg-[#FEF3DD]/70 text-[#9B4323]",
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAccessLevel(opt.id)}
                      className={`rounded-2xl border-2 p-3 text-left transition ${
                        accessLevel === opt.id
                          ? opt.tone
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.title}</p>
                      <p className="mt-1 text-[11px] leading-snug opacity-80">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2: Account Details */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sarah Jenkins"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sarah@careprovider.co.uk"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68] focus:bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Initial Password{" "}
                      <span className="font-normal text-slate-400">
                        (optional — leave blank to auto-generate)
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setPassword(generateClientPassword())}
                      className="text-xs font-semibold text-[#3D6B68] hover:underline"
                    >
                      Generate strong password
                    </button>
                  </div>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 10 characters (ignored if email already exists)"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-[#3D6B68] focus:bg-white"
                  />
                </div>
              </div>

              {/* Step 3: Organisation, Role & Branch (when ORGANISATION or BOTH) */}
              {accessLevel !== "PLATFORM_ONLY" && (
                <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-[#F4F5FA]/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    2. Organisation &amp; Role Assignment
                  </p>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Target Organisation <span className="text-rose-500">*</span>
                      </label>
                      <select
                        required
                        value={organisationId}
                        onChange={(e) => {
                          setOrganisationId(e.target.value);
                          setBranchId("");
                        }}
                        className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68]"
                      >
                        {organisations.length === 0 && (
                          <option value="">No organisations available</option>
                        )}
                        {organisations.map((org) => (
                          <option key={org.id} value={org.id}>
                            {org.name} ({org.status})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Role Level <span className="text-rose-500">*</span>
                      </label>
                      <select
                        required
                        value={role}
                        onChange={(e) => setRole(e.target.value as OrgRole)}
                        className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68]"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <p className="rounded-xl bg-white px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200/70">
                    <span className="font-semibold text-slate-800">Role scope: </span>
                    {ROLE_OPTIONS.find((r) => r.value === role)?.description}
                  </p>

                  {/* Branch Assignment (if org has branches) */}
                  {selectedOrg && selectedOrg.branches.length > 0 && (
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Primary Branch (optional)
                        </label>
                        <select
                          value={branchId}
                          onChange={(e) => setBranchId(e.target.value)}
                          className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68]"
                        >
                          <option value="">All / No specific branch</option>
                          {selectedOrg.branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} {b.isHeadOffice ? "(Head Office)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Branch Title (optional)
                        </label>
                        <input
                          type="text"
                          value={branchRole}
                          onChange={(e) => setBranchRole(e.target.value)}
                          placeholder="e.g. Branch Manager"
                          className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Toggle Staff Profile Creation */}
                  <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={createStaffProfile}
                      onChange={(e) => setCreateStaffProfile(e.target.checked)}
                      className="size-4 rounded border-slate-300 accent-[#3D6B68]"
                    />
                    Also create linked Staff Directory &amp; Rota profile
                  </label>

                  {createStaffProfile && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Job Title
                        </label>
                        <input
                          type="text"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          placeholder="Defaults to role title"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#3D6B68]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Phone
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="07700 900000"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#3D6B68]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Employee No. (optional)
                        </label>
                        <input
                          type="text"
                          value={employeeNumber}
                          onChange={(e) => setEmployeeNumber(e.target.value)}
                          placeholder="Auto-generated"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#3D6B68]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Employment Type
                        </label>
                        <select
                          value={employmentType}
                          onChange={(e) =>
                            setEmploymentType(
                              e.target.value as
                                | "FULL_TIME"
                                | "PART_TIME"
                                | "ZERO_HOURS"
                                | "CONTRACTOR"
                                | "TEMPORARY",
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#3D6B68]"
                        >
                          <option value="FULL_TIME">Full-time</option>
                          <option value="PART_TIME">Part-time</option>
                          <option value="ZERO_HOURS">Zero-hours</option>
                          <option value="CONTRACTOR">Contractor</option>
                          <option value="TEMPORARY">Temporary</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Weekly Hours
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="80"
                          step="0.5"
                          value={contractedWeeklyHours}
                          onChange={(e) => setContractedWeeklyHours(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#3D6B68]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {formError && (
                <p className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-[#F18D68] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#e57c56] disabled:opacity-60"
                >
                  <UserPlus size={14} aria-hidden="true" />
                  {submitting ? "Provisioning..." : "Create & Assign Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Assign Existing User to Another Organisation */}
      {assignModalUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-org-modal-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="assign-org-modal-title" className="text-base font-bold text-slate-900">
                  Assign to Organisation
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Add {assignModalUser.name} ({assignModalUser.email}) to a company with a chosen
                  role.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalUser(null)}
                aria-label="Close modal"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAssignOrg} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Organisation</label>
                <select
                  value={assignOrgId}
                  onChange={(e) => setAssignOrgId(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68] focus:bg-white"
                >
                  {organisations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Role</label>
                <select
                  value={assignOrgRole}
                  onChange={(e) => setAssignOrgRole(e.target.value as OrgRole)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3D6B68] focus:bg-white"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalUser(null)}
                  className="rounded-2xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignBusy}
                  className="rounded-2xl bg-[#3D6B68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#315855] disabled:opacity-60"
                >
                  {assignBusy ? "Saving..." : "Save Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
