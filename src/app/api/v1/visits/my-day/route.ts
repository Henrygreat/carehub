import { jsonError, privateJson } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

function formatUtcTime(date: Date): string {
  return `${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

export async function GET(request: Request) {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "visits:read");

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const baseDate = dateParam ? new Date(`${dateParam}T00:00:00.000Z`) : new Date();
    const startOfDay = new Date(baseDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

    const staffProfile = await db.staffProfile.findFirst({
      where: {
        membershipUserId: context.userId,
        organisationId: context.organisation.id,
      },
      select: { id: true, firstName: true, lastName: true },
    });

    const isCareWorker = context.membership.role === "CARE_WORKER";
    if (isCareWorker && !staffProfile) {
      return privateJson({
        data: {
          date: startOfDay.toISOString().split("T")[0],
          visits: [],
        },
      });
    }

    const visits = await db.careVisit.findMany({
      where: {
        organisationId: context.organisation.id,
        scheduledDate: { gte: startOfDay, lt: endOfDay },
        status: { not: "CANCELLED" },
        ...(staffProfile ? { staffProfileId: staffProfile.id } : {}),
      },
      include: {
        client: {
          select: {
            id: true,
            clientReference: true,
            firstName: true,
            lastName: true,
            preferredName: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            postcode: true,
            latitude: true,
            longitude: true,
            keySafeHint: true,
            allergies: true,
            dnacprStatus: true,
            emergencyContacts: {
              select: {
                id: true,
                name: true,
                relationship: true,
                phone: true,
                isPrimary: true,
              },
              orderBy: { isPrimary: "desc" },
            },
            carePlans: {
              where: { status: "ACTIVE", isConfidential: false },
              select: {
                id: true,
                title: true,
                tasks: {
                  where: { isActive: true },
                  select: {
                    id: true,
                    title: true,
                    description: true,
                    frequency: true,
                    isRequired: true,
                  },
                  orderBy: { sortOrder: "asc" },
                },
              },
            },
            medications: {
              where: { isActive: true },
              select: {
                id: true,
                name: true,
                dosage: true,
                route: true,
                scheduleTimes: true,
                instructions: true,
                isPrn: true,
                isControlledDrug: true,
              },
              orderBy: { name: "asc" },
            },
          },
        },
        taskCompletions: {
          select: {
            taskId: true,
            completed: true,
            unableToComplete: true,
            notes: true,
            reason: true,
          },
        },
      },
      orderBy: { scheduledStart: "asc" },
    });

    return privateJson({
      data: {
        date: startOfDay.toISOString().split("T")[0],
        staffProfile,
        visits: visits.map((v) => ({
          id: v.id,
          scheduledDate: v.scheduledDate.toISOString().split("T")[0],
          scheduledStart: formatUtcTime(v.scheduledStart),
          scheduledEnd: formatUtcTime(v.scheduledEnd),
          actualStart: v.actualStart?.toISOString() ?? null,
          actualEnd: v.actualEnd?.toISOString() ?? null,
          checkInLat: v.checkInLat,
          checkInLng: v.checkInLng,
          checkOutLat: v.checkOutLat,
          checkOutLng: v.checkOutLng,
          ecmVarianceMinutes: v.ecmVarianceMinutes,
          status: v.status,
          visitType: v.visitType,
          notes: v.notes,
          client: v.client,
          taskCompletions: v.taskCompletions,
        })),
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
