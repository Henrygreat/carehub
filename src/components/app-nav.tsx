"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  Clock,
  Eye,
  FileSpreadsheet,
  Heart,
  HeartHandshake,
  LayoutDashboard,
  Menu,
  Pill,
  Plus,
  Search,
  Settings2,
  Shield,
  ShieldCheck,
  Sparkles,
  UserRoundPlus,
  UsersRound,
  X,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { hasPermission } from "@/lib/permissions";
import { ThemeToggle } from "@/components/theme-toggle";

type NavLinkItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  badgeColor?: "coral" | "amber" | "teal";
};

type NavGroup = {
  id: string;
  label: string;
  icon: typeof Heart;
  accent: string;
  pillBg: string;
  defaultOpen?: boolean;
  items: NavLinkItem[];
};

function buildNavGroups(
  role: Role,
  unreadNotifications: number,
  openIncidents: number
): NavGroup[] {
  const canSee = (href: string) => {
    if (href === "/monitoring") return ["ORG_ADMIN", "MANAGER", "COORDINATOR"].includes(role);
    if (href === "/rota") return hasPermission(role, "rota:read");
    if (href === "/clients") return hasPermission(role, "clients:read");
    if (href === "/visits") return hasPermission(role, "visits:read");
    if (href === "/medications") return hasPermission(role, "visits:read");
    if (href === "/shifts") return hasPermission(role, "shifts:read");
    if (href === "/care-plans") return hasPermission(role, "carePlans:read");
    if (href === "/incidents") return hasPermission(role, "incidents:read");
    if (href === "/staff") return hasPermission(role, "staff:read");
    if (href === "/reports") return ["ORG_ADMIN", "MANAGER", "COORDINATOR"].includes(role);
    if (href === "/notifications") return hasPermission(role, "notifications:read");
    if (href === "/settings/organisation") return hasPermission(role, "organisation:update");
    if (href === "/settings/branches") return hasPermission(role, "branches:read");
    if (href === "/settings/users") return role === "ORG_ADMIN";
    return true;
  };

  const rawGroups: NavGroup[] = [
    {
      id: "care",
      label: "Care",
      icon: Heart,
      accent: "text-emerald-600",
      pillBg: "bg-[#DCF6E8]/70",
      defaultOpen: true,
      items: [
        { href: "/rota", label: "Visits & roster", icon: CalendarRange },
        { href: "/monitoring", label: "Live monitoring", icon: Eye },
        { href: "/clients", label: "People", icon: Heart },
        { href: "/visits", label: "Care visits", icon: Calendar },
        { href: "/care-plans", label: "Care plans", icon: ClipboardList },
        { href: "/medications", label: "Medication & eMAR", icon: Pill },
        {
          href: "/incidents",
          label: "Incidents & alerts",
          icon: AlertTriangle,
          badge: openIncidents > 0 ? openIncidents : undefined,
          badgeColor: "coral",
        },
      ],
    },
    {
      id: "staff",
      label: "Staff",
      icon: UsersRound,
      accent: "text-violet-600",
      pillBg: "bg-[#ECE6FE]/70",
      defaultOpen: true,
      items: [
        { href: "/staff", label: "Staff directory", icon: UsersRound },
        { href: "/shifts", label: "Shifts", icon: Clock },
        {
          href: "/notifications",
          label: "Notifications",
          icon: Bell,
          badge: unreadNotifications > 0 ? unreadNotifications : undefined,
          badgeColor: "amber",
        },
      ],
    },
    {
      id: "quality",
      label: "Quality & Finance",
      icon: ShieldCheck,
      accent: "text-sky-600",
      pillBg: "bg-[#DCF0FE]/70",
      defaultOpen: false,
      items: [{ href: "/reports", label: "CQC & payroll exports", icon: FileSpreadsheet }],
    },
    {
      id: "organisation",
      label: "Organisation",
      icon: Building2,
      accent: "text-amber-600",
      pillBg: "bg-[#FEF3C7]/70",
      defaultOpen: false,
      items: [
        { href: "/settings/organisation", label: "Organisation profile", icon: Building2 },
        { href: "/settings/branches", label: "Branches", icon: Sparkles },
        { href: "/settings/users", label: "Users & access", icon: Settings2 },
      ],
    },
  ];

  return rawGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canSee(item.href)),
    }))
    .filter((group) => group.items.length > 0);
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getMobilePageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname.startsWith("/rota")) return "Visits & Roster";
  if (pathname.startsWith("/monitoring")) return "Live Monitoring";
  if (pathname.startsWith("/clients")) return "People";
  if (pathname.startsWith("/visits")) return "Care Visits";
  if (pathname.startsWith("/care-plans")) return "Care Plans";
  if (pathname.startsWith("/medications")) return "eMAR & Meds";
  if (pathname.startsWith("/incidents")) return "Incidents";
  if (pathname.startsWith("/staff")) return "Staff";
  if (pathname.startsWith("/shifts")) return "Shifts";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/notifications")) return "Notifications";
  if (pathname.startsWith("/settings")) return "Settings";
  return "EnCare";
}

