"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  FileSpreadsheet,
  Heart,
  LayoutDashboard,
  Menu,
  Pill,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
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
      defaultOpen: false,
      items: [{ href: "/reports", label: "CQC & payroll exports", icon: FileSpreadsheet }],
    },
    {
      id: "organisation",
      label: "Organisation",
      icon: Building2,
      accent: "text-amber-600",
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

interface SidebarContentProps {
  role: Role;
  unreadNotifications: number;
  openIncidents: number;
  orgName: string;
  brandColour: string;
  userName: string;
  userEmail: string;
  signOutSlot: React.ReactNode;
  onNavigate?: () => void;
}

function SidebarContent({
  role,
  unreadNotifications,
  openIncidents,
  orgName,
  brandColour,
  userName,
  signOutSlot,
  onNavigate,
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

  // Press "/" to focus sidebar quick-search
  useEffect(() => {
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
  }, []);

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
      <div className="px-4 pt-5 pb-3">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-slate-50"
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

        {/* Search Input */}
        <div className="relative mt-4">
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
            placeholder="Search"
            aria-label="Search navigation"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:outline-none"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            /
          </kbd>
        </div>
      </div>

      {/* Main Nav */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {(!trimmed || "dashboard overview home".includes(trimmed)) && (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            aria-current={dashboardActive ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              dashboardActive
                ? "bg-[#DCF6E8] font-semibold text-[#146C43]"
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

        <div className="space-y-1 pt-1">
          {filteredGroups.map((group) => {
            const GroupIcon = group.icon;
            const isOpen = trimmed ? true : Boolean(openGroups[group.id]);
            const hasActiveChild = group.items.some((item) => isRouteActive(pathname, item.href));

            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  aria-expanded={isOpen}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                    hasActiveChild
                      ? "text-slate-900"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <GroupIcon size={17} className={group.accent} aria-hidden="true" />
                    <span>{group.label}</span>
                  </span>
                  {isOpen ? (
                    <ChevronDown size={14} className="text-slate-400" />
                  ) : (
                    <ChevronRight size={14} className="text-slate-400" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-0.5 space-y-0.5 pl-4">
                    {group.items.map(({ href, label, badge, badgeColor }) => {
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
                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13.5px] transition ${
                            active
                              ? "bg-[#DCF6E8] font-semibold text-[#146C43]"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          }`}
                        >
                          <span className="truncate">{label}</span>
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
        </div>

        {/* Quick Incident / Urgent Help CTA */}
        {canCreateIncident && (
          <div className="pt-4">
            <Link
              href="/incidents/new"
              onClick={onNavigate}
              className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-gradient-to-r from-[#FFF1F2] to-[#FDE7DC] px-3.5 py-2.5 text-xs font-semibold text-rose-800 shadow-xs transition hover:shadow-sm"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-rose-500 text-white">
                <AlertTriangle size={14} aria-hidden="true" />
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
      <div className="border-t border-slate-200/80 px-3 py-3">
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

export function MobileNavDrawer(props: SidebarContentProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const totalBadges = props.unreadNotifications + props.openIncidents;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm md:hidden print:hidden">
      <Link href="/dashboard" className="flex items-center gap-2.5">
        <span
          className="grid size-9 place-items-center rounded-xl text-sm font-bold text-white shadow-xs"
          style={{
            background: `linear-gradient(135deg, ${props.brandColour || "#1B8754"}, #237E78)`,
          }}
        >
          E
        </span>
        <span className="truncate text-sm font-bold text-slate-900">{props.orgName}</span>
      </Link>

      <div className="flex items-center gap-2">
        <ThemeToggle variant="header" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-label="Open navigation menu"
          className="relative inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Menu size={16} aria-hidden="true" />
          Menu
          {totalBadges > 0 && (
            <span className="inline-flex size-2 rounded-full bg-rose-500" aria-hidden="true" />
          )}
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 z-20 rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X size={18} />
            </button>
            <SidebarContent {...props} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
}
