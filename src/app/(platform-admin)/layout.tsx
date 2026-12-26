import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { PlatformAdminShell } from "@/components/platform-admin/platform-admin-shell";

export const metadata: Metadata = {
  title: {
    default: "Platform Admin",
    template: "%s | EnCare Platform Admin",
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function PlatformAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [user, pendingApplications] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id, disabledAt: null },
      select: { id: true, name: true, email: true, isPlatformAdmin: true },
    }),
    db.organisationApplication.count({
      where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    }),
  ]);

  if (!user?.isPlatformAdmin) {
    redirect("/dashboard");
  }

  return (
    <PlatformAdminShell
      userName={user.name}
      userEmail={user.email}
      pendingApplications={pendingApplications}
      signOutSlot={
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button
            type="submit"
            title="Sign out"
            className="grid size-8 place-items-center rounded-xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut size={15} aria-hidden="true" />
          </button>
        </form>
      }
    >
      {children}
    </PlatformAdminShell>
  );
}
