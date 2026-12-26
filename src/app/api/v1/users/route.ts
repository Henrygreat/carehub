import { jsonError, privateJson } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

export async function GET() {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "users:role:assign");

    const memberships = await db.membership.findMany({
      where: { organisationId: context.organisation.id },
      select: {
        id: true,
        userId: true,
        role: true,
        active: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            disabledAt: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
    });

    return privateJson({ data: memberships });
  } catch (error) {
    return jsonError(error);
  }
}
