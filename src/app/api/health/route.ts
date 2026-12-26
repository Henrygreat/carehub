import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - startedAt;
    const mem = process.memoryUsage();
    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks: {
        database: { status: "up", latencyMs: dbLatencyMs },
        memoryMb: {
          rss: Math.round(mem.rss / 1024 / 1024),
          heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
        },
      },
    });
  } catch (error) {
    console.error(
      "Health check database probe failed",
      error instanceof Error ? error.name : "UnknownError"
    );
    return NextResponse.json(
      {
        status: "unavailable",
        timestamp: new Date().toISOString(),
        checks: { database: { status: "down" } },
      },
      { status: 503 }
    );
  }
}
