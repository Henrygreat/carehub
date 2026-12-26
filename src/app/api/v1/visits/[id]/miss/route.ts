import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

const missVisitSchema = z.object({
  reason: z.string().trim().min(3, "Reason is required.").max(1000),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const context = await resolveTenantContext();
    assertPermission(context.membership, "visits:update");

    const { id } = await params;
    const parsed = missVisitSchema.safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const existing = await db.careVisit.findFirst({
      where: { id, organisationId: context.organisation.id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Visit not found." }, { status: 404 });
    }
    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cannot mark a completed or cancelled visit as missed." },
        { status: 400 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const visit = await tx.careVisit.update({
        where: { id: existing.id },
        data: {
          status: "MISSED",
          cancellationNote: parsed.data.reason,
        },
      });

      await tx.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "visit.marked_missed",
          entityType: "CareVisit",
          entityId: existing.id,
          metadata: { reason: parsed.data.reason },
        },
      });

      return visit;
    });

    return privateJson({ data: updated });
  } catch (error) {
    return jsonError(error);
  }
}