function formatRoleLabel(role: Role): string {
  switch (role) {
    case "ORG_ADMIN":
      return "Account owner";
    case "MANAGER":
      return "Care manager";
    case "COORDINATOR":
      return "Care coordinator";
    case "CARE_WORKER":
      return "Care worker";
    case "PLATFORM_ADMIN":
      return "Platform admin";
    default:
      return role;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "EC";
}

export interface SidebarContentProps {
  role: Role;
  isPlatformAdmin?: boolean;
  pendingApplicationsCount?: number;
  unreadNotifications: number;
  openIncidents: number;
  orgName: string;
  brandColour: string;
  userName: string;
  userEmail: string;
  signOutSlot: React.ReactNode;
  onNavigate?: () => void;
  onCloseDrawer?: () => void;
  isMobileDrawer?: boolean;
}

function SidebarContent({
  role,
  isPlatformAdmin = false,
  pendingApplicationsCount = 0,
  unreadNotifications,
  openIncidents,
  orgName,
  brandColour,
  userName,
  signOutSlot,
  onNavigate,
  onCloseDrawer,
  isMobileDrawer = false,
}: SidebarContentProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const groups = useMemo(
    () => buildNavGroups(role, unreadNotifications, openIncidents),
    [role, unreadNotifications, openIncidents]
  );

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of groups) {
      const hasActive = g.items.some((item) => isRouteActive(pathname, item.href));
      initial[g.id] = Boolean(g.defaultOpen || hasActive);
    }
    return initial;
  });

  // Automatically expand whichever group contains the active route
  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const g of groups) {
        if (g.items.some((item) => isRouteActive(pathname, item.href)) && !next[g.id]) {
          next[g.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [pathname, groups]);

  // Press "/" to focus desktop sidebar quick-search
  useEffect(() => {
    if (isMobileDrawer) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileDrawer]);

  const trimmed = query.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!trimmed) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(trimmed) ||
            group.label.toLowerCase().includes(trimmed)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, trimmed]);

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && trimmed) {
      const firstMatch = filteredGroups[0]?.items[0];
      if (firstMatch) {
        router.push(firstMatch.href);
        setQuery("");
        onNavigate?.();
      }
    }
  }

  const dashboardActive = isRouteActive(pathname, "/dashboard");
  const canCreateIncident = hasPermission(role, "incidents:create");

  return (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 transition hover:bg-slate-50"
          >
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl text-base font-bold text-white shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${brandColour || "#1B8754"}, #237E78)`,
              }}
            >
              E
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                {orgName}
              </p>
              <p className="text-[11px] font-medium text-emerald-700">Domiciliary Care</p>
            </div>
          </Link>

          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close navigation menu"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Search Input (16px on mobile to prevent iOS Safari auto-zoom) */}
        <div className="relative mt-3.5">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Jump to page..."
            aria-label="Search navigation"
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-base text-slate-800 placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:outline-none md:h-9 md:text-xs"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X size={13} />
            </button>
          ) : (
            !isMobileDrawer && (
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                /
              </kbd>
            )
          )}
        </div>
      </div>

      {/* Main Nav */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
        {(!trimmed || "dashboard overview home".includes(trimmed)) && (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            aria-current={dashboardActive ? "page" : undefined}
            className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition md:min-h-0 md:py-2 ${
              dashboardActive
                ? "bg-[#DCF6E8] font-semibold text-[#146C43] shadow-2xs"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <LayoutDashboard
              size={17}
              className={dashboardActive ? "text-[#146C43]" : "text-slate-500"}
              aria-hidden="true"
            />
            Dashboard
          </Link>
        )}

        <div className="space-y-1.5 pt-1">
          {filteredGroups.map((group) => {
            const GroupIcon = group.icon;
            const isOpen = trimmed ? true : Boolean(openGroups[group.id]);
            const hasActiveChild = group.items.some((item) => isRouteActive(pathname, item.href));
            const groupBadgeTotal = group.items.reduce((sum, item) => sum + (item.badge ?? 0), 0);

            return (
              <div
                key={group.id}
                className={`rounded-2xl transition-colors ${
                  isOpen ? "bg-slate-50/70 pb-1.5" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  aria-expanded={isOpen}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3 py-2 text-sm font-semibold transition md:min-h-0 ${
                    hasActiveChild
                      ? "text-slate-900"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`grid size-7 place-items-center rounded-lg ${group.pillBg}`}
                    >
                      <GroupIcon size={15} className={group.accent} aria-hidden="true" />
                    </span>
                    <span>{group.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {!isOpen && groupBadgeTotal > 0 && (
                      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#FDE2DD] px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                        {groupBadgeTotal > 99 ? "99+" : groupBadgeTotal}
                      </span>
                    )}
                    <ChevronDown
                      size={15}
                      className={`text-slate-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-slate-700" : ""
                      }`}
                    />
                  </span>
                </button>

                {isOpen && (
                  <div className="mt-0.5 space-y-0.5 px-2">
                    {group.items.map(({ href, label, icon: ItemIcon, badge, badgeColor }) => {
                      const active = isRouteActive(pathname, href);
                      const badgeStyle =
                        badgeColor === "coral"
                          ? "bg-[#FDE2DD] text-[#B91C1C]"
                          : badgeColor === "amber"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-teal-100 text-teal-800";

                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13.5px] transition md:min-h-0 md:py-1.5 ${
                            active
                              ? "bg-[#DCF6E8] font-semibold text-[#146C43] shadow-2xs"
                              : "text-slate-600 hover:bg-white hover:text-slate-900"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <ItemIcon
                              size={15}
                              className={active ? "text-[#146C43]" : "text-slate-400"}
                              aria-hidden="true"
                            />
                            <span className="truncate">{label}</span>
                          </span>
                          {badge !== undefined && (
                            <span
                              className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${badgeStyle}`}
                            >
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {trimmed && filteredGroups.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-slate-400">
              No navigation links match &ldquo;{query}&rdquo;.
            </p>
          )}
        </div>

        {/* Platform Admin Switcher (visible only to Platform Admins) */}
        {isPlatformAdmin && (
          <div className="pt-3">
            <Link
              href="/platform-admin"
              onClick={onNavigate}
              className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-2xl border border-[#F18D68]/40 bg-gradient-to-r from-[#FFF5F0] via-[#FEF3DD] to-[#ECEBFF] px-3.5 py-2.5 text-xs font-semibold text-slate-900 shadow-xs transition hover:border-[#F18D68] hover:shadow-sm"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#F18D68] text-white shadow-xs">
                  <Shield size={15} aria-hidden="true" />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate">Platform Admin</span>
                  <span className="block truncate text-[11px] font-normal text-slate-600">
                    Companies &amp; roles
                  </span>
                </span>
              </span>
              {pendingApplicationsCount > 0 && (
                <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-[#3D6B68] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingApplicationsCount > 99 ? "99+" : pendingApplicationsCount}
                </span>
              )}
            </Link>
          </div>
        )}

        {/* Quick Incident / Urgent Help CTA */}
        {canCreateIncident && (
          <div className="pt-3">
            <Link
              href="/incidents/new"
              onClick={onNavigate}
              className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-rose-200 bg-gradient-to-r from-[#FFF1F2] to-[#FDE7DC] px-3.5 py-2.5 text-xs font-semibold text-rose-800 shadow-xs transition hover:shadow-sm"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-rose-500 text-white">
                <AlertTriangle size={15} aria-hidden="true" />
              </span>
              <span className="leading-tight">
                Report urgent
                <span className="block text-[11px] font-normal text-rose-700">
                  Incident or safeguarding
                </span>
              </span>
            </Link>
          </div>
        )}
      </nav>

      {/* Profile Footer */}
      <div className="pb-safe border-t border-slate-200/80 px-3 pt-3">
        <div className="flex items-center gap-3 px-2 py-1.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-bold text-white shadow-xs">
            {getInitials(userName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{userName}</p>
            <p className="truncate text-[11px] text-slate-500">{formatRoleLabel(role)}</p>
          </div>
        </div>
        <div className="mt-1 space-y-0.5">
          <ThemeToggle variant="sidebar" />
          {signOutSlot}
        </div>
      </div>
    </div>
  );
}

export function DesktopSidebar(props: SidebarContentProps) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200/80 bg-white md:block print:hidden">
      <SidebarContent {...props} />
    </aside>
  );
}

export function MobileNavigationShell(props: SidebarContentProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);

  // Close overlays on navigation
  useEffect(() => {
    setDrawerOpen(false);
    setQuickSheetOpen(false);
  }, [pathname]);

  // Body scroll lock + Escape key when drawer or quick sheet is open
  useEffect(() => {
    const isModalOpen = drawerOpen || quickSheetOpen;
    if (!isModalOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        setQuickSheetOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen, quickSheetOpen]);

  const totalAlerts = props.unreadNotifications + props.openIncidents;
  const pageTitle = getMobilePageTitle(pathname);

  const quickActions = [
    hasPermission(props.role, "visits:create") && {
      href: "/visits/new",
      label: "Schedule visit",
      subtitle: "Assign carer & time slot",
      icon: CalendarPlus,
      tone: "bg-[#DCF0FE] text-sky-700",
    },
    hasPermission(props.role, "clients:create") && {
      href: "/clients/new",
      label: "Add person / client",
      subtitle: "Create a care profile",
      icon: HeartHandshake,
      tone: "bg-[#DCF6E8] text-emerald-700",
    },
    hasPermission(props.role, "staff:create") && {
      href: "/staff/new",
      label: "Add team member",
      subtitle: "Onboard carer or manager",
      icon: UserRoundPlus,
      tone: "bg-[#ECE6FE] text-violet-700",
    },
    {
      href: "/medications",
      label: "Record eMAR round",
      subtitle: "Log medication administration",
      icon: Pill,
      tone: "bg-teal-100 text-teal-700",
    },
    hasPermission(props.role, "incidents:create") && {
      href: "/incidents/new",
      label: "Report incident",
      subtitle: "Log fall, safeguarding or error",
      icon: AlertTriangle,
      tone: "bg-[#FDE7DC] text-rose-700",
    },
  ].filter(Boolean) as Array<{
    href: string;
    label: string;
    subtitle: string;
    icon: typeof Plus;
    tone: string;
  }>;

  const bottomTabs = [
    { href: "/dashboard", label: "Home", icon: LayoutDashboard },
    {
      href: hasPermission(props.role, "rota:read") ? "/rota" : "/visits",
      label: "Roster",
      icon: CalendarRange,
    },
    { href: "/clients", label: "People", icon: Heart },
    { href: "/medications", label: "eMAR", icon: Pill },
  ];

  return (
    <>
      {/* Mobile Sticky Top Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3.5 backdrop-blur-md md:hidden print:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-label="Open navigation menu"
            className="relative grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
          >
            <Menu size={19} aria-hidden="true" />
            {totalAlerts > 0 && (
              <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight text-slate-900">{pageTitle}</p>
            <p className="truncate text-[11px] font-medium text-emerald-700">{props.orgName}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {hasPermission(props.role, "notifications:read") && (
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative grid size-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600"
            >
              <Bell size={16} aria-hidden="true" />
              {props.unreadNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {props.unreadNotifications > 9 ? "9+" : props.unreadNotifications}
                </span>
              )}
            </Link>
          )}

          <ThemeToggle variant="header" />

          {quickActions.length > 0 && (
            <button
              type="button"
              onClick={() => setQuickSheetOpen(true)}
              aria-label="Quick actions"
              aria-expanded={quickSheetOpen}
              className="grid size-9 place-items-center rounded-full bg-[#1B8754] text-white shadow-xs active:scale-95"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Mobile Slide-In Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="animate-slide-in-left relative z-10 flex h-full w-[82vw] max-w-[310px] flex-col bg-white shadow-2xl"
          >
            <SidebarContent
              {...props}
              isMobileDrawer
              onNavigate={() => setDrawerOpen(false)}
              onCloseDrawer={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Mobile Quick Create Bottom Sheet */}
      {quickSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            onClick={() => setQuickSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick actions"
            className="animate-sheet-up pb-safe relative z-10 w-full rounded-t-3xl bg-white p-4 shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <p className="text-base font-bold text-slate-900">Quick actions</p>
                <p className="text-xs text-slate-500">Create or log care activity</p>
              </div>
              <button
                type="button"
                onClick={() => setQuickSheetOpen(false)}
                aria-label="Close quick actions"
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              {quickActions.map(({ href, label, subtitle, icon: Icon, tone }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setQuickSheetOpen(false)}
                  className="flex min-h-[54px] items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 transition active:bg-slate-100"
                >
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{label}</p>
                    <p className="text-xs text-slate-500">{subtitle}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Navigation Bar */}
      <nav
        aria-label="Mobile quick tabs"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md md:hidden print:hidden"
      >
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {bottomTabs.map(({ href, label, icon: Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? "text-[#1B8754]" : "text-slate-500"
                }`}
              >
                <span
                  className={`grid h-7 w-11 place-items-center rounded-full transition ${
                    active ? "bg-[#DCF6E8]" : ""
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span>{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold text-slate-500"
          >
            <span className="relative grid h-7 w-11 place-items-center rounded-full">
              <Menu size={18} aria-hidden="true" />
              {totalAlerts > 0 && (
                <span className="absolute right-2 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {totalAlerts > 9 ? "9+" : totalAlerts}
                </span>
              )}
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
