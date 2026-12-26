import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { checkSchedulingConflicts, minutesBetween, timesOverlap } from "@/lib/scheduling";
import { notifyNewAssignment } from "@/lib/notifications";

const autoAssignSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dryRun: z.boolean().default(true),
});

function getPostcodeDistrict(postcode: string | null | undefined): string {
  if (!postcode) return "";
  return postcode.trim().toUpperCase().split(/\s+/)[0] ?? "";
}

type RankedCarer = {
  staffProfileId: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  score: number;
  available: boolean;
  reasons: string[];
  warning?: string;
  pastVisitsWithClient: number;
  weeklyScheduledHours: number;
  contractedWeeklyHours: number;
};

async function rankCarersForVisit(
  organisationId: string,
  visit: {
    id: string;
    clientId: string;
    scheduledDate: Date;
    scheduledStart: Date;
    scheduledEnd: Date;
    client: { postcode: string | null };
  },
  extraAssignedByStaff?: Map<
    string,
    Array<{ dateKey: string; start: Date; end: Date; postcode: string | null }>
  >
): Promise<RankedCarer[]> {
  const visitDateKey = visit.scheduledDate.toISOString().split("T")[0];
  const visitDurationHours = Math.max(0.25, minutesBetween(visit.scheduledStart, visit.scheduledEnd) / 60);
  const clientDistrict = getPostcodeDistrict(visit.client.postcode);

  // Week window for contracted hours check
  const weekStart = new Date(visit.scheduledDate);
  const dow = weekStart.getDay();
  weekStart.setDate(weekStart.getDate() + (dow === 0 ? -6 : 1 - dow));
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);

  const ninetyDaysAgo = new Date(visit.scheduledDate);
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const [activeStaff, historicalVisits, weekVisits] = await Promise.all([
    db.staffProfile.findMany({
      where: { organisationId, employmentStatus: "ACTIVE" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
        contractedWeeklyHours: true,
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
    db.careVisit.groupBy({
      by: ["staffProfileId"],
      where: {
        organisationId,
        clientId: visit.clientId,
        status: "COMPLETED",
        staffProfileId: { not: null },
        scheduledDate: { gte: ninetyDaysAgo },
      },
      _count: { _all: true },
    }),
    db.careVisit.findMany({
      where: {
        organisationId,
        scheduledDate: { gte: weekStart, lt: weekEnd },
        status: { in: ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] },
        staffProfileId: { not: null },
      },
      select: {
        staffProfileId: true,
        scheduledDate: true,
        scheduledStart: true,
        scheduledEnd: true,
        client: { select: { postcode: true } },
      },
    }),
  ]);

  const continuityMap = new Map<string, number>();
  for (const row of historicalVisits) {
    if (row.staffProfileId) continuityMap.set(row.staffProfileId, row._count._all);
  }

  const weeklyHoursMap = new Map<string, number>();
  const sameDayDistrictsMap = new Map<string, Set<string>>();

  for (const wv of weekVisits) {
    if (!wv.staffProfileId) continue;
    const hrs = Math.max(0, minutesBetween(wv.scheduledStart, wv.scheduledEnd) / 60);
    weeklyHoursMap.set(wv.staffProfileId, (weeklyHoursMap.get(wv.staffProfileId) ?? 0) + hrs);

    if (wv.scheduledDate.toISOString().split("T")[0] === visitDateKey) {
      const dist = getPostcodeDistrict(wv.client.postcode);
      if (dist) {
        if (!sameDayDistrictsMap.has(wv.staffProfileId)) {
          sameDayDistrictsMap.set(wv.staffProfileId, new Set());
        }
        sameDayDistrictsMap.get(wv.staffProfileId)!.add(dist);
      }
    }
  }

  const ranked: RankedCarer[] = [];

  for (const staff of activeStaff) {
    const conflicts = await checkSchedulingConflicts(
      organisationId,
      staff.id,
      visit.scheduledDate,
      visit.scheduledStart,
      visit.scheduledEnd,
      visit.id
    );

    // Also check against in-flight batch assignments during auto-assign
    let batchClash = false;
    let batchExtraHours = 0;
    const batchItems = extraAssignedByStaff?.get(staff.id) ?? [];
    for (const item of batchItems) {
      batchExtraHours += Math.max(0, minutesBetween(item.start, item.end) / 60);
      if (item.dateKey === visitDateKey && timesOverlap(visit.scheduledStart, visit.scheduledEnd, item.start, item.end)) {
        batchClash = true;
      }
    }

    const hardConflict = batchClash || conflicts.some((c) => c.severity === "error");
    const outsideAvailability = conflicts.some((c) => c.type === "OUTSIDE_AVAILABILITY");

    const pastVisits = continuityMap.get(staff.id) ?? 0;
    const contracted = Number(staff.contractedWeeklyHours ?? 37.5);
    const scheduled = Math.round(((weeklyHoursMap.get(staff.id) ?? 0) + batchExtraHours) * 10) / 10;
    const remaining = contracted - (scheduled + visitDurationHours);

    let score = 50;
    const reasons: string[] = [];

    if (pastVisits > 0) {
      const bonus = Math.min(30, 12 + pastVisits * 3);
      score += bonus;
      reasons.push(`Visited client ${pastVisits}× (Continuity)`);
    }

    if (!outsideAvailability) {
      score += 12;
      reasons.push("Matches availability");
    }

    const sameAreaToday = clientDistrict && sameDayDistrictsMap.get(staff.id)?.has(clientDistrict);
    if (sameAreaToday) {
      score += 14;
      reasons.push(`Already in ${clientDistrict} today`);
    }

    if (remaining >= 0) {
      score += Math.min(10, Math.round(remaining / 4));
      reasons.push(`${Math.max(0, Math.round((contracted - scheduled) * 10) / 10)}h capacity left`);
    } else {
      score -= 18;
    }

    if (outsideAvailability) score -= 12;
    if (hardConflict) score = 0;

    ranked.push({
      staffProfileId: staff.id,
      firstName: staff.firstName,
      lastName: staff.lastName,
      jobTitle: staff.jobTitle,
      score: Math.max(0, Math.min(100, score)),
      available: !hardConflict,
      reasons,
      warning: hardConflict
        ? batchClash
          ? "Already allocated in this batch"
          : conflicts.find((c) => c.severity === "error")?.message
        : outsideAvailability
          ? "Outside recorded availability"
          : remaining < 0
            ? "Exceeds weekly contracted hours"
            : undefined,
      pastVisitsWithClient: pastVisits,
      weeklyScheduledHours: scheduled,
      contractedWeeklyHours: contracted,
    });
  }

  return ranked.sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    return b.score - a.score;
  });
}

