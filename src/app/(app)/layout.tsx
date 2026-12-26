import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { resolveTenantContext } from "@/lib/tenant";
import { DesktopSidebar, MobileNavigationShell } from "@/components/app-nav";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function ApplicationLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const context = await resolveTenantContext(session);
  const membership = context.membership;
  const isCareWorker = membership.role === "CARE_WORKER";

  const [unreadNotifications, openIncidents, currentUser] = await Promise.all([
    hasPermission(membership.role, "notifications:read")
      ? db.notification.count({
          where: {
            recipientId: membership.id,
            isRead: false,
          },
        })
      : Promise.resolve(0),
    hasPermission(membership.role, "incidents:read")
      ? db.incident.count({
          where: {
            organisationId: context.organisation.id,
            status: { in: ["OPEN", "UNDER_REVIEW"] },
            ...(isCareWorker ? { reportedById: membership.id } : {}),
          },
        })
      : Promise.resolve(0),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { isPlatformAdmin: true },
    }),
  ]);

  const isPlatformAdmin = Boolean(currentUser?.isPlatformAdmin);
  const pendingApplicationsCount = isPlatformAdmin
    ? await db.organisationApplication.count({
        where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
      })
    : 0;

  const orgDisplayName = membership.organisation.brandName || membership.organisation.name;
  const navProps = {
    role: membership.role,
    isPlatformAdmin,
    pendingApplicationsCount,
    unreadNotifications,
    openIncidents,
    orgName: orgDisplayName,
    brandColour: membership.organisation.brandColour,
    userName: session.user.name ?? "Care Team",
    userEmail: session.user.email ?? "",
    signOutSlot: <SignOut />,
  };

  return (
    <div className="min-h-screen bg-[#F4F7F6] md:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#1B8754] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Bright White Collapsible Desktop Sidebar */}
      <DesktopSidebar {...navProps} />

      {/* Main Content Area */}
      <div className="min-w-0 flex-1">
        <MobileNavigationShell {...navProps} />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1400px] px-4 pt-5 pb-24 sm:px-6 md:py-8 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

function SignOut() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <button className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 md:min-h-0">
        <LogOut size={15} aria-hidden="true" />
        Sign out
      </button>
    </form>
  );
}
