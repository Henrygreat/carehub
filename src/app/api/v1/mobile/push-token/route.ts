import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

const pushTokenSchema = z.object({
  token: z.string().trim().min(10).max(512),
  platform: z.enum(["ios", "android"]),
});

export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    const body = await request.json();
    const parsed = pushTokenSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error.flatten());

    const record = await db.devicePushToken.upsert({
      where: { expoPushToken: parsed.data.token },
      create: {
        userId: context.userId,
        organisationId: context.organisation.id,
        expoPushToken: parsed.data.token,
        platform: parsed.data.platform,
      },
      update: {
        userId: context.userId,
        organisationId: context.organisation.id,
        platform: parsed.data.platform,
      },
    });

    return privateJson({ data: { id: record.id, platform: record.platform } });
  } catch (error) {
    return jsonError(error);
  }
}
