import { NextResponse } from "next/server";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission, canRecordAttendance } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { attendanceCompleteSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "attendance:record");

    const { id } = await params;
    const body = await request.json();
    const parsed = attendanceCompleteSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error.flatten());

    const actualEnd = parsed.data.actualEnd ?? new Date();
    const notes = parsed.data.notes;
    const checkOutLat = parsed.data.latitude;
    const checkOutLng = parsed.data.longitude;

    // Look up staff profile for care workers
    let staffProfileId: string | null = null;
    if (context.membership.role === "CARE_WORKER") {
      const staffProfile = await db.staffProfile.findFirst({
        where: {
          membershipUserId: context.userId,
          organisationId: context.organisation.id,
        },
        select: { id: true },
      });
      staffProfileId = staffProfile?.id ?? null;
    }

    const updatedVisit = await db.$transaction(async (transaction) => {
      const existing = await transaction.careVisit.findUnique({
        where: {
          id,
          organisationId: context.organisation.id,
        },
        select: {
          id: true,
          status: true,
          clientId: true,
          staffProfileId: true,
          scheduledStart: true,
          scheduledEnd: true,
          actualStart: true,
          notes: true,
        },
      });

      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      // Verify care worker can record for this visit
      const accessContext = { membership: context.membership, staffProfileId };
      if (!canRecordAttendance(accessContext, existing)) {
        throw new Error("NOT_AUTHORIZED");
      }

      if (existing.status === "CANCELLED") {
        throw new Error("CANCELLED_VISIT");
      }

      if (existing.status === "COMPLETED") {
        throw new Error("ALREADY_COMPLETED");
      }

      if (existing.status === "SCHEDULED") {
        throw new Error("NOT_STARTED");
      }

      let ecmVarianceMinutes: number | null = null;
      if (existing.actualStart) {
        const actualDurationMins = Math.round(
          (actualEnd.getTime() - existing.actualStart.getTime()) / 60000
        );
        const startMins =
          existing.scheduledStart.getUTCHours() * 60 + existing.scheduledStart.getUTCMinutes();
        let endMins =
          existing.scheduledEnd.getUTCHours() * 60 + existing.scheduledEnd.getUTCMinutes();
        if (endMins <= startMins) endMins += 24 * 60;
        const scheduledDurationMins = endMins - startMins;
        ecmVarianceMinutes = actualDurationMins - scheduledDurationMins;
      }

      const updated = await transaction.careVisit.update({
        where: { id },
        data: {
          status: "COMPLETED",
          actualEnd,
          ...(notes !== undefined && { notes: notes ?? existing.notes }),
          ...(checkOutLat !== undefined && checkOutLng !== undefined
            ? { checkOutLat, checkOutLng }
            : {}),
          ...(ecmVarianceMinutes !== null ? { ecmVarianceMinutes } : {}),
        },
      });

      await transaction.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "visit.completed",
          entityType: "CareVisit",
          entityId: id,
          metadata: {
            clientId: existing.clientId,
            actualEnd: actualEnd.toISOString(),
            gpsCaptured: checkOutLat !== undefined && checkOutLng !== undefined,
            ecmVarianceMinutes,
          },
        },
      });

      return updated;
    });

    return privateJson({ data: updatedVisit });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Visit not found." }, { status: 404 });
      }
      if (error.message === "NOT_AUTHORIZED") {
        return NextResponse.json({ error: "You are not authorized to record attendance for this visit." }, { status: 403 });
      }
      if (error.message === "CANCELLED_VISIT") {
        return NextResponse.json({ error: "Cannot complete a cancelled visit." }, { status: 400 });
      }
      if (error.message === "ALREADY_COMPLETED") {
        return NextResponse.json({ error: "Visit has already been completed." }, { status: 400 });
      }
      if (error.message === "NOT_STARTED") {
        return NextResponse.json({ error: "Visit must be started before completing." }, { status: 400 });
      }
    }
    return jsonError(error);
  }
}
