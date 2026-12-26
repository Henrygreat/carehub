import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { RotaCalendar } from "@/components/rota-calendar";

export const metadata = {
  title: "Visits & Roster",
};

export const dynamic = "force-dynamic";

export default async function RotaPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const context = await resolveTenantContext(session);
  const membership = context.membership;

  if (!hasPermission(membership.role, "rota:read")) {
    redirect("/dashboard");
  }

  const canManage = hasPermission(membership.role, "rota:manage");
  const canCreateVisit = hasPermission(membership.role, "visits:create");

  const [staffList, clientList] = await Promise.all([
    db.staffProfile.findMany({
      where: {
        organisationId: context.organisation.id,
        employmentStatus: "ACTIVE",
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeNumber: true,
        jobTitle: true,
        contractedWeeklyHours: true,
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
    canCreateVisit
      ? db.client.findMany({
          where: {
            organisationId: context.organisation.id,
            status: "ACTIVE",
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            postcode: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  return (
    <RotaCalendar
      canManage={canManage}
      canCreateVisit={canCreateVisit}
      staffList={staffList.map((s) => ({
        ...s,
        contractedWeeklyHours: Number(s.contractedWeeklyHours ?? 37.5),
      }))}
      clientList={clientList}
    />
  );
}
