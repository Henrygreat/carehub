import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { ReportsCenter } from "@/components/reports-center";

export const metadata = {
  title: "Reports & Exports",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const context = await resolveTenantContext(session);
  if (!["ORG_ADMIN", "MANAGER", "COORDINATOR"].includes(context.membership.role)) {
    redirect("/dashboard");
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [visits30d, completed30d, mar30d, openIncidents] = await Promise.all([
    db.careVisit.count({
      where: {
        organisationId: context.organisation.id,
        scheduledDate: { gte: thirtyDaysAgo },
        status: { not: "CANCELLED" },
      },
    }),
    db.careVisit.count({
      where: {
        organisationId: context.organisation.id,
        scheduledDate: { gte: thirtyDaysAgo },
        status: "COMPLETED",
      },
    }),
    db.medicationAdministration.count({
      where: {
        organisationId: context.organisation.id,
        administeredAt: { gte: thirtyDaysAgo },
      },
    }),
    db.incident.count({
      where: {
        organisationId: context.organisation.id,
        status: { in: ["OPEN", "UNDER_REVIEW"] },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700">Compliance &amp; finance</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
          Reports &amp; Exports
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Export payroll timesheets, GPS call monitoring logs, eMAR charts, and CQC inspection evidence as CSV.
        </p>
      </div>

      <ReportsCenter
        canExportAudit={["ORG_ADMIN", "MANAGER"].includes(context.membership.role)}
        summary={{ visits30d, completed30d, mar30d, openIncidents }}
      />
    </div>
  );
}
