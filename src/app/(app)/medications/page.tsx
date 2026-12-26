import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { resolveTenantContext } from "@/lib/tenant";
import { EmarManager } from "@/components/emar-manager";

export const metadata = {
  title: "eMAR & Medications",
};

export const dynamic = "force-dynamic";

export default async function MedicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const context = await resolveTenantContext(session);
  if (!hasPermission(context.membership.role, "visits:read")) {
    redirect("/dashboard");
  }

  const { clientId } = await searchParams;
  const isCareWorker = context.membership.role === "CARE_WORKER";
  const canPrescribe = hasPermission(context.membership.role, "clients:update");
  const canRecord = hasPermission(context.membership.role, "attendance:record");

  let clientWhere: Record<string, unknown> = {
    organisationId: context.organisation.id,
    status: "ACTIVE",
  };

  if (isCareWorker) {
    const staffProfile = await db.staffProfile.findFirst({
      where: {
        membershipUserId: context.userId,
        organisationId: context.organisation.id,
      },
      select: { id: true },
    });
    clientWhere = {
      ...clientWhere,
      careVisits: { some: { staffProfileId: staffProfile?.id ?? "__none__" } },
    };
  }

  const [clients, memberships] = await Promise.all([
    db.client.findMany({
      where: clientWhere,
      select: { id: true, firstName: true, lastName: true, clientReference: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    db.membership.findMany({
      where: { organisationId: context.organisation.id, active: true },
      select: { id: true, role: true, user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700">Clinical care</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
          eMAR &amp; Medications
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Electronic Medication Administration Records with Controlled Drug witness verification and stock tracking.
        </p>
      </div>

      <EmarManager
        canPrescribe={canPrescribe}
        canRecord={canRecord}
        currentMembershipId={context.membership.id}
        clients={clients}
        witnesses={memberships.map((m) => ({ id: m.id, name: m.user.name, role: m.role }))}
        initialClientId={clientId ?? ""}
      />
    </div>
  );
}
