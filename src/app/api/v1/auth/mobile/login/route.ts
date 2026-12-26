import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, privateJson, validationError } from "@/lib/api";
import { authenticateCredentials } from "@/lib/authenticate";
import { db } from "@/lib/db";
import { createSecretToken, hashSecretToken } from "@/lib/tokens";

const mobileLoginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
  deviceName: z.string().trim().max(120).optional(),
  platform: z.enum(["ios", "android", "web"]).optional(),
});

const MOBILE_SESSION_TTL_DAYS = 30;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = mobileLoginSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error.flatten());

    const forwardedFor =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

    const authenticated = await authenticateCredentials(
      { email: parsed.data.email, password: parsed.data.password },
      forwardedFor
    );

    if (!authenticated) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const membership = await db.membership.findFirst({
      where: {
        userId: authenticated.id,
        active: true,
        user: { disabledAt: null },
        organisation: { status: { not: "SUSPENDED" } },
      },
      include: {
        organisation: {
          select: {
            id: true,
            name: true,
            brandName: true,
            brandColour: true,
            slug: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "No active organisation membership found for this account." },
        { status: 403 }
      );
    }

    const rawToken = createSecretToken();
    const tokenHash = hashSecretToken(rawToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + MOBILE_SESSION_TTL_DAYS);

    await db.$transaction(async (transaction) => {
      await transaction.mobileSessionToken.create({
        data: {
          userId: authenticated.id,
          organisationId: membership.organisationId,
          tokenHash,
          deviceName: parsed.data.deviceName ?? null,
          platform: parsed.data.platform ?? null,
          expiresAt,
        },
      });

      await transaction.auditLog.create({
        data: {
          organisationId: membership.organisationId,
          actorUserId: authenticated.id,
          actorMembershipId: membership.id,
          action: "mobile.session_created",
          entityType: "MobileSessionToken",
          metadata: {
            platform: parsed.data.platform ?? "unknown",
            deviceName: parsed.data.deviceName ?? null,
          },
        },
      });
    });

    return privateJson({
      data: {
        token: rawToken,
        expiresAt: expiresAt.toISOString(),
        user: {
          id: authenticated.id,
          email: authenticated.email,
          name: authenticated.name,
        },
        membershipId: membership.id,
        role: membership.role,
        organisation: membership.organisation,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
