"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2,
  ChevronRight,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Mail,
  Menu,
  Rocket,
  Search,
  Settings,
  Shield,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";

interface PlatformAdminShellProps {
  userName: string;
  userEmail: string;
  pendingApplications: number;
  signOutSlot: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/platform-admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/platform-admin/applications", label: "Applications", icon: ClipboardList, badgeKey: "applications" as const },
  { href: "/platform-admin/organisations", label: "Organisations", icon: Building2 },
  { href: "/platform-admin/staff", label: "Staff & Roles", icon: Users },
  { href: "/platform-admin/invitations", label: "Invitations", icon: Mail },
  { href: "/platform-admin/audit-logs", label: "Audit Logs", icon: FileText },
];

function isActiveRoute(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "PA";
}

export function PlatformAdminShell({
  userName,
  userEmail,
  pendingApplications,
  signOutSlot,
  children,
}: PlatformAdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [topSearch, setTopSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const trimmed = sidebarQuery.trim().toLowerCase();
  const visibleNav = trimmed
    ? NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(trimmed))
    : NAV_ITEMS;

  function handleTopSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = topSearch.trim();
    if (!q) {
      router.push("/platform-admin/staff");
      return;
    }
    router.push(`/platform-admin/staff?q=${encodeURIComponent(q)}`);
  }

  const sidebarInner = (
    <div className="flex h-full flex-col px-4 py-5">
      {/* Sidebar Search */}
      <div className="relative">
        <Search
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={sidebarQuery}
          onChange={(e) => setSidebarQuery(e.target.value)}
          placeholder="Filter menu..."
          aria-label="Filter platform admin navigation"
          className="w-full rounded-2xl border border-slate-200/80 bg-white py-2.5 pl-9 pr-8 text-xs text-slate-700 shadow-2xs outline-none placeholder:text-slate-400 focus:border-[#7E84B8] focus:ring-2 focus:ring-[#7E84B8]/20"
        />
        <ChevronRight
          size={14}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      </div>

      {/* Navigation Links */}
      <nav aria-label="Platform administration navigation" className="mt-5 flex-1 space-y-1.5 overflow-y-auto">
        {visibleNav.map((item) => {
          const active = isActiveRoute(pathname, item.href, item.exact);
          const badge = item.badgeKey === "applications" && pendingApplications > 0 ? pendingApplications : 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`group flex min-h-[44px] items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm transition ${
                active
                  ? "bg-white font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200/70"
                  : "font-medium text-slate-600 hover:bg-white/70 hover:text-slate-900"
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                {active ? (
                  <span className="size-3.5 shrink-0 rounded-full bg-[#F18D68] ring-4 ring-[#F18D68]/20" />
                ) : (
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-slate-400 shadow-2xs group-hover:text-[#7E84B8]">
                    <ChevronRight size={12} aria-hidden="true" />
                  </span>
                )}
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex items-center gap-1.5">
                {badge > 0 && (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#F18D68] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
                {active && <ChevronRight size={14} className="text-slate-400" aria-hidden="true" />}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Template-style "Overview" 3-Tile Quick Shortcuts */}
      <div className="mt-5 border-t border-slate-200/70 pt-4">
        <p className="px-1 text-xs font-semibold text-slate-700">Quick Actions</p>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <Link
            href="/platform-admin/applications?status=SUBMITTED"
            className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-2.5 text-center shadow-2xs ring-1 ring-slate-200/60 transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-[#FEF3DD] text-amber-700">
              <ClipboardList size={16} aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-semibold text-slate-700">Approve</span>
          </Link>
          <Link
            href="/platform-admin/staff?new=1"
            className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-2.5 text-center shadow-2xs ring-1 ring-slate-200/60 transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-[#E2F7EC] text-[#3D6B68]">
              <Rocket size={16} aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-semibold text-slate-700">Add Staff</span>
          </Link>
          <Link
            href="/platform-admin/invitations"
            className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-2.5 text-center shadow-2xs ring-1 ring-slate-200/60 transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-[#ECEBFF] text-[#5B61A6]">
              <Sparkles size={16} aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-semibold text-slate-700">Invite Org</span>
          </Link>
        </div>

        {/* Coral Bottom CTA Pill (matching template) */}
        <Link
          href="/dashboard"
          className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#F18D68] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#e57c56]"
        >
          <span className="size-2.5 rounded-full bg-white" />
          Exit to Organisation
        </Link>

        {/* Signed-in admin info & sign out */}
        <div className="mt-3 flex items-center justify-between gap-2 px-1 pt-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-800">{userName}</p>
            <p className="truncate text-[10.5px] text-slate-500">{userEmail}</p>
          </div>
          {signOutSlot}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F5FA] text-slate-900">
      {/* Top Header Bar (matching template) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 lg:px-6">
          {/* Left: Mobile trigger + Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 md:hidden"
            >
              <Menu size={18} />
            </button>
            <Link href="/platform-admin" className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-[#F18D68] text-white shadow-sm">
                <Shield size={17} aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  EnCare<span className="text-[#F18D68]">.</span>
                </span>
                <span className="ml-2 hidden rounded-full bg-[#ECEBFF] px-2 py-0.5 text-[10px] font-semibold text-[#5B61A6] sm:inline-block">
                  Platform Admin
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Pill Search Bar */}
          <form
            onSubmit={handleTopSearchSubmit}
            className="hidden max-w-md flex-1 md:block"
          >
            <div className="relative">
              <input
                type="search"
                value={topSearch}
                onChange={(e) => setTopSearch(e.target.value)}
                placeholder="Search staff, roles, or organisations..."
                aria-label="Search platform staff and organisations"
                className="w-full rounded-full border border-slate-200/80 bg-[#F4F5FA] py-2 pl-4 pr-10 text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#7E84B8] focus:bg-white focus:ring-2 focus:ring-[#7E84B8]/20"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-800"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </form>

          {/* Right: Circular Lavender Action Buttons (matching template) */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/platform-admin/staff?new=1"
              title="Add Staff & Assign Role"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#3D6B68] px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#315855]"
            >
              <UserPlus size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Add Staff</span>
            </Link>
            <Link
              href="/platform-admin/applications"
              title="Review company applications"
              className="relative grid size-9 place-items-center rounded-full bg-[#7E84B8] text-white shadow-xs transition hover:bg-[#6b71a8]"
            >
              <ClipboardList size={16} aria-hidden="true" />
              {pendingApplications > 0 && (
                <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-[#F18D68] px-1 py-0.5 text-[10px] font-bold text-white ring-2 ring-white">
                  {pendingApplications > 9 ? "9+" : pendingApplications}
                </span>
              )}
            </Link>
            <Link
              href="/platform-admin/organisations"
              title="Manage organisations"
              className="hidden size-9 place-items-center rounded-full bg-[#7E84B8] text-white shadow-xs transition hover:bg-[#6b71a8] sm:grid"
            >
              <Settings size={16} aria-hidden="true" />
            </Link>
            <span
              title={`${userName} (${userEmail})`}
              className="grid size-9 place-items-center rounded-full bg-[#FEF3DD] text-xs font-bold text-amber-800 ring-1 ring-amber-200"
            >
              {getInitials(userName)}
            </span>
          </div>
        </div>
      </header>

      {/* Body Grid */}
      <div className="mx-auto flex max-w-[1600px]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-slate-200/70 bg-[#F4F5FA] md:block">
          {sidebarInner}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-[#F4F5FA] shadow-2xl">
              <div className="flex h-16 items-center justify-between border-b border-slate-200/70 bg-white px-4">
                <span className="flex items-center gap-2 font-bold text-slate-900">
                  <span className="grid size-8 place-items-center rounded-full bg-[#F18D68] text-white">
                    <Shield size={15} />
                  </span>
                  EnCare Platform
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{sidebarInner}</div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
