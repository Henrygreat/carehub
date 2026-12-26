import { NextResponse } from "next/server";
import { hasValidOrigin, jsonError } from "@/lib/api";
import { sendInvitationEmail } from "@/lib/email";
import { requireAppUrl } from "@/lib/environment";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { createSecretToken, hashSecretToken } from "@/lib/tokens";

type RouteContext = { params: Promise<{ id: string }> };

// Resend a pending or expired invitation with a fresh token
export async function POST(request: Request, { params }: RouteContext) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const context = await resolveTenantContext();
    assertPermission(context.membership, "users:invite");

    const { id } = await params;
    const existing = await db.invitation.findFirst({
      where: { id, organisationId: context.organisation.id },
      select: { id: true, email: true, role: true, acceptedAt: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
    }
    if (existing.acceptedAt) {
      return NextResponse.json(
        { error: "Invitation has already been accepted." },
        { status: 409 }
      );
    }

    const token = createSecretToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db.$transaction([
      db.invitation.update({
        where: { id: existing.id },
        data: { tokenHash: hashSecretToken(token), expiresAt },
      }),
      db.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "invitation.resent",
          entityType: "Invitation",
          entityId: existing.id,
        },
      }),
    ]);

    const url = new URL(`/invite/${token}`, requireAppUrl(process.env.APP_URL)).toString();
    await sendInvitationEmail({
      to: existing.email,
      organisationName: context.organisation.name,
      role: existing.role,
      acceptUrl: url,
      expiresAt,
    });

    return NextResponse.json({ data: { id: existing.id, expiresAt } });
  } catch (error) {
    return jsonError(error);
  }
}

// Revoke a pending invitation
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const context = await resolveTenantContext();
    assertPermission(context.membership, "users:invite");

    const { id } = await params;
    const existing = await db.invitation.findFirst({
      where: { id, organisationId: context.organisation.id },
      select: { id: true, acceptedAt: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
    }
    if (existing.acceptedAt) {
      return NextResponse.json(
        { error: "Cannot revoke an already accepted invitation." },
        { status: 409 }
      );
    }

    await db.$transaction([
      db.invitation.delete({ where: { id: existing.id } }),
      db.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "invitation.revoked",
          entityType: "Invitation",
          entityId: existing.id,
        },
      }),
    ]);

    return NextResponse.json({ data: { id: existing.id, revoked: true } });
  } catch (error) {
    return jsonError(error);
  }
}
