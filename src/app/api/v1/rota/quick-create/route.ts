import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { checkSchedulingConflicts, parseTimeString } from "@/lib/scheduling";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const quickCreateSchema = z.object({
  clientId: z.string().uuid(),
  staffProfileId: z.string().uuid().nullable().optional(),
  isDoubleUp: z.boolean().default(false),
  secondStaffProfileId: z.string().uuid().nullable().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  scheduledStart: z.string().regex(timeRegex),
  scheduledEnd: z.string().regex(timeRegex),
  visitType: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  // Optional repeat days (0=Sun..6=Sat) and weeks (1..4) for one-click pattern setup
  repeatDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  weeks: z.number().int().min(1).max(4).default(1),
});

export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "visits:create");

    const parsed = quickCreateSchema.safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const input = parsed.data;
    const startTime = parseTimeString(input.scheduledStart);
    const endTime = parseTimeString(input.scheduledEnd);
    if (endTime <= startTime) {
      return NextResponse.json(
        { error: "End time must be after start time." },
        { status: 400 }
      );
    }

    const client = await db.client.findUnique({
      where: { id: input.clientId, organisationId: context.organisation.id },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!client) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }

    if (input.staffProfileId) {
      const staff = await db.staffProfile.findUnique({
        where: { id: input.staffProfileId, organisationId: context.organisation.id },
        select: { id: true },
      });
      if (!staff) {
        return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
      }
    }

    if (input.isDoubleUp && input.secondStaffProfileId) {
      if (input.secondStaffProfileId === input.staffProfileId) {
        return NextResponse.json(
          { error: "Double-up calls require two different carers." },
          { status: 400 }
        );
      }
      const secondStaff = await db.staffProfile.findUnique({
        where: { id: input.secondStaffProfileId, organisationId: context.organisation.id },
        select: { id: true },
      });
      if (!secondStaff) {
        return NextResponse.json({ error: "Second staff member not found." }, { status: 404 });
      }
    }

    // Build target dates list
    const baseDate = new Date(`${input.startDate}T00:00:00`);
    const targetDates: Date[] = [];

    if (!input.repeatDays || input.repeatDays.length === 0) {
      targetDates.push(baseDate);
    } else {
      const daySet = new Set(input.repeatDays);
      const totalDays = input.weeks * 7;
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() + i);
        if (daySet.has(d.getDay())) {
          targetDates.push(d);
        }
      }
    }

    if (targetDates.length === 0) {
      return NextResponse.json(
        { error: "No matching dates found for the selected repeat pattern." },
        { status: 400 }
      );
    }

    let createdCount = 0;
    let assignedCount = 0;
    let openShiftCount = 0;

    const slotsToCreate: Array<{ staffId: string | null; labelPrefix: string }> = input.isDoubleUp
      ? [
          { staffId: input.staffProfileId ?? null, labelPrefix: "Double-up (1/2)" },
          { staffId: input.secondStaffProfileId ?? null, labelPrefix: "Double-up (2/2)" },
        ]
      : [{ staffId: input.staffProfileId ?? null, labelPrefix: "" }];

    for (const visitDate of targetDates) {
      for (const slot of slotsToCreate) {
        let chosenStaffId: string | null = slot.staffId;

        if (chosenStaffId) {
          const conflicts = await checkSchedulingConflicts(
            context.organisation.id,
            chosenStaffId,
            visitDate,
            startTime,
            endTime
          );
          if (conflicts.some((c) => c.severity === "error")) {
            chosenStaffId = null;
          }
        }

        const baseType = input.visitType ?? "Personal care";
        const visitType = slot.labelPrefix ? `${baseType} · ${slot.labelPrefix}` : baseType;

        await db.careVisit.create({
          data: {
            organisationId: context.organisation.id,
            clientId: input.clientId,
            staffProfileId: chosenStaffId,
            scheduledDate: visitDate,
            scheduledStart: startTime,
            scheduledEnd: endTime,
            visitType,
            notes: input.notes ?? null,
            status: "SCHEDULED",
          },
        });

        createdCount++;
        if (chosenStaffId) assignedCount++;
        else openShiftCount++;
      }
    }

    await db.auditLog.create({
      data: {
        organisationId: context.organisation.id,
        actorUserId: context.userId,
        actorMembershipId: context.membership.id,
        action: "rota.quick_created",
        entityType: "CareVisit",
        metadata: {
          clientId: input.clientId,
          createdCount,
          assignedCount,
          openShiftCount,
          weeks: input.weeks,
        },
      },
    });

    return privateJson(
      {
        data: {
          createdCount,
          assignedCount,
          openShiftCount,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return jsonError(error);
  }
}
