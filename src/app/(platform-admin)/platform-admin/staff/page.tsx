import { db } from "@/lib/db";
import { resolvePlatformAdminContext } from "@/lib/platform-admin";
import { PlatformStaffManager } from "@/components/platform-admin/platform-staff-manager";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  q?: string;
  level?: string;
  role?: string;
  organisationId?: string;
  new?: string;
}>;

export default async function PlatformAdminStaffPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const context = await resolvePlatformAdminContext();
  const params = await searchParams;

  const [users, organisations] = await Promise.all([
    db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        isPlatformAdmin: true,
        disabledAt: true,
        createdAt: true,
        memberships: {
          select: {
            id: true,
            organisationId: true,
            role: true,
            active: true,
            createdAt: true,
            organisation: {
              select: { id: true, name: true, slug: true, status: true },
            },
            staffProfiles: {
              select: {
                id: true,
                employeeNumber: true,
                jobTitle: true,
                phone: true,
                employmentStatus: true,
                employmentType: true,
                contractedWeeklyHours: true,
                branchAssignments: {
                  where: { endDate: null },
                  select: {
                    id: true,
                    isPrimary: true,
                    role: true,
                    branch: { select: { id: true, name: true, code: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ isPlatformAdmin: "desc" }, { createdAt: "desc" }],
      take: 250,
    }),
    db.organisation.findMany({
      where: { status: { in: ["ACTIVE", "PENDING"] } },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        branches: {
          where: { status: "ACTIVE" },
          select: { id: true, name: true, code: true, isHeadOffice: true },
          orderBy: [{ isHeadOffice: "desc" }, { name: "asc" }],
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedUsers = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    isPlatformAdmin: u.isPlatformAdmin,
    disabledAt: u.disabledAt ? u.disabledAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
    memberships: u.memberships.map((m) => ({
      id: m.id,
      organisationId: m.organisationId,
      role: m.role,
      active: m.active,
      organisation: m.organisation,
      staffProfiles: m.staffProfiles.map((sp) => ({
        id: sp.id,
        employeeNumber: sp.employeeNumber,
        jobTitle: sp.jobTitle,
        phone: sp.phone,
        employmentStatus: sp.employmentStatus,
        employmentType: sp.employmentType,
        contractedWeeklyHours: Number(sp.contractedWeeklyHours),
        branchAssignments: sp.branchAssignments,
      })),
    })),
  }));

  return (
    <PlatformStaffManager
      currentUserId={context.userId}
      initialUsers={serializedUsers}
      organisations={organisations}
      initialFilters={{
        q: params.q ?? "",
        level: params.level ?? "all",
        role: params.role ?? "",
        organisationId: params.organisationId ?? "",
      }}
      defaultOpenCreate={params.new === "1"}
    />
  );
}
