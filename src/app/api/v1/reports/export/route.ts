import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";

const ALLOWED_ROLES = new Set(["ORG_ADMIN", "MANAGER", "COORDINATOR"]);
const MAX_RANGE_DAYS = 366;

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Prevent CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

function formatUtcTime(date: Date): string {
  return `${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

export async function GET(request: Request) {
  try {
    const context = await resolveTenantContext();
    if (!ALLOWED_ROLES.has(context.membership.role)) {
      return NextResponse.json(
        { error: "You do not have permission to export reports." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") ?? "timesheets";
    const startParam = searchParams.get("startDate");
    const endParam = searchParams.get("endDate");

    if (type === "audit" && !["ORG_ADMIN", "MANAGER"].includes(context.membership.role)) {
      return NextResponse.json(
        { error: "Only Organisation Admins and Managers can export audit logs." },
        { status: 403 }
      );
    }

    const now = new Date();
    const defaultStart = new Date(now);
    defaultStart.setUTCDate(defaultStart.getUTCDate() - 30);

    const startDate = startParam ? new Date(`${startParam}T00:00:00.000Z`) : defaultStart;
    const endDate = endParam ? new Date(`${endParam}T23:59:59.999Z`) : now;

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return NextResponse.json({ error: "Invalid startDate or endDate." }, { status: 400 });
    }

    const diffDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays < 0 || diffDays > MAX_RANGE_DAYS) {
      return NextResponse.json(
        { error: `Export date range must be between 0 and ${MAX_RANGE_DAYS} days.` },
        { status: 400 }
      );
    }

    const orgId = context.organisation.id;
    let csv = "";

    if (type === "timesheets" || type === "visits") {
      const visits = await db.careVisit.findMany({
        where: {
          organisationId: orgId,
          scheduledDate: { gte: startDate, lte: endDate },
        },
        include: {
          client: { select: { clientReference: true, firstName: true, lastName: true, postcode: true } },
          staffProfile: { select: { employeeNumber: true, firstName: true, lastName: true } },
        },
        orderBy: [{ scheduledDate: "asc" }, { scheduledStart: "asc" }],
      });

      if (type === "timesheets") {
        // Aggregate payroll hours per staff member
        const byStaff = new Map<
          string,
          {
            employeeNumber: string;
            name: string;
            completedVisits: number;
            scheduledMinutes: number;
            actualMinutes: number;
            varianceMinutes: number;
          }
        >();

        for (const v of visits) {
          if (!v.staffProfile) continue;
          const key = v.staffProfileId ?? v.staffProfile.employeeNumber;
          const entry = byStaff.get(key) ?? {
            employeeNumber: v.staffProfile.employeeNumber,
            name: `${v.staffProfile.firstName} ${v.staffProfile.lastName}`,
            completedVisits: 0,
            scheduledMinutes: 0,
            actualMinutes: 0,
            varianceMinutes: 0,
          };

          const sStart = v.scheduledStart.getUTCHours() * 60 + v.scheduledStart.getUTCMinutes();
          let sEnd = v.scheduledEnd.getUTCHours() * 60 + v.scheduledEnd.getUTCMinutes();
          if (sEnd <= sStart) sEnd += 24 * 60;
          const schedMins = sEnd - sStart;

          if (v.status === "COMPLETED") {
            entry.completedVisits += 1;
            entry.scheduledMinutes += schedMins;
            const actMins =
              v.actualStart && v.actualEnd
                ? Math.max(0, Math.round((v.actualEnd.getTime() - v.actualStart.getTime()) / 60000))
                : schedMins;
            entry.actualMinutes += actMins;
            entry.varianceMinutes += actMins - schedMins;
          }
          byStaff.set(key, entry);
        }

        csv = toCsv(
          [
            "Employee Number",
            "Staff Name",
            "Completed Visits",
            "Scheduled Hours",
            "Actual ECM Hours",
            "Variance Minutes",
          ],
          Array.from(byStaff.values()).map((row) => [
            row.employeeNumber,
            row.name,
            row.completedVisits,
            (row.scheduledMinutes / 60).toFixed(2),
            (row.actualMinutes / 60).toFixed(2),
            row.varianceMinutes,
          ])
        );
      } else {
        csv = toCsv(
          [
            "Visit Date",
            "Scheduled Start",
            "Scheduled End",
            "Status",
            "Client Ref",
            "Client Name",
            "Postcode",
            "Carer",
            "Actual Check-In",
            "Actual Check-Out",
            "ECM Variance (min)",
            "Check-In GPS",
            "Check-Out GPS",
          ],
          visits.map((v) => [
            v.scheduledDate.toISOString().split("T")[0],
            formatUtcTime(v.scheduledStart),
            formatUtcTime(v.scheduledEnd),
            v.status,
            v.client.clientReference,
            `${v.client.firstName} ${v.client.lastName}`,
            v.client.postcode ?? "",
            v.staffProfile ? `${v.staffProfile.firstName} ${v.staffProfile.lastName}` : "Unassigned",
            v.actualStart ? v.actualStart.toISOString() : "",
            v.actualEnd ? v.actualEnd.toISOString() : "",
            v.ecmVarianceMinutes ?? "",
            v.checkInLat != null && v.checkInLng != null ? `${v.checkInLat},${v.checkInLng}` : "",
            v.checkOutLat != null && v.checkOutLng != null ? `${v.checkOutLat},${v.checkOutLng}` : "",
          ])
        );
      }
    } else if (type === "emar") {
      const records = await db.medicationAdministration.findMany({
        where: {
          organisationId: orgId,
          administeredAt: { gte: startDate, lte: endDate },
        },
        include: {
          client: { select: { clientReference: true, firstName: true, lastName: true } },
          medication: { select: { name: true, dosage: true, route: true, isControlledDrug: true } },
          administeredBy: { select: { user: { select: { name: true } } } },
          witnessedBy: { select: { user: { select: { name: true } } } },
        },
        orderBy: { administeredAt: "desc" },
      });

      csv = toCsv(
        [
          "Administered At",
          "Client Ref",
          "Client Name",
          "Medication",
          "Dosage",
          "Route",
          "Controlled Drug",
          "Status",
          "Dose Given",
          "Administered By",
          "Witnessed By",
          "PRN Reason",
          "Outcome Notes",
        ],
        records.map((r) => [
          r.administeredAt.toISOString(),
          r.client.clientReference,
          `${r.client.firstName} ${r.client.lastName}`,
          r.medication.name,
          r.medication.dosage,
          r.medication.route,
          r.medication.isControlledDrug ? "Yes" : "No",
          r.status,
          r.doseGiven ?? "",
          r.administeredBy.user.name,
          r.witnessedBy?.user.name ?? "",
          r.prnReason ?? "",
          r.outcomeNotes ?? "",
        ])
      );
    } else if (type === "incidents") {
      const incidents = await db.incident.findMany({
        where: {
          organisationId: orgId,
          occurredAt: { gte: startDate, lte: endDate },
        },
        include: {
          client: { select: { clientReference: true, firstName: true, lastName: true } },
          reportedBy: { select: { user: { select: { name: true } } } },
          reviewer: { select: { user: { select: { name: true } } } },
        },
        orderBy: { occurredAt: "desc" },
      });

      csv = toCsv(
        [
          "Reference",
          "Occurred At",
          "Category",
          "Severity",
          "Status",
          "Client",
          "Reported By",
          "Reviewed By",
          "Safeguarding Referred",
          "CQC Notifiable",
          "RIDDOR Reportable",
          "Body Map Markers",
          "Description",
          "Resolution Notes",
        ],
        incidents.map((i) => [
          i.incidentReference,
          i.occurredAt.toISOString(),
          i.category,
          i.severity,
          i.status,
          i.client ? `${i.client.firstName} ${i.client.lastName} (${i.client.clientReference})` : "",
          i.reportedBy.user.name,
          i.reviewer?.user.name ?? "",
          i.safeguardingReferred ? "Yes" : "No",
          i.cqcNotifiable ? "Yes" : "No",
          i.riddorReportable ? "Yes" : "No",
          Array.isArray(i.bodyMapMarkers) ? i.bodyMapMarkers.length : 0,
          i.description,
          i.resolutionNotes ?? "",
        ])
      );
    } else if (type === "audit") {
      const logs = await db.auditLog.findMany({
        where: {
          organisationId: orgId,
          createdAt: { gte: startDate, lte: endDate },
        },
        orderBy: { createdAt: "desc" },
        take: 5000,
      });

      const actorIds = Array.from(
        new Set(logs.map((l) => l.actorUserId).filter((id): id is string => Boolean(id)))
      );
      const actors = actorIds.length
        ? await db.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, name: true, email: true },
          })
        : [];
      const actorMap = new Map(actors.map((a) => [a.id, a]));

      csv = toCsv(
        ["Timestamp", "Action", "Entity Type", "Entity ID", "Actor Name", "Actor Email", "Metadata"],
        logs.map((l) => {
          const actor = l.actorUserId ? actorMap.get(l.actorUserId) : undefined;
          return [
            l.createdAt.toISOString(),
            l.action,
            l.entityType,
            l.entityId ?? "",
            actor?.name ?? "System",
            actor?.email ?? "",
            l.metadata ? JSON.stringify(l.metadata) : "",
          ];
        })
      );
    } else {
      return NextResponse.json({ error: "Unsupported report type." }, { status: 400 });
    }

    await db.auditLog.create({
      data: {
        organisationId: orgId,
        actorUserId: context.userId,
        actorMembershipId: context.membership.id,
        action: "report.exported",
        entityType: "Report",
        metadata: {
          type,
          startDate: startDate.toISOString().split("T")[0],
          endDate: endDate.toISOString().split("T")[0],
        },
      },
    });

    const filename = `encare-${type}-${startDate.toISOString().split("T")[0]}-to-${endDate.toISOString().split("T")[0]}.csv`;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
