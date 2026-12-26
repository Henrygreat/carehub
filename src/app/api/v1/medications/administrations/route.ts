import { NextResponse } from "next/server";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { medicationAdministrationSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "visits:read");

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const dateParam = searchParams.get("date");

    const targetDate = dateParam ? new Date(`${dateParam}T00:00:00.000Z`) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

    let allowedClientIds: string[] | null = null;
    if (context.membership.role === "CARE_WORKER") {
      const staffProfile = await db.staffProfile.findFirst({
        where: {
          membershipUserId: context.userId,
          organisationId: context.organisation.id,
        },
        select: { id: true },
      });
      if (!staffProfile) {
        return privateJson({ data: [] });
      }
      const assigned = await db.careVisit.findMany({
        where: {
          organisationId: context.organisation.id,
          staffProfileId: staffProfile.id,
        },
        select: { clientId: true },
        distinct: ["clientId"],
      });
      allowedClientIds = assigned.map((v) => v.clientId);
      if (allowedClientIds.length === 0) {
        return privateJson({ data: [] });
      }
      if (clientId && !allowedClientIds.includes(clientId)) {
        return NextResponse.json(
          { error: "You do not have access to this client's MAR records." },
          { status: 403 }
        );
      }
    }

    const records = await db.medicationAdministration.findMany({
      where: {
        organisationId: context.organisation.id,
        administeredAt: { gte: startOfDay, lt: endOfDay },
        ...(clientId
          ? { clientId }
          : allowedClientIds
            ? { clientId: { in: allowedClientIds } }
            : {}),
      },
      include: {
        client: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            clientReference: true,
          },
        },
        medication: {
          select: {
            id: true,
            name: true,
            dosage: true,
            route: true,
            isControlledDrug: true,
            isPrn: true,
          },
        },
        administeredBy: {
          select: { user: { select: { name: true } } },
        },
        witnessedBy: {
          select: { user: { select: { name: true } } },
        },
      },
      orderBy: { administeredAt: "desc" },
    });

    return privateJson({ data: records });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "attendance:record");

    const body = await request.json();
    const parsed = medicationAdministrationSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error.flatten());

    const input = parsed.data;

    const medication = await db.clientMedication.findFirst({
      where: {
        id: input.medicationId,
        organisationId: context.organisation.id,
        isActive: true,
      },
      select: {
        id: true,
        clientId: true,
        name: true,
        dosage: true,
        isControlledDrug: true,
        isPrn: true,
        stockCount: true,
      },
    });

    if (!medication) {
      return NextResponse.json({ error: "Active medication not found." }, { status: 404 });
    }

    // Care workers must be assigned to the client
    if (context.membership.role === "CARE_WORKER") {
      const staffProfile = await db.staffProfile.findFirst({
        where: {
          membershipUserId: context.userId,
          organisationId: context.organisation.id,
        },
        select: { id: true },
      });
      if (!staffProfile) {
        return NextResponse.json({ error: "Staff profile required." }, { status: 403 });
      }
      const hasAssignment = await db.careVisit.findFirst({
        where: {
          organisationId: context.organisation.id,
          staffProfileId: staffProfile.id,
          clientId: medication.clientId,
        },
        select: { id: true },
      });
      if (!hasAssignment) {
        return NextResponse.json(
          { error: "You can only record MAR entries for assigned clients." },
          { status: 403 }
        );
      }
    }

    // Controlled Drug dual-witness safety check
    if (medication.isControlledDrug && input.status === "GIVEN") {
      if (!input.witnessedById) {
        return NextResponse.json(
          { error: "A second staff witness is required when administering a Controlled Drug." },
          { status: 400 }
        );
      }
      if (input.witnessedById === context.membership.id) {
        return NextResponse.json(
          { error: "The witness must be a different staff member." },
          { status: 400 }
        );
      }
      const witness = await db.membership.findFirst({
        where: {
          id: input.witnessedById,
          organisationId: context.organisation.id,
          active: true,
        },
        select: { id: true },
      });
      if (!witness) {
        return NextResponse.json({ error: "Selected witness is not an active staff member." }, { status: 400 });
      }
    }

    // Verify optional visitId belongs to org and same client
    if (input.visitId) {
      const visit = await db.careVisit.findFirst({
        where: {
          id: input.visitId,
          organisationId: context.organisation.id,
          clientId: medication.clientId,
        },
        select: { id: true },
      });
      if (!visit) {
        return NextResponse.json({ error: "Related visit not found for this client." }, { status: 404 });
      }
    }

    const administeredAt = input.administeredAt ?? new Date();

    const record = await db.$transaction(async (transaction) => {
      const created = await transaction.medicationAdministration.create({
        data: {
          organisationId: context.organisation.id,
          clientId: medication.clientId,
          medicationId: medication.id,
          visitId: input.visitId ?? null,
          administeredById: context.membership.id,
          witnessedById: input.witnessedById ?? null,
          status: input.status,
          doseGiven: input.doseGiven ?? medication.dosage,
          prnReason: input.prnReason ?? null,
          outcomeNotes: input.outcomeNotes ?? null,
          administeredAt,
        },
      });

      if (
        input.status === "GIVEN" &&
        medication.stockCount !== null &&
        medication.stockCount > 0
      ) {
        await transaction.clientMedication.update({
          where: { id: medication.id },
          data: { stockCount: { decrement: 1 } },
        });
      }

      await transaction.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "medication.administered",
          entityType: "MedicationAdministration",
          entityId: created.id,
          metadata: {
            medicationId: medication.id,
            clientId: medication.clientId,
            status: input.status,
            isControlledDrug: medication.isControlledDrug,
            witnessedById: input.witnessedById ?? null,
          },
        },
      });

      return created;
    });

    return privateJson({ data: record }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
