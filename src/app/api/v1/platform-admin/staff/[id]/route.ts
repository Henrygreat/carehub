import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { db } from "@/lib/db";
import {
  createPlatformAuditLog,
  getClientIp,
  getUserAgent,
  resolvePlatformAdminContext,
} from "@/lib/platform-admin";

const ORG_ROLES = ["ORG_ADMIN", "MANAGER", "COORDINATOR", "CARE_WORKER"] as const;

const patchPlatformStaffSchema = z.object({
  isPlatformAdmin: z.boolean().optional(),
  disabled: z.boolean().optional(),
  membershipId: z.string().uuid().optional(),
  role: z.enum(ORG_ROLES).optional(),
  membershipActive: z.boolean().optional(),
  addOrganisationId: z.string().uuid().optional(),
  addRole: z.enum(ORG_ROLES).optional(),
});

export async function PATCH(
  request: Request,
  contextParams: { params: Promise<{ id: string }> },
) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolvePlatformAdminContext();
    const { id: targetUserId } = await contextParams.params;

    const parsed = patchPlatformStaffSchema.safeParse(await request.json());
    if (!parsed.success) {
      return validationError(parsed.error.flatten());
    }
    const input = parsed.data;

    const targetUser = await db.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, name: true, isPlatformAdmin: true, disabledAt: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    // Prevent self-lockout
    if (targetUser.id === context.userId) {
      if (input.isPlatformAdmin === false) {
        return NextResponse.json(
          { error: "You cannot remove your own Platform Admin access." },
          { status: 400 },
        );
      }
      if (input.disabled === true) {
        return NextResponse.json(
          { error: "You cannot disable your own account." },
          { status: 400 },
        );
      }
    }

    let targetOrgId: string | undefined;

    await db.$transaction(async (tx) => {
      if (input.isPlatformAdmin !== undefined || input.disabled !== undefined) {
        await tx.user.update({
          where: { id: targetUserId },
          data: {
            ...(input.isPlatformAdmin !== undefined
              ? { isPlatformAdmin: input.isPlatformAdmin }
              : {}),
            ...(input.disabled !== undefined
              ? {
                  disabledAt: input.disabled ? new Date() : null,
                  sessionVersion: { increment: 1 },
                }
              : {}),
          },
        });
      }

      if (input.membershipId && (input.role !== undefined || input.membershipActive !== undefined)) {
        const existingMembership = await tx.membership.findFirst({
          where: { id: input.membershipId, userId: targetUserId },
          select: { id: true, organisationId: true },
        });
        if (existingMembership) {
          targetOrgId = existingMembership.organisationId;
          await tx.membership.update({
            where: { id: existingMembership.id },
            data: {
              ...(input.role !== undefined ? { role: input.role } : {}),
              ...(input.membershipActive !== undefined ? { active: input.membershipActive } : {}),
            },
          });
        }
      }

      if (input.addOrganisationId && input.addRole) {
        const org = await tx.organisation.findUnique({
          where: { id: input.addOrganisationId },
          select: { id: true },
        });
        if (org) {
          targetOrgId = org.id;
          await tx.membership.upsert({
            where: {
              userId_organisationId: {
                userId: targetUserId,
                organisationId: org.id,
              },
            },
            update: {
              role: input.addRole,
              active: true,
            },
            create: {
              userId: targetUserId,
              organisationId: org.id,
              role: input.addRole,
              active: true,
            },
          });
        }
      }
    });

    await createPlatformAuditLog(context, "platform.staff.updated", {
      entityType: "User",
      entityId: targetUserId,
      targetOrgId,
      metadata: {
        email: targetUser.email,
        isPlatformAdmin: input.isPlatformAdmin,
        disabled: input.disabled,
        role: input.role ?? input.addRole,
        membershipActive: input.membershipActive,
      },
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
    });

    return privateJson({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