// GET /api/v1/rota/suggestions?visitId=... — Ranked carer suggestions for 1-click assignment
export async function GET(request: Request) {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "rota:manage");

    const { searchParams } = new URL(request.url);
    const visitId = searchParams.get("visitId");
    if (!visitId) {
      return NextResponse.json({ error: "visitId is required." }, { status: 400 });
    }

    const visit = await db.careVisit.findUnique({
      where: { id: visitId, organisationId: context.organisation.id },
      select: {
        id: true,
        clientId: true,
        scheduledDate: true,
        scheduledStart: true,
        scheduledEnd: true,
        client: { select: { firstName: true, lastName: true, postcode: true } },
      },
    });

    if (!visit) {
      return NextResponse.json({ error: "Visit not found." }, { status: 404 });
    }

    const suggestions = await rankCarersForVisit(context.organisation.id, visit);

    return privateJson({
      data: {
        visitId: visit.id,
        clientName: `${visit.client.firstName} ${visit.client.lastName}`,
        postcode: visit.client.postcode,
        suggestions,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

// POST /api/v1/rota/suggestions — Preview (dryRun=true) or Apply (dryRun=false) Auto-Assign for Open Shifts
export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "rota:manage");

    const parsed = autoAssignSchema.safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const { startDate, endDate, dryRun } = parsed.data;
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T23:59:59`);

    const openVisits = await db.careVisit.findMany({
      where: {
        organisationId: context.organisation.id,
        scheduledDate: { gte: start, lte: end },
        status: "SCHEDULED",
        staffProfileId: null,
      },
      select: {
        id: true,
        clientId: true,
        scheduledDate: true,
        scheduledStart: true,
        scheduledEnd: true,
        client: { select: { firstName: true, lastName: true, postcode: true } },
      },
      orderBy: [{ scheduledDate: "asc" }, { scheduledStart: "asc" }],
      take: 100,
    });

    const batchAssigned = new Map<
      string,
      Array<{ dateKey: string; start: Date; end: Date; postcode: string | null }>
    >();

    const proposals: Array<{
      visitId: string;
      scheduledDate: string;
      timeRange: string;
      clientName: string;
      staffProfileId: string;
      staffName: string;
      score: number;
      reasons: string[];
    }> = [];
    const unmatched: Array<{ visitId: string; clientName: string; timeRange: string }> = [];

    for (const visit of openVisits) {
      const ranked = await rankCarersForVisit(context.organisation.id, visit, batchAssigned);
      const best = ranked.find((c) => c.available);
      const timeRange = `${visit.scheduledStart.toTimeString().slice(0, 5)}–${visit.scheduledEnd.toTimeString().slice(0, 5)}`;
      const clientName = `${visit.client.firstName} ${visit.client.lastName}`;

      if (!best) {
        unmatched.push({ visitId: visit.id, clientName, timeRange });
        continue;
      }

      const dateKey = visit.scheduledDate.toISOString().split("T")[0];
      if (!batchAssigned.has(best.staffProfileId)) batchAssigned.set(best.staffProfileId, []);
      batchAssigned.get(best.staffProfileId)!.push({
        dateKey,
        start: visit.scheduledStart,
        end: visit.scheduledEnd,
        postcode: visit.client.postcode,
      });

      proposals.push({
        visitId: visit.id,
        scheduledDate: dateKey,
        timeRange,
        clientName,
        staffProfileId: best.staffProfileId,
        staffName: `${best.firstName} ${best.lastName}`,
        score: best.score,
        reasons: best.reasons,
      });
    }

    if (!dryRun && proposals.length > 0) {
      await db.$transaction(async (transaction) => {
        for (const p of proposals) {
          await transaction.careVisit.update({
            where: { id: p.visitId },
            data: { staffProfileId: p.staffProfileId },
          });
        }

        await transaction.auditLog.create({
          data: {
            organisationId: context.organisation.id,
            actorUserId: context.userId,
            actorMembershipId: context.membership.id,
            action: "rota.auto_assigned",
            entityType: "CareVisit",
            metadata: {
              startDate,
              endDate,
              assignedCount: proposals.length,
              unmatchedCount: unmatched.length,
            },
          },
        });
      });

      // Notify assigned carers (best effort, non-blocking)
      for (const p of proposals.slice(0, 25)) {
        const sp = await db.staffProfile.findFirst({
          where: { id: p.staffProfileId, organisationId: context.organisation.id },
          select: { membershipUserId: true },
        });
        if (sp?.membershipUserId) {
          const membership = await db.membership.findUnique({
            where: {
              userId_organisationId: {
                userId: sp.membershipUserId,
                organisationId: context.organisation.id,
              },
            },
            select: { id: true },
          });
          if (membership) {
            await notifyNewAssignment(
              context.organisation.id,
              membership.id,
              p.visitId,
              p.clientName,
              p.scheduledDate,
              p.timeRange.split("–")[0]
            ).catch(() => {});
          }
        }
      }
    }

    return privateJson({
      data: {
        dryRun,
        totalOpen: openVisits.length,
        matchedCount: proposals.length,
        unmatchedCount: unmatched.length,
        proposals,
        unmatched,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
