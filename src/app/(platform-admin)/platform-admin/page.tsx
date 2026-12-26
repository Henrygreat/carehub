import Link from "next/link";
import {
  Building2,
  ChevronRight,
  ClipboardList,
  GitBranch,
  Lightbulb,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { resolvePlatformAdminContext } from "@/lib/platform-admin";

export const dynamic = "force-dynamic";

type AuditLogEntry = {
  id: string;
  action: string;
  createdAt: Date;
  actor: { name: string | null } | null;
};

function formatAuditLabel(action: string): string {
  return action
    .replace(/^platform\./, "")
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function PlatformAdminDashboardPage() {
  await resolvePlatformAdminContext();

  const now = new Date();
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [
    activeOrganisations,
    suspendedOrganisations,
    totalOrganisations,
    pendingInvitations,
    pendingApplications,
    onboardingInProgress,
    totalUsers,
    platformAdminCount,
    activeBranches,
    roleGroups,
    recentAuditLogs,
    recentUsersByMonth,
    recentOrgsByMonth,
  ] = await Promise.all([
    db.organisation.count({ where: { status: "ACTIVE" } }),
    db.organisation.count({ where: { status: "SUSPENDED" } }),
    db.organisation.count(),
    db.organisationInvitation.count({
      where: { acceptedAt: null, expiresAt: { gt: now } },
    }),
    db.organisationApplication.count({
      where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    }),
    db.organisationOnboarding.count({
      where: { status: { in: ["INVITED", "IN_PROGRESS"] } },
    }),
    db.user.count({ where: { disabledAt: null } }),
    db.user.count({ where: { disabledAt: null, isPlatformAdmin: true } }),
    db.branch.count({ where: { status: "ACTIVE" } }),
    db.membership.groupBy({
      by: ["role"],
      where: { active: true },
      _count: true,
    }),
    db.platformAuditLog.findMany({
      select: {
        id: true,
        action: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    db.user.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: { createdAt: true },
    }),
    db.organisation.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: { createdAt: true },
    }),
  ]);

  const roleCountMap = new Map<string, number>();
  for (const row of roleGroups) {
    roleCountMap.set(row.role, row._count);
  }
  const orgAdminCount = roleCountMap.get("ORG_ADMIN") ?? 0;
  const managerCount = roleCountMap.get("MANAGER") ?? 0;
  const coordinatorCount = roleCountMap.get("COORDINATOR") ?? 0;
  const careWorkerCount = roleCountMap.get("CARE_WORKER") ?? 0;
  const totalRoleAssignments =
    platformAdminCount + orgAdminCount + managerCount + coordinatorCount + careWorkerCount;

  // Build 6-month series for the stacked bar chart & coral trend line chart
  const monthSlots = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - idx), 1));
    return {
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-GB", { month: "short" }),
      users: 0,
      orgs: 0,
    };
  });

  for (const u of recentUsersByMonth) {
    const k = `${u.createdAt.getUTCFullYear()}-${String(u.createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
    const slot = monthSlots.find((s) => s.key === k);
    if (slot) slot.users += 1;
  }
  for (const o of recentOrgsByMonth) {
    const k = `${o.createdAt.getUTCFullYear()}-${String(o.createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
    const slot = monthSlots.find((s) => s.key === k);
    if (slot) slot.orgs += 1;
  }

  const maxBarVal = Math.max(4, ...monthSlots.map((s) => s.users + s.orgs * 2));
  const activeOrgPct =
    totalOrganisations > 0 ? Math.round((activeOrganisations / totalOrganisations) * 100) : 100;

  // Compute SVG polyline points for the coral trend chart (viewBox 0 0 320 110)
  const maxTrend = Math.max(4, ...monthSlots.map((s) => s.users + s.orgs));
  const trendPoints = monthSlots.map((slot, idx) => {
    const x = 22 + idx * 55;
    const val = slot.users + slot.orgs;
    const y = 92 - Math.round((val / maxTrend) * 68);
    return { x, y, val, label: slot.label };
  });
  const polylineString = trendPoints.map((p) => `${p.x},${p.y}`).join(" ");

  // Donut progress metrics
  const donutRadius = 38;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset = donutCircumference * (1 - Math.min(1, activeOrgPct / 100));

  const roleRingRadius = 46;
  const roleRingCircumference = 2 * Math.PI * roleRingRadius;
  const careShare =
    totalRoleAssignments > 0
      ? Math.min(0.95, Math.max(0.18, (careWorkerCount + coordinatorCount) / totalRoleAssignments))
      : 0.65;
  const roleRingOffset = roleRingCircumference * (1 - careShare);

  const dotColors = ["bg-[#3D6B68]", "bg-[#F18D68]", "bg-[#F8C572]", "bg-[#7E84B8]"];

  const roleStatusRows = [
    {
      count: platformAdminCount,
      label: "Platform Admins",
      badgeBg: "bg-[#ECEBFF] text-[#5B61A6]",
      rowBg: "bg-[#F6F6FD]",
      href: "/platform-admin/staff?level=platform",
    },
    {
      count: orgAdminCount,
      label: "Account Owners",
      badgeBg: "bg-[#FDE9E2] text-[#C85A34]",
      rowBg: "bg-[#FEF5F2]",
      href: "/platform-admin/staff?role=ORG_ADMIN",
    },
    {
      count: managerCount,
      label: "Care Managers",
      badgeBg: "bg-[#E2F7EC] text-[#286452]",
      rowBg: "bg-[#F3FBF7]",
      href: "/platform-admin/staff?role=MANAGER",
    },
    {
      count: coordinatorCount + careWorkerCount,
      label: "Coordinators & Carers",
      badgeBg: "bg-[#FEF3DD] text-amber-800",
      rowBg: "bg-[#FFFBF2]",
      href: "/platform-admin/staff?role=CARE_WORKER",
    },
  ];

  return (
    <div className="flex flex-col gap-6 xl:flex-row">
      {/* Main Center Overview Column */}
      <div className="min-w-0 flex-1 space-y-5">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Overview</h1>
            <p className="text-xs text-slate-500">
              Approve care companies, manage organisations, and provision multi-level staff roles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/platform-admin/staff?new=1"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-200/80 transition hover:bg-slate-50"
            >
              <UserPlus size={14} className="text-[#3D6B68]" aria-hidden="true" />
              Add Staff &amp; Role
            </Link>
            <Link
              href="/platform-admin/applications"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-200/80 transition hover:bg-slate-50"
            >
              <ClipboardList size={14} className="text-[#F18D68]" aria-hidden="true" />
              Review Apps
            </Link>
          </div>
        </div>

        {/* 4 Signature Vivid-Pastel KPI Cards (matching template) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Deep Teal */}
          <Link
            href="/platform-admin/organisations?status=ACTIVE"
            className="group relative overflow-hidden rounded-3xl bg-[#3D6B68] p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="size-3.5 rounded-full bg-white" />
              <span className="size-5 rounded-full border border-white/35" />
            </div>
            <p className="mt-3 text-[11px] font-medium text-white/75">Operational companies</p>
            <p className="mt-2 text-3xl font-bold tracking-tight">{activeOrganisations}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-medium text-white/90">Active Organisations</span>
              <span className="size-5 rounded-full border border-white/30" />
            </div>
          </Link>

          {/* Card 2: Warm Coral */}
          <Link
            href="/platform-admin/applications?status=SUBMITTED"
            className="group relative overflow-hidden rounded-3xl bg-[#F18D68] p-5 text-slate-950 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="size-3.5 rounded-full bg-white" />
              <span className="size-5 rounded-full border border-white/45" />
            </div>
            <p className="mt-3 text-[11px] font-medium text-slate-900/70">Awaiting approval</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              {pendingApplications}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-950/90">Pending Applications</span>
              <span className="size-5 rounded-full border border-white/40" />
            </div>
          </Link>

          {/* Card 3: Warm Amber */}
          <Link
            href="/platform-admin/staff"
            className="group relative overflow-hidden rounded-3xl bg-[#F8C572] p-5 text-slate-950 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="size-3.5 rounded-full bg-white" />
              <span className="size-5 rounded-full border border-white/50" />
            </div>
            <p className="mt-3 text-[11px] font-medium text-slate-900/70">Across all companies</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{totalUsers}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-950/90">Total Staff &amp; Users</span>
              <span className="size-5 rounded-full border border-white/45" />
            </div>
          </Link>

          {/* Card 4: Periwinkle Lavender */}
          <Link
            href="/platform-admin/staff?level=platform"
            className="group relative overflow-hidden rounded-3xl bg-[#7E84B8] p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="size-3.5 rounded-full bg-white" />
              <span className="size-5 rounded-full border border-white/35" />
            </div>
            <p className="mt-3 text-[11px] font-medium text-white/80">Super-user governance</p>
            <p className="mt-2 text-3xl font-bold tracking-tight">{platformAdminCount}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-medium text-white/95">Platform Admins</span>
              <span className="size-5 rounded-full border border-white/30" />
            </div>
          </Link>
        </section>

        {/* Middle 2-Card Row: Overall Insights + Growth Report */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Overall Insights Card */}
          <div className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">Overall Insights</p>
                <p className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
                  {totalRoleAssignments}
                </p>
                <p className="mt-1 text-xs text-slate-500">Active role assignments</p>
              </div>
              {/* Soft Ring Indicator (matching template) */}
              <div className="relative grid size-24 shrink-0 place-items-center">
                <svg className="size-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r={donutRadius}
                    fill="none"
                    stroke="#EEF0FA"
                    strokeWidth="10"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={donutRadius}
                    fill="none"
                    stroke="#7E84B8"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={donutCircumference}
                    strokeDashoffset={donutOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-slate-900">{activeOrgPct}%</span>
                  <span className="text-[9.5px] font-medium text-slate-400">Active</span>
                </div>
              </div>
            </div>

            {/* Stacked Vertical Bar Chart (matching template colours) */}
            <div className="mt-6 grid grid-cols-6 items-end gap-3 pt-2">
              {monthSlots.map((slot, i) => {
                const total = slot.users + slot.orgs * 2;
                const heightPct = Math.max(18, Math.round((total / maxBarVal) * 100));
                const bottomPct = slot.orgs > 0 ? Math.max(22, Math.round(((slot.orgs * 2) / Math.max(1, total)) * 100)) : 28;
                const bottomTone =
                  i % 3 === 0
                    ? "bg-[#7E84B8]"
                    : i % 3 === 1
                      ? "bg-[#F8C572]"
                      : "bg-[#3D6B68]";
                const topTone =
                  i % 3 === 0
                    ? "bg-[#D9DCF3]"
                    : i % 3 === 1
                      ? "bg-[#FEE8C3]"
                      : "bg-[#CFE4E2]";

                return (
                  <div key={slot.key} className="flex flex-col items-center gap-2">
                    <div className="flex h-24 w-full max-w-[34px] items-end overflow-hidden rounded-xl bg-[#F4F5FA]">
                      <div
                        className="flex w-full flex-col justify-end overflow-hidden rounded-xl"
                        style={{ height: `${heightPct}%` }}
                        title={`${slot.label}: ${slot.users} users, ${slot.orgs} orgs`}
                      >
                        <div className={`w-full flex-1 ${topTone}`} />
                        <div className={`w-full ${bottomTone}`} style={{ height: `${bottomPct}%` }} />
                      </div>
                    </div>
                    <span className="text-[10.5px] font-medium text-slate-500">{slot.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Workforce & Organisations Report Card */}
          <div className="rounded-3xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Platform Growth Report</p>
              <Link
                href="/platform-admin/organisations"
                className="text-xs font-semibold text-[#7E84B8] hover:text-[#5B61A6]"
              >
                All companies
              </Link>
            </div>

            {/* Two Soft Lavender Pill Tiles (matching template) */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/platform-admin/organisations"
                className="rounded-2xl bg-[#EEF0FA] px-4 py-3 text-center transition hover:bg-[#e5e8f7]"
              >
                <p className="text-sm font-bold text-slate-900">Organisations</p>
                <p className="mt-0.5 text-xs font-medium text-slate-600">
                  {totalOrganisations} total · {activeOrganisations} active
                </p>
              </Link>
              <Link
                href="/platform-admin/staff"
                className="rounded-2xl bg-[#EEF0FA] px-4 py-3 text-center transition hover:bg-[#e5e8f7]"
              >
                <p className="text-sm font-bold text-slate-900">Staff &amp; Roles</p>
                <p className="mt-0.5 text-xs font-medium text-slate-600">
                  {totalUsers} users · {platformAdminCount} admins
                </p>
              </Link>
            </div>

            {/* Coral Trend Line Chart with Open Circle Nodes (matching template) */}
            <div className="mt-4">
              <svg viewBox="0 0 320 112" className="h-32 w-full" role="img" aria-label="6-month growth trend">
                {[24, 48, 72, 92].map((y) => (
                  <line
                    key={y}
                    x1="12"
                    y1={y}
                    x2="308"
                    y2={y}
                    stroke="#EEF0FA"
                    strokeWidth="1"
                  />
                ))}
                <polyline
                  fill="none"
                  stroke="#F18D68"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polylineString}
                />
                {trendPoints.map((pt) => (
                  <g key={pt.label}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="4"
                      fill="#FFFFFF"
                      stroke="#F18D68"
                      strokeWidth="2.2"
                    />
                    <text
                      x={pt.x}
                      y="108"
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="#94A3B8"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </section>

        {/* Bottom 3-Card Row (matching template) */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Pending Invitations */}
          <Link
            href="/platform-admin/invitations"
            className="flex flex-col justify-between rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <div>
              <p className="text-xs font-semibold text-slate-600">Pending Invitations</p>
              <p className="mt-3 text-4xl font-bold tracking-tight text-slate-900">
                {pendingInvitations}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Awaiting acceptance</span>
              <span className="font-semibold text-[#3D6B68]">Manage</span>
            </div>
          </Link>

          {/* Card 2: Onboarding Active */}
          <Link
            href="/platform-admin/organisations?status=PENDING"
            className="flex flex-col justify-between rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <div>
              <p className="text-xs font-semibold text-slate-600">Onboarding</p>
              <p className="mt-3 text-4xl font-bold tracking-tight text-slate-900">
                {onboardingInProgress}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Setting up workspace</span>
              <span className="font-semibold text-[#F18D68]">Inspect</span>
            </div>
          </Link>

          {/* Card 3: Recent Platform Activity (coloured dot list) */}
          <div className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Recent Activity</p>
              <Link
                href="/platform-admin/audit-logs"
                className="text-[11px] font-semibold text-[#7E84B8] hover:text-[#5B61A6]"
              >
                All logs
              </Link>
            </div>
            {recentAuditLogs.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">No recent platform events yet.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {recentAuditLogs.map((log: AuditLogEntry, idx: number) => (
                  <li key={log.id}>
                    <Link
                      href="/platform-admin/audit-logs"
                      className="flex items-center justify-between gap-2 text-xs text-slate-700 transition hover:text-slate-950"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`size-2.5 shrink-0 rounded-full ${dotColors[idx % dotColors.length]}`}
                        />
                        <span className="truncate font-medium">{formatAuditLabel(log.action)}</span>
                      </span>
                      <ChevronRight size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Right Insight Rail (matching template's 3-card right rail) */}
      <aside className="w-full shrink-0 space-y-5 xl:w-[300px]">
        {/* Right Card 1: Platform Snapshot */}
        <div className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Platform Snapshot</h2>
            <Sparkles size={15} className="text-[#F18D68]" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-[#F4F5FA] p-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#7E84B8] shadow-2xs">
                <GitBranch size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-lg font-bold leading-tight text-slate-900">{activeBranches}</p>
                <p className="text-[11px] font-medium text-slate-500">Active Branches</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-[#F4F5FA] p-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#F18D68] shadow-2xs">
                <Lightbulb size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-lg font-bold leading-tight text-slate-900">
                  {suspendedOrganisations}
                </p>
                <p className="text-[11px] font-medium text-slate-500">Suspended Companies</p>
              </div>
            </div>
          </div>

          <Link
            href="/platform-admin/staff?new=1"
            className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3D6B68] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#315855]"
          >
            <UserPlus size={14} aria-hidden="true" />
            Add Staff on Any Level
          </Link>
        </div>

        {/* Right Card 2: Staff & Role Levels Breakdown (matching template's Projects Status rows) */}
        <div className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Staff Levels &amp; Roles</h2>
            <Link
              href="/platform-admin/staff"
              className="text-xs font-semibold text-[#7E84B8] hover:text-[#5B61A6]"
            >
              Manage
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {roleStatusRows.map((row) => (
              <Link
                key={row.label}
                href={row.href}
                className={`flex items-center gap-3 rounded-2xl ${row.rowBg} p-2.5 transition hover:brightness-97`}
              >
                <span
                  className={`grid min-w-10 place-items-center rounded-xl px-2 py-1.5 text-xs font-bold ${row.badgeBg}`}
                >
                  {row.count}
                </span>
                <span className="truncate text-xs font-semibold text-slate-800">{row.label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Right Card 3: Workforce Mix Donut Ring + 4 Mini Pills (matching template) */}
        <div className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Access Mix</h2>
            <Users size={15} className="text-[#7E84B8]" aria-hidden="true" />
          </div>
          <div className="mt-4 flex flex-col items-center">
            <div className="relative grid size-32 place-items-center">
              <svg className="size-32 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={roleRingRadius}
                  fill="none"
                  stroke="#EEF0FA"
                  strokeWidth="12"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={roleRingRadius}
                  fill="none"
                  stroke="#F18D68"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={roleRingCircumference}
                  strokeDashoffset={roleRingOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-slate-900">{totalRoleAssignments}</span>
                <span className="text-[10px] font-medium text-slate-400">Roles</span>
              </div>
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-700">Role Distribution</p>
            <div className="mt-3 grid w-full grid-cols-4 gap-1.5">
              {[
                { label: "Owner", val: orgAdminCount },
                { label: "Mgr", val: managerCount },
                { label: "Coord", val: coordinatorCount },
                { label: "Carer", val: careWorkerCount },
              ].map((pill) => (
                <div
                  key={pill.label}
                  className="rounded-xl bg-[#EEF0FA] px-1.5 py-2 text-center"
                >
                  <p className="text-xs font-bold text-slate-900">{pill.val}</p>
                  <p className="text-[9.5px] font-medium text-slate-500">{pill.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <Link
              href="/platform-admin/organisations"
              className="flex items-center justify-between text-xs font-semibold text-[#3D6B68] hover:underline"
            >
              <span className="flex items-center gap-1.5">
                <Building2 size={14} aria-hidden="true" />
                Manage all organisations
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
