import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Dashboard",
};
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  KeyRound,
  MapPin,
  Palmtree,
  Phone,
  Pill,
  ShieldAlert,
} from "lucide-react";
import { auth } from "@/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import {
  QuickNewMenu,
  StatusDonutChart,
  WeeklyDeliveryChart,
  type DailyBarPoint,
} from "@/components/dashboard-charts";
import { CarerStaffHub, type CarerUpcomingItem } from "@/components/carer-staff-hub";

export const dynamic = "force-dynamic";

function formatTimeValue(date: Date): string {
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getAvatarTone(seed: string): string {
  const tones = [
    "bg-[#DCF0FE] text-[#0C4A6E]",
    "bg-[#ECE6FE] text-[#4C1D95]",
    "bg-[#DCF6E8] text-[#065F46]",
    "bg-[#FDE7DC] text-[#9A3412]",
    "bg-amber-100 text-amber-900",
    "bg-rose-100 text-rose-800",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % tones.length;
  }
  return tones[Math.abs(hash) % tones.length];
}

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export default async function DashboardPage() {
  const session = await auth();
  const context = await resolveTenantContext(session);
  const role = context.membership.role;
  const isCareWorker = role === "CARE_WORKER";
  const isManagerial = ["ORG_ADMIN", "MANAGER", "COORDINATOR"].includes(role);

  const canViewStaff = hasPermission(role, "staff:read");
  const canViewClients = hasPermission(role, "clients:read");
  const canViewVisits = hasPermission(role, "visits:read");
  const canApproveAbsence = hasPermission(role, "absence:approve");
  const canViewNotifications = hasPermission(role, "notifications:read");

  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // 7-day window for weekly bar chart
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  // Dedicated Mobile-First Carer / Staff Hub for CARE_WORKER accounts
  if (isCareWorker) {
    const orgId = context.organisation.id;
    const weekStart = new Date(today);
    const dayOfWeek = weekStart.getDay(); // 0 = Sun
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    weekStart.setDate(weekStart.getDate() + diffToMon);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const upcomingEnd = new Date(tomorrow);
    upcomingEnd.setDate(upcomingEnd.getDate() + 7);

    const staffProfile = await db.staffProfile.findFirst({
      where: {
        membershipUserId: context.userId,
        organisationId: orgId,
      },
      select: {
        id: true,
        jobTitle: true,
        contractedWeeklyHours: true,
      },
    });

    const linkedId = staffProfile?.id ?? null;

    const [
      unreadNotifs,
      pendingAbsences,
      todaysShiftAssignments,
      todaysCarerVisits,
      upcomingCarerVisits,
      upcomingShiftAssignments,
      weekVisits,
      weekShifts,
    ] = await Promise.all([
      canViewNotifications
        ? db.notification.count({
            where: { recipientId: context.membership.id, isRead: false },
          })
        : Promise.resolve(0),
      linkedId
        ? db.staffAbsence.count({
            where: {
              organisationId: orgId,
              staffProfileId: linkedId,
              status: "PENDING",
            },
          })
        : Promise.resolve(0),
      linkedId
        ? db.shiftAssignment.findMany({
            where: {
              staffProfileId: linkedId,
              shift: {
                organisationId: orgId,
                scheduledDate: { gte: today, lt: tomorrow },
                status: { not: "CANCELLED" },
              },
            },
            select: {
              id: true,
              status: true,
              actualStart: true,
              actualEnd: true,
              notes: true,
              shift: {
                select: {
                  id: true,
                  shiftReference: true,
                  locationName: true,
                  locationAddress: true,
                  scheduledDate: true,
                  scheduledStart: true,
                  scheduledEnd: true,
                  isOvernight: true,
                  status: true,
                },
              },
            },
            orderBy: { shift: { scheduledStart: "asc" } },
          })
        : Promise.resolve([]),
      linkedId
        ? db.careVisit.findMany({
            where: {
              organisationId: orgId,
              staffProfileId: linkedId,
              scheduledDate: { gte: today, lt: tomorrow },
              status: { not: "CANCELLED" },
            },
            select: {
              id: true,
              scheduledDate: true,
              scheduledStart: true,
              scheduledEnd: true,
              visitType: true,
              status: true,
              actualStart: true,
              actualEnd: true,
              client: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  preferredName: true,
                  addressLine1: true,
                  city: true,
                  postcode: true,
                  keySafeHint: true,
                  allergies: true,
                  dnacprStatus: true,
                },
              },
            },
            orderBy: { scheduledStart: "asc" },
          })
        : Promise.resolve([]),
      linkedId
        ? db.careVisit.findMany({
            where: {
              organisationId: orgId,
              staffProfileId: linkedId,
              scheduledDate: { gte: tomorrow, lt: upcomingEnd },
              status: { not: "CANCELLED" },
            },
            select: {
              id: true,
              scheduledDate: true,
              scheduledStart: true,
              scheduledEnd: true,
              visitType: true,
              status: true,
              client: { select: { firstName: true, lastName: true, postcode: true } },
            },
            orderBy: [{ scheduledDate: "asc" }, { scheduledStart: "asc" }],
            take: 12,
          })
        : Promise.resolve([]),
      linkedId
        ? db.shiftAssignment.findMany({
            where: {
              staffProfileId: linkedId,
              shift: {
                organisationId: orgId,
                scheduledDate: { gte: tomorrow, lt: upcomingEnd },
                status: { not: "CANCELLED" },
              },
            },
            select: {
              id: true,
              status: true,
              shift: {
                select: {
                  id: true,
                  locationName: true,
                  scheduledDate: true,
                  scheduledStart: true,
                  scheduledEnd: true,
                },
              },
            },
            orderBy: [{ shift: { scheduledDate: "asc" } }, { shift: { scheduledStart: "asc" } }],
            take: 10,
          })
        : Promise.resolve([]),
      linkedId
        ? db.careVisit.findMany({
            where: {
              organisationId: orgId,
              staffProfileId: linkedId,
              scheduledDate: { gte: weekStart, lt: weekEnd },
              status: { in: ["COMPLETED", "IN_PROGRESS", "SCHEDULED"] },
            },
            select: {
              status: true,
              scheduledStart: true,
              scheduledEnd: true,
              actualStart: true,
              actualEnd: true,
            },
          })
        : Promise.resolve([]),
      linkedId
        ? db.shiftAssignment.findMany({
            where: {
              staffProfileId: linkedId,
              shift: {
                organisationId: orgId,
                scheduledDate: { gte: weekStart, lt: weekEnd },
                status: { not: "CANCELLED" },
              },
            },
            select: {
              actualStart: true,
              actualEnd: true,
              shift: { select: { scheduledStart: true, scheduledEnd: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    const calcMinutes = (start: Date, end: Date) => {
      const diff = (end.getTime() - start.getTime()) / 60000;
      if (diff > 0) return diff;
      // Overnight wrap
      return diff + 24 * 60;
    };

    let workedMinutes = 0;
    let completedVisitsThisWeek = 0;
    for (const v of weekVisits) {
      if (v.status === "COMPLETED") completedVisitsThisWeek += 1;
      if (v.actualStart && v.actualEnd) {
        workedMinutes += Math.max(0, (v.actualEnd.getTime() - v.actualStart.getTime()) / 60000);
      } else if (v.status === "COMPLETED") {
        workedMinutes += calcMinutes(v.scheduledStart, v.scheduledEnd);
      }
    }
    for (const s of weekShifts) {
      if (s.actualStart && s.actualEnd) {
        workedMinutes += Math.max(0, (s.actualEnd.getTime() - s.actualStart.getTime()) / 60000);
      }
    }

    const upcomingItems: CarerUpcomingItem[] = [
      ...upcomingShiftAssignments.map((sa) => ({
        id: sa.shift.id,
        kind: "shift" as const,
        title: sa.shift.locationName,
        subtitle: "Fixed shift",
        dateIso: sa.shift.scheduledDate.toISOString(),
        startTime: formatTimeValue(sa.shift.scheduledStart),
        endTime: formatTimeValue(sa.shift.scheduledEnd),
        href: `/shifts/${sa.shift.id}`,
        status: sa.status,
      })),
      ...upcomingCarerVisits.map((v) => ({
        id: v.id,
        kind: "visit" as const,
        title: `${v.client.firstName} ${v.client.lastName}`,
        subtitle: v.visitType || v.client.postcode || "Care visit",
        dateIso: v.scheduledDate.toISOString(),
        startTime: formatTimeValue(v.scheduledStart),
        endTime: formatTimeValue(v.scheduledEnd),
        href: `/visits/${v.id}`,
        status: v.status,
      })),
    ].sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.startTime.localeCompare(b.startTime));

    return (
      <CarerStaffHub
        userName={session?.user?.name ?? "Care Worker"}
        orgName={context.organisation.brandName || context.organisation.name}
        staffProfileId={linkedId}
        jobTitle={staffProfile?.jobTitle ?? null}
        contractedWeeklyHours={Number(staffProfile?.contractedWeeklyHours ?? 0)}
        workedHoursThisWeek={Math.round((workedMinutes / 60) * 10) / 10}
        completedVisitsThisWeek={completedVisitsThisWeek}
        unreadNotifications={unreadNotifs}
        pendingAbsencesCount={pendingAbsences}
        todaysShifts={todaysShiftAssignments.map((sa) => ({
          shiftId: sa.shift.id,
          assignmentId: sa.id,
          shiftReference: sa.shift.shiftReference,
          locationName: sa.shift.locationName,
          locationAddress: sa.shift.locationAddress,
          scheduledDate: sa.shift.scheduledDate.toISOString(),
          scheduledStart: formatTimeValue(sa.shift.scheduledStart),
          scheduledEnd: formatTimeValue(sa.shift.scheduledEnd),
          isOvernight: sa.shift.isOvernight,
          shiftStatus: sa.shift.status,
          assignmentStatus: sa.status,
          actualStart: sa.actualStart ? sa.actualStart.toISOString() : null,
          actualEnd: sa.actualEnd ? sa.actualEnd.toISOString() : null,
          handoverNote: sa.notes,
        }))}
        todaysVisits={todaysCarerVisits.map((v) => ({
          id: v.id,
          scheduledDate: v.scheduledDate.toISOString(),
          scheduledStart: formatTimeValue(v.scheduledStart),
          scheduledEnd: formatTimeValue(v.scheduledEnd),
          visitType: v.visitType,
          status: v.status,
          actualStart: v.actualStart ? v.actualStart.toISOString() : null,
          actualEnd: v.actualEnd ? v.actualEnd.toISOString() : null,
          client: v.client,
        }))}
        upcomingItems={upcomingItems}
      />
    );
  }

  // Fail closed for CARE_WORKER without a linked StaffProfile
  const staffProfileId: string | undefined = undefined;

  const scopedStaffId = isCareWorker ? (staffProfileId ?? "__unlinked_staff__") : undefined;
  const orgId = context.organisation.id;

  const visitScope = {
    organisationId: orgId,
    ...(scopedStaffId ? { staffProfileId: scopedStaffId } : {}),
  };

  const [
    activeClients,
    activeStaff,
    totalStaff,
    branchCount,
    unreadNotifications,
    todaysVisitsList,
    last7DaysVisits,
    activeMedicationsCount,
    todaysMarRecords,
    todaysCareNotesCount,
    openIncidents,
    lowStockMeds,
    overdueCarePlans,
    pendingLeaveRequests,
    staffOnLeaveToday,
    recentClients,
  ] = await Promise.all([
    canViewClients && !isCareWorker
      ? db.client.count({ where: { organisationId: orgId, status: "ACTIVE" } })
      : canViewClients && staffProfileId
        ? db.client.count({
            where: {
              organisationId: orgId,
              status: "ACTIVE",
              careVisits: { some: { staffProfileId } },
            },
          })
        : Promise.resolve(0),
    canViewStaff
      ? db.staffProfile.count({
          where: {
            organisationId: orgId,
            employmentStatus: "ACTIVE",
            ...(isCareWorker ? { membershipUserId: context.userId } : {}),
          },
        })
      : Promise.resolve(0),
    canViewStaff
      ? db.staffProfile.count({
          where: {
            organisationId: orgId,
            ...(isCareWorker ? { membershipUserId: context.userId } : {}),
          },
        })
      : Promise.resolve(0),
    hasPermission(role, "branches:read")
      ? db.branch.count({ where: { organisationId: orgId, status: "ACTIVE" } })
      : Promise.resolve(0),
    canViewNotifications
      ? db.notification.count({
          where: { recipientId: context.membership.id, isRead: false },
        })
      : Promise.resolve(0),
    canViewVisits
      ? db.careVisit.findMany({
          where: {
            ...visitScope,
            scheduledDate: { gte: today, lt: tomorrow },
            status: { not: "CANCELLED" },
          },
          select: {
            id: true,
            status: true,
            scheduledStart: true,
            scheduledEnd: true,
            visitType: true,
            staffProfileId: true,
            client: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                postcode: true,
                phone: true,
                keySafeHint: true,
                allergies: true,
              },
            },
          },
          orderBy: { scheduledStart: "asc" },
        })
      : Promise.resolve([]),
    canViewVisits
      ? db.careVisit.findMany({
          where: {
            ...visitScope,
            scheduledDate: { gte: sevenDaysAgo, lt: tomorrow },
            status: { not: "CANCELLED" },
          },
          select: {
            scheduledDate: true,
            status: true,
          },
        })
      : Promise.resolve([]),
    canViewVisits && !isCareWorker
      ? db.clientMedication.count({
          where: { organisationId: orgId, isActive: true },
        })
      : Promise.resolve(0),
    canViewVisits && !isCareWorker
      ? db.medicationAdministration.findMany({
          where: {
            organisationId: orgId,
            administeredAt: { gte: today, lt: tomorrow },
          },
          select: { status: true },
        })
      : Promise.resolve([]),
    canViewVisits && !isCareWorker
      ? db.careNote.count({
          where: {
            organisationId: orgId,
            createdAt: { gte: today, lt: tomorrow },
          },
        })
      : Promise.resolve(0),
    hasPermission(role, "incidents:read")
      ? db.incident.findMany({
          where: {
            organisationId: orgId,
            status: { in: ["OPEN", "UNDER_REVIEW"] },
            ...(isCareWorker ? { reportedById: context.membership.id } : {}),
          },
          select: {
            id: true,
            incidentReference: true,
            category: true,
            severity: true,
            status: true,
            client: { select: { firstName: true, lastName: true } },
          },
          orderBy: [{ severity: "desc" }, { occurredAt: "desc" }],
          take: 5,
        })
      : Promise.resolve([]),
    isManagerial
      ? db.clientMedication.findMany({
          where: {
            organisationId: orgId,
            isActive: true,
            stockCount: { lte: 5 },
          },
          select: {
            id: true,
            name: true,
            dosage: true,
            stockCount: true,
            client: { select: { firstName: true, lastName: true } },
          },
          take: 3,
        })
      : Promise.resolve([]),
    isManagerial
      ? db.carePlan.findMany({
          where: {
            organisationId: orgId,
            status: "ACTIVE",
            reviewDate: { lt: today },
          },
          select: {
            id: true,
            title: true,
            reviewDate: true,
            client: { select: { firstName: true, lastName: true } },
          },
          orderBy: { reviewDate: "asc" },
          take: 3,
        })
      : Promise.resolve([]),
    canApproveAbsence
      ? db.staffAbsence.count({
          where: { organisationId: orgId, status: "PENDING" },
        })
      : Promise.resolve(0),
    canViewStaff && !isCareWorker
      ? db.staffAbsence.count({
          where: {
            organisationId: orgId,
            status: "APPROVED",
            startDate: { lte: today },
            endDate: { gte: today },
          },
        })
      : Promise.resolve(0),
    canViewClients && !isCareWorker
      ? db.client.findMany({
          where: { organisationId: orgId, status: "ACTIVE" },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            preferredName: true,
            addressLine1: true,
            city: true,
            postcode: true,
            updatedAt: true,
            carePlans: {
              where: { status: "ACTIVE", reviewDate: { lt: today } },
              select: { id: true },
              take: 1,
            },
          },
          orderBy: { updatedAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  // Compute Today visit metrics
  const visitsTotalToday = todaysVisitsList.length;
  const visitsCompletedToday = todaysVisitsList.filter((v) => v.status === "COMPLETED").length;
  const visitsInProgressToday = todaysVisitsList.filter((v) => v.status === "IN_PROGRESS").length;
  const visitsMissedToday = todaysVisitsList.filter((v) => v.status === "MISSED").length;
  const visitsScheduledToday = todaysVisitsList.filter((v) => v.status === "SCHEDULED").length;

  // Staff on duty today by shift window
  const staffOnDutyIds = new Set(
    todaysVisitsList.map((v) => v.staffProfileId).filter(Boolean)
  );
  const morningStaff = new Set<string>();
  const afternoonStaff = new Set<string>();
  const eveningStaff = new Set<string>();
  for (const v of todaysVisitsList) {
    if (!v.staffProfileId) continue;
    const hr = v.scheduledStart.getUTCHours();
    if (hr < 12) morningStaff.add(v.staffProfileId);
    else if (hr < 17) afternoonStaff.add(v.staffProfileId);
    else eveningStaff.add(v.staffProfileId);
  }

  // Weekly completion percentage
  const weeklyCompleted = last7DaysVisits.filter((v) => v.status === "COMPLETED").length;
  const weeklyRate =
    last7DaysVisits.length > 0
      ? Math.round((weeklyCompleted / last7DaysVisits.length) * 100)
      : 100;

  // Build 7-day bar chart series
  const dailyChartPoints: DailyBarPoint[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const key = d.toISOString().split("T")[0];
    const dayVisits = last7DaysVisits.filter(
      (v) => v.scheduledDate.toISOString().split("T")[0] === key
    );
    dailyChartPoints.push({
      label: d.toLocaleDateString("en-GB", { weekday: "short" }),
      completed: dayVisits.filter((v) => v.status === "COMPLETED").length,
      scheduled: dayVisits.filter(
        (v) => v.status === "SCHEDULED" || v.status === "IN_PROGRESS"
      ).length,
      missed: dayVisits.filter((v) => v.status === "MISSED").length,
    });
  }

  // eMAR breakdown
  const marGiven = todaysMarRecords.filter(
    (r) => r.status === "GIVEN" || r.status === "SELF_ADMINISTERED"
  ).length;
  const marMissedOrRefused = todaysMarRecords.filter(
    (r) => r.status === "REFUSED" || r.status === "OMITTED" || r.status === "NOT_AVAILABLE"
  ).length;
  const marPending = Math.max(0, activeMedicationsCount - todaysMarRecords.length);

  // Build Needs Attention action queue items
  type AttentionItem = {
    id: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    href: string;
    badgeBg: string;
    initials: string;
  };
  const attentionItems: AttentionItem[] = [];

  for (const inc of openIncidents.slice(0, 3)) {
    const who = inc.client ? `${inc.client.firstName} ${inc.client.lastName}` : inc.incidentReference;
    attentionItems.push({
      id: `inc-${inc.id}`,
      title: `${inc.category.replace("_", " ")} · ${who}`,
      subtitle: `${inc.severity} incident, ${inc.status.toLowerCase().replace("_", " ")}`,
      ctaLabel: "Open incident",
      href: `/incidents/${inc.id}`,
      badgeBg: inc.severity === "CRITICAL" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800",
      initials: inc.client ? getInitials(inc.client.firstName, inc.client.lastName) : "IN",
    });
  }

  for (const missed of todaysVisitsList.filter((v) => v.status === "MISSED").slice(0, 2)) {
    attentionItems.push({
      id: `miss-${missed.id}`,
      title: `Missed visit · ${missed.client.firstName} ${missed.client.lastName}`,
      subtitle: `Scheduled ${formatTimeValue(missed.scheduledStart)} – ${formatTimeValue(missed.scheduledEnd)}`,
      ctaLabel: "Resolve",
      href: `/visits/${missed.id}`,
      badgeBg: "bg-rose-100 text-rose-700",
      initials: getInitials(missed.client.firstName, missed.client.lastName),
    });
  }

  for (const med of lowStockMeds) {
    attentionItems.push({
      id: `med-${med.id}`,
      title: `Low stock · ${med.client.firstName} ${med.client.lastName}`,
      subtitle: `${med.name} ${med.dosage} — ${med.stockCount ?? 0} remaining`,
      ctaLabel: "Check eMAR",
      href: "/medications",
      badgeBg: "bg-[#FDE7DC] text-orange-800",
      initials: getInitials(med.client.firstName, med.client.lastName),
    });
  }

  for (const plan of overdueCarePlans) {
    attentionItems.push({
      id: `plan-${plan.id}`,
      title: `Care plan review overdue · ${plan.client.firstName} ${plan.client.lastName}`,
      subtitle: plan.reviewDate
        ? `Was due ${plan.reviewDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
        : plan.title,
      ctaLabel: "Start review",
      href: `/care-plans/${plan.id}`,
      badgeBg: "bg-[#ECE6FE] text-violet-800",
      initials: getInitials(plan.client.firstName, plan.client.lastName),
    });
  }

  if (pendingLeaveRequests > 0) {
    attentionItems.push({
      id: "leave-pending",
      title: `${pendingLeaveRequests} staff leave request${pendingLeaveRequests > 1 ? "s" : ""} awaiting review`,
      subtitle: "Review to keep the rota conflict-free",
      ctaLabel: "Review",
      href: "/staff",
      badgeBg: "bg-amber-100 text-amber-800",
      initials: "LV",
    });
  }

  const criticalCasesCount =
    openIncidents.filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH").length +
    visitsMissedToday;

  const firstName = (session?.user?.name ?? "there").trim().split(/\s+/)[0];
  const formattedDate = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Progress bar percentages
  const vDenom = Math.max(1, visitsTotalToday);
  const vCompPct = (visitsCompletedToday / vDenom) * 100;
  const vProgPct = (visitsInProgressToday / vDenom) * 100;
  const vMissPct = (visitsMissedToday / vDenom) * 100;
  const vSchedPct = (visitsScheduledToday / vDenom) * 100;

  const mDenom = Math.max(1, activeMedicationsCount, todaysMarRecords.length);
  const mGivenPct = (marGiven / mDenom) * 100;
  const mMissPct = (marMissedOrRefused / mDenom) * 100;
  const mPendPct = (marPending / mDenom) * 100;

  return (
    <div className="space-y-6">
      {/* Greeting & Top Controls */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {getGreeting(now)}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{formattedDate}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasPermission(role, "branches:read") && (
            <Link
              href="/settings/branches"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <Building2 size={14} className="text-emerald-600" aria-hidden="true" />
              All branches {branchCount > 0 ? `(${branchCount})` : ""}
            </Link>
          )}

          {canViewNotifications && (
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50"
            >
              <Bell size={17} aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500" />
              )}
            </Link>
          )}

          <QuickNewMenu
            canCreateVisit={hasPermission(role, "visits:create")}
            canCreateClient={hasPermission(role, "clients:create")}
            canCreateStaff={hasPermission(role, "staff:create")}
            canCreateIncident={hasPermission(role, "incidents:create")}
          />
        </div>
      </header>

      {/* 4 Vibrant Pastel KPI Hero Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/clients"
          className="pastel-card-sky rounded-3xl border p-5 transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <p className="text-xs font-semibold text-[#0C4A6E]/80">People supported</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{activeClients}</p>
          <p className="mt-1.5 text-xs font-medium text-[#0C4A6E]">
            {isCareWorker ? "Assigned to your run" : "Active care recipients"}
          </p>
        </Link>

        <Link
          href="/staff"
          className="pastel-card-lavender rounded-3xl border p-5 transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <p className="text-xs font-semibold text-[#4C1D95]/80">Active staff</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{activeStaff}</p>
          <p className="mt-1.5 text-xs font-medium text-[#4C1D95]">
            {staffOnLeaveToday > 0
              ? `${staffOnLeaveToday} on leave today`
              : `${totalStaff} total on team`}
          </p>
        </Link>

        <Link
          href="/rota"
          className="pastel-card-mint rounded-3xl border p-5 transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <p className="text-xs font-semibold text-[#065F46]/80">Delivery rate (7d)</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{weeklyRate}%</p>
          <p className="mt-1.5 text-xs font-medium text-[#065F46]">
            {weeklyCompleted}/{last7DaysVisits.length} visits completed
          </p>
        </Link>

        <Link
          href="/incidents"
          className="pastel-card-peach rounded-3xl border p-5 transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <p className="text-xs font-semibold text-[#9A3412]/80">Critical &amp; attention</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {criticalCasesCount}
          </p>
          <p className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
            {criticalCasesCount > 0 ? "Needs a manager" : "All clear today"}
          </p>
        </Link>
      </section>

      {/* Care Worker Today's Run */}
      {isCareWorker && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Today&apos;s run</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Your assigned care visits for today ({visitsCompletedToday}/{visitsTotalToday} completed).
              </p>
            </div>
            <Link
              href="/visits"
              className="inline-flex items-center gap-1 rounded-full bg-[#DCF6E8] px-3.5 py-1.5 text-xs font-semibold text-[#146C43] hover:bg-[#c5f0d9]"
            >
              All visits <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {todaysVisitsList.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              No visits are assigned to you for today.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {todaysVisitsList.map((visit) => {
                const statusStyle =
                  visit.status === "COMPLETED"
                    ? "bg-[#DCF6E8] text-[#065F46]"
                    : visit.status === "IN_PROGRESS"
                      ? "bg-[#FEF3C7] text-[#92400E]"
                      : visit.status === "MISSED"
                        ? "bg-[#FFE4E6] text-[#9F1239]"
                        : "bg-[#DCF0FE] text-[#0C4A6E]";

                return (
                  <div
                    key={visit.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-sm font-bold text-[#1B8754]">
                          <Clock size={14} aria-hidden="true" />
                          {formatTimeValue(visit.scheduledStart)} – {formatTimeValue(visit.scheduledEnd)}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle}`}>
                          {visit.status.replace("_", " ")}
                        </span>
                        {visit.visitType && (
                          <span className="text-xs text-slate-500">{visit.visitType}</span>
                        )}
                      </div>
                      <p className="text-base font-bold text-slate-900">
                        {visit.client.firstName} {visit.client.lastName}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        {visit.client.postcode && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} /> {visit.client.postcode}
                          </span>
                        )}
                        {visit.client.keySafeHint && (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <KeyRound size={12} /> Key safe: {visit.client.keySafeHint}
                          </span>
                        )}
                        {visit.client.allergies && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                            <ShieldAlert size={12} /> {visit.client.allergies}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {visit.client.phone && (
                        <a
                          href={`tel:${visit.client.phone}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Phone size={13} /> Call
                        </a>
                      )}
                      <Link
                        href={`/visits/${visit.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1B8754] px-4 text-xs font-semibold text-white hover:bg-[#146C43]"
                      >
                        Open visit <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Main Two-Column Operational Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Needs Attention + People + Weekly Chart */}
        <div className="space-y-6 lg:col-span-7">
          {/* Needs Attention Action Queue */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-slate-900">Needs attention</h2>
                <span className="rounded-full bg-[#FDE7DC] px-2.5 py-0.5 text-xs font-bold text-[#B91C1C]">
                  {attentionItems.length} open
                </span>
              </div>
              <Link
                href="/monitoring"
                className="text-xs font-semibold text-[#1B8754] hover:underline"
              >
                Live monitor
              </Link>
            </div>

            {attentionItems.length === 0 ? (
              <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#DCF6E8]/60 p-4 text-sm text-[#065F46]">
                <CheckCircle2 size={20} className="shrink-0 text-[#1B8754]" />
                <span>Everything is on track — no urgent escalations or missed visits right now.</span>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {attentionItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold ${item.badgeBg}`}
                      >
                        {item.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">{item.subtitle}</p>
                      </div>
                    </div>
                    <Link
                      href={item.href}
                      className="inline-flex h-8 shrink-0 items-center rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:border-emerald-400 hover:bg-[#DCF6E8]/50 hover:text-[#146C43]"
                    >
                      {item.ctaLabel}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 7-Day Activity Bar Chart */}
          <WeeklyDeliveryChart points={dailyChartPoints} />

          {/* People Supported Preview */}
          {!isCareWorker && recentClients.length > 0 && (
            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">People</h2>
                <Link
                  href="/clients"
                  className="text-xs font-semibold text-[#1B8754] hover:underline"
                >
                  View all {activeClients}
                </Link>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {recentClients.map((client) => {
                  const hasOverdueReview = client.carePlans.length > 0;
                  return (
                    <Link
                      key={client.id}
                      href={`/clients/${client.id}`}
                      className="flex items-center justify-between gap-3 py-3 transition hover:bg-slate-50/70 first:pt-1 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ${getAvatarTone(client.id)}`}
                        >
                          {getInitials(client.firstName, client.lastName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {client.preferredName || client.firstName} {client.lastName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {[client.addressLine1, client.city, client.postcode]
                              .filter(Boolean)
                              .join(", ") || "Address not set"}
                          </p>
                        </div>
                      </div>
                      {hasOverdueReview ? (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Review overdue
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-slate-400">
                          Updated{" "}
                          {client.updatedAt.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Today Multi-Segment Progress + Status Donut + Quick Shortcuts */}
        <div className="space-y-6 lg:col-span-5">
          {/* Today Progress Card */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Today</h2>
              <Link
                href="/rota"
                className="text-xs font-semibold text-[#1B8754] hover:underline"
              >
                Open roster
              </Link>
            </div>

            <div className="mt-5 space-y-6">
              {/* Visits progress */}
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-sm text-slate-600">
                    <span className="text-2xl font-bold text-slate-900">{visitsTotalToday}</span>{" "}
                    visits
                  </p>
                  <span className="text-xs font-medium text-slate-500">
                    {visitsCompletedToday} completed
                  </span>
                </div>
                <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  {visitsCompletedToday > 0 && (
                    <div style={{ width: `${vCompPct}%` }} className="bg-[#1B8754]" />
                  )}
                  {visitsInProgressToday > 0 && (
                    <div style={{ width: `${vProgPct}%` }} className="bg-[#F59E0B]" />
                  )}
                  {visitsMissedToday > 0 && (
                    <div style={{ width: `${vMissPct}%` }} className="bg-[#E11D48]" />
                  )}
                  {visitsScheduledToday > 0 && (
                    <div style={{ width: `${vSchedPct}%` }} className="bg-[#7DD3FC]" />
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-[#1B8754]" /> Completed {visitsCompletedToday}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-[#F59E0B]" /> In progress {visitsInProgressToday}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-[#E11D48]" /> Missed {visitsMissedToday}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-[#7DD3FC]" /> Still to come {visitsScheduledToday}
                  </span>
                </div>
              </div>

              {/* Medications / eMAR progress */}
              {!isCareWorker && (
                <div>
                  <div className="flex items-baseline justify-between">
                    <p className="text-sm text-slate-600">
                      <span className="text-2xl font-bold text-slate-900">
                        {activeMedicationsCount}
                      </span>{" "}
                      medications active
                    </p>
                    <Link
                      href="/medications"
                      className="text-xs font-medium text-[#1B8754] hover:underline"
                    >
                      {todaysMarRecords.length} logged
                    </Link>
                  </div>
                  <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {marGiven > 0 && (
                      <div style={{ width: `${mGivenPct}%` }} className="bg-[#10B981]" />
                    )}
                    {marPending > 0 && (
                      <div style={{ width: `${mPendPct}%` }} className="bg-[#C4B5FD]" />
                    )}
                    {marMissedOrRefused > 0 && (
                      <div style={{ width: `${mMissPct}%` }} className="bg-[#F43F5E]" />
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-full bg-[#10B981]" /> Given {marGiven}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-full bg-[#C4B5FD]" /> Pending {marPending}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-full bg-[#F43F5E]" /> Refused/Omitted {marMissedOrRefused}
                    </span>
                  </div>
                </div>
              )}

              {/* Staff on duty */}
              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-sm text-slate-600">
                    <span className="text-2xl font-bold text-slate-900">
                      {staffOnDutyIds.size}
                    </span>{" "}
                    staff on duty
                  </p>
                  <span className="text-xs text-slate-500">
                    {staffOnLeaveToday > 0 ? `${staffOnLeaveToday} on leave` : "Full roster"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-amber-300" /> Morning {morningStaff.size}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-[#1B8754]" /> Afternoon {afternoonStaff.size}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-indigo-900" /> Evening {eveningStaff.size}
                  </span>
                </div>
              </div>

              {/* Care Logs */}
              {!isCareWorker && (
                <div className="flex items-baseline justify-between border-t border-slate-100 pt-4">
                  <p className="text-sm text-slate-600">
                    <span className="text-2xl font-bold text-slate-900">
                      {todaysCareNotesCount}
                    </span>{" "}
                    care logs
                  </p>
                  <span className="text-xs text-slate-500">
                    {todaysCareNotesCount > 0 ? "Recorded today" : "None written yet"}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Visit Mix Donut Chart */}
          <StatusDonutChart
            completed={visitsCompletedToday}
            inProgress={visitsInProgressToday}
            scheduled={visitsScheduledToday}
            missed={visitsMissedToday}
          />

          {/* Colourful Quick Access Tiles */}
          <section className="grid grid-cols-2 gap-3">
            <Link
              href="/medications"
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-[#DCF6E8]/60 p-3.5 text-xs font-semibold text-[#065F46] transition hover:bg-[#DCF6E8]"
            >
              <Pill size={16} aria-hidden="true" />
              eMAR &amp; Meds
            </Link>
            <Link
              href="/care-plans"
              className="flex items-center gap-2.5 rounded-2xl border border-sky-200/80 bg-[#DCF0FE]/60 p-3.5 text-xs font-semibold text-[#0C4A6E] transition hover:bg-[#DCF0FE]"
            >
              <ClipboardList size={16} aria-hidden="true" />
              Care plans
            </Link>
            {isManagerial && (
              <Link
                href="/reports"
                className="flex items-center gap-2.5 rounded-2xl border border-violet-200/80 bg-[#ECE6FE]/60 p-3.5 text-xs font-semibold text-[#4C1D95] transition hover:bg-[#ECE6FE]"
              >
                <AlertTriangle size={16} aria-hidden="true" />
                CQC &amp; Payroll
              </Link>
            )}
            <Link
              href="/staff"
              className="flex items-center gap-2.5 rounded-2xl border border-amber-200/80 bg-[#FEF3C7]/70 p-3.5 text-xs font-semibold text-amber-900 transition hover:bg-[#FEF3C7]"
            >
              <Palmtree size={16} aria-hidden="true" />
              Staff &amp; leave
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
