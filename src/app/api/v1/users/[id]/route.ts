import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

type RouteContext = { params: Promise<{ id: string }> };

const updateMembershipSchema = z.object({
  role: z.enum(["ORG_ADMIN", "MANAGER", "COORDINATOR", "CARE_WORKER"]).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const context = await resolveTenantContext();
    assertPermission(context.membership, "users:role:assign");

    const { id } = await params;
    const parsed = updateMembershipSchema.safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const existing = await db.membership.findFirst({
      where: { id, organisationId: context.organisation.id },
      select: { id: true, userId: true, role: true, active: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "User membership not found." }, { status: 404 });
    }

    if (
      existing.userId === context.userId &&
      (parsed.data.active === false ||
        (parsed.data.role && parsed.data.role !== context.membership.role))
    ) {
      return NextResponse.json(
        { error: "You cannot demote or deactivate your own administrator account." },
        { status: 400 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const m = await tx.membership.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
          ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
        },
        select: { id: true, userId: true, role: true, active: true },
      });

      if (parsed.data.active === false) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { sessionVersion: { increment: 1 } },
        });
      }

      await tx.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "membership.updated",
          entityType: "Membership",
          entityId: existing.id,
          metadata: parsed.data,
        },
      });

      return m;
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return jsonError(error);
  }
}
