import { headers } from "next/headers";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { hashSecretToken } from "@/lib/tokens";

export class AuthenticationRequiredError extends Error {}
export class TenantAccessError extends Error {}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function resolveTenantContext(
  authenticatedSession?: Session | null,
) {
  let requestHeaders: Headers | null = null;
  try {
    requestHeaders = await headers();
  } catch {
    requestHeaders = null;
  }

  // Support native mobile app Bearer authentication when no explicit session is passed
  const authHeader = requestHeaders?.get("authorization");
  if (authenticatedSession === undefined && authHeader && /^Bearer\s+.+/i.test(authHeader)) {
    const rawToken = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!rawToken) throw new AuthenticationRequiredError();

    const tokenHash = hashSecretToken(rawToken);
    const mobileToken = await db.mobileSessionToken.findFirst({
      where: {
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { disabledAt: null },
        organisation: { status: { not: "SUSPENDED" } },
      },
      select: { id: true, userId: true, organisationId: true },
    });

    if (!mobileToken) throw new AuthenticationRequiredError();

    const membership = await db.membership.findFirst({
      where: {
        userId: mobileToken.userId,
        organisationId: mobileToken.organisationId,
        active: true,
        user: { disabledAt: null },
        organisation: { status: { not: "SUSPENDED" } },
      },
      include: { organisation: true },
    });

    if (!membership) throw new TenantAccessError();

    // Update lastUsedAt asynchronously without blocking the API response
    void db.mobileSessionToken
      .update({
        where: { id: mobileToken.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {});

    return {
      userId: mobileToken.userId,
      membership,
      organisation: membership.organisation,
    };
  }

  const session =
    authenticatedSession === undefined ? await auth() : authenticatedSession;
  const userId = session?.user?.id;
  if (!userId) throw new AuthenticationRequiredError();

  const requestedOrganisation = requestHeaders?.get("x-active-organisation") ?? null;
  if (requestedOrganisation && !UUID_REGEX.test(requestedOrganisation)) {
    throw new TenantAccessError();
  }

  const membership = await db.membership.findFirst({
    where: {
      userId,
      active: true,
      user: { disabledAt: null },
      organisation: { status: { not: "SUSPENDED" } },
      ...(requestedOrganisation ? { organisationId: requestedOrganisation } : {}),
    },
    include: { organisation: true },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) throw new TenantAccessError();

  return { userId, membership, organisation: membership.organisation };
}
