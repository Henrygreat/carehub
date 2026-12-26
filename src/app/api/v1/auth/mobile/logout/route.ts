import { NextResponse } from "next/server";
import { jsonError, privateJson } from "@/lib/api";
import { db } from "@/lib/db";
import { hashSecretToken } from "@/lib/tokens";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !/^Bearer\s+.+/i.test(authHeader)) {
      return NextResponse.json({ error: "Bearer token required." }, { status: 401 });
    }

    const rawToken = authHeader.replace(/^Bearer\s+/i, "").trim();
    const tokenHash = hashSecretToken(rawToken);

    await db.mobileSessionToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return privateJson({ data: { revoked: true } });
  } catch (error) {
    return jsonError(error);
  }
}
