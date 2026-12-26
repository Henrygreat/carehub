import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation";

export async function authenticateCredentials(
  credentials: unknown,
  forwardedFor = "unknown",
) {
  const parsed = loginSchema.safeParse(credentials);
  if (!parsed.success) {
    console.error("[Auth] Credential validation failed:", parsed.error.issues);
    return null;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const identifier = createHash("sha256").update(email).digest("hex");
  await enforceRateLimit(`login:${identifier}`, 10, 15 * 60);
  if (forwardedFor !== "unknown") {
    const addressHash = createHash("sha256").update(forwardedFor).digest("hex");
    await enforceRateLimit(`login-ip:${addressHash}`, 100, 15 * 60);
  }

  const user = await db.user.findUnique({
    where: { email },
    include: {
      memberships: {
        where: {
          active: true,
          organisation: { status: { not: "SUSPENDED" } },
        },
        select: { id: true },
      },
    },
  });

  if (!user) {
    // Run dummy bcrypt verification to mitigate login timing side-channel
    await verifyPassword(
      parsed.data.password,
      "$2b$10$CwTycUXWue0Thq9StjUM0uJ8h7l6wB6iB9.x7nX1nH7m1J8x5d0G2",
    );
    return null;
  }

  if (user.disabledAt) {
    return null;
  }

  // Allow standalone platform admins as well as active non-suspended organisation members
  if (!user.isPlatformAdmin && user.memberships.length === 0) {
    return null;
  }

  const passwordValid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!passwordValid) {
    return null;
  }

  return { id: user.id, email: user.email, name: user.name };
}
