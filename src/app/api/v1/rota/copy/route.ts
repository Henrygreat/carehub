import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { checkSchedulingConflicts } from "@/lib/scheduling";

const copyRotaSchema = z.object({
  mode: z.enum(["day", "week"]),
  sourceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  repeatWeeks: z.number().int().min(1).max(4).default(1),
  keepStaffAssignments: z.boolean().default(true),
});

function getMonday(date: Date): Date {
  const d = new Date(date);
  const dow = d.getDay();
  d.setDate(d.getDate() + (dow === 0 ? -6 : 1 - dow));
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "rota:manage");
    assertPermission(context.membership, "visits:create");

    const parsed = copyRotaSchema.safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const { mode, sourceDate, targetDate, repeatWeeks, keepStaffAssignments } = parsed.data;
    const orgId = context.organisation.id;

    const srcBase = new Date(`${sourceDate}T00:00:00`);
    const tgtBase = new Date(`${targetDate}T00:00:00`);

    const srcStart = mode === "week" ? getMonday(srcBase) : srcBase;
    const srcEnd = new Date(srcStart);
    if (mode === "week") srcEnd.setDate(srcStart.getDate() + 6);

    const tgtStart = mode === "week" ? getMonday(tgtBase) : tgtBase;

    const sourceVisits = await db.careVisit.findMany({
      where: {
        organisationId: orgId,
        scheduledDate: { gte: srcStart, lte: srcEnd },
        status: { not: "CANCELLED" },
      },
      select: {
        clientId: true,
        staffProfileId: true,
        scheduledDate: true,
        scheduledStart: true,
        scheduledEnd: true,
        visitType: true,
        notes: true,
      },
      orderBy: [{ scheduledDate: "asc" }, { scheduledStart: "asc" }],
    });

    if (sourceVisits.length === 0) {
      return NextResponse.json(
        { error: `No visits found in the selected source ${mode} to copy.` },
        { status: 400 }
      );
    }

    // Cap total generated visits per request for safety
    if (sourceVisits.length * repeatWeeks > 500) {
      return NextResponse.json(
        { error: "Copy operation exceeds 500 visits. Copy fewer weeks at once." },
        { status: 400 }
      );
    }

    let created = 0;
    let assigned = 0;
    let openShifts = 0;
    let skippedDuplicates = 0;

    for (let weekIdx = 0; weekIdx < repeatWeeks; weekIdx++) {
      for (const sv of sourceVisits) {
        const dayOffset = Math.round(
          (sv.scheduledDate.getTime() - srcStart.getTime()) / (1000 * 60 * 60 * 24)
        );
        const destDate = new Date(tgtStart);
        destDate.setDate(tgtStart.getDate() + dayOffset + weekIdx * 7);

        // Skip if identical client + date + start already exists
        const existing = await db.careVisit.findFirst({
          where: {
            organisationId: orgId,
            clientId: sv.clientId,
            scheduledDate: destDate,
            scheduledStart: sv.scheduledStart,
            status: { not: "CANCELLED" },
          },
          select: { id: true },
        });
        if (existing) {
          skippedDuplicates++;
          continue;
        }

        let targetStaffId: string | null = keepStaffAssignments ? sv.staffProfileId : null;
        if (targetStaffId) {
          const conflicts = await checkSchedulingConflicts(
            orgId,
            targetStaffId,
            destDate,
            sv.scheduledStart,
            sv.scheduledEnd
          );
          if (conflicts.some((c) => c.severity === "error")) {
            targetStaffId = null;
          }
        }

        await db.careVisit.create({
          data: {
            organisationId: orgId,
            clientId: sv.clientId,
            staffProfileId: targetStaffId,
            scheduledDate: destDate,
            scheduledStart: sv.scheduledStart,
            scheduledEnd: sv.scheduledEnd,
            visitType: sv.visitType,
            notes: sv.notes,
            status: "SCHEDULED",
          },
        });

        created++;
        if (targetStaffId) assigned++;
        else openShifts++;
      }
    }

    await db.auditLog.create({
      data: {
        organisationId: orgId,
        actorUserId: context.userId,
        actorMembershipId: context.membership.id,
        action: "rota.copied",
        entityType: "CareVisit",
        metadata: {
          mode,
          sourceDate,
          targetDate,
          repeatWeeks,
          created,
          assigned,
          openShifts,
          skippedDuplicates,
        },
      },
    });

    return privateJson({
      data: { created, assigned, openShifts, skippedDuplicates },
    });
  } catch (error) {
    return jsonError(error);
  }
}
