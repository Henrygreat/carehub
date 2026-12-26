import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

const coverRunSchema = z.object({
  staffProfileId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().max(300).optional(),
});

/**
 * POST /api/v1/rota/cover-run
 * Unassigns all remaining SCHEDULED visits for a carer on a given day (e.g. sick call),
 * moving them cleanly to Open Shifts so coordinators can auto-fill or reassign.
 */
export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "rota:manage");

    const parsed = coverRunSchema.safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const { staffProfileId, date, reason } = parsed.data;
    const targetDate = new Date(`${date}T00:00:00`);

    const staff = await db.staffProfile.findFirst({
      where: { id: staffProfileId, organisationId: context.organisation.id },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!staff) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    const result = await db.$transaction(async (transaction) => {
      const updated = await transaction.careVisit.updateMany({
        where: {
          organisationId: context.organisation.id,
          staffProfileId: staff.id,
          scheduledDate: targetDate,
          status: "SCHEDULED",
        },
        data: {
          staffProfileId: null,
        },
      });

      await transaction.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "rota.cover_run_unassigned",
          entityType: "StaffProfile",
          entityId: staff.id,
          metadata: {
            date,
            unassignedCount: updated.count,
            reason: reason ?? "Carer unavailable / sick cover",
          },
        },
      });

      return updated.count;
    });

    return privateJson({
      data: {
        unassignedCount: result,
        staffName: `${staff.firstName} ${staff.lastName}`,
        date,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
