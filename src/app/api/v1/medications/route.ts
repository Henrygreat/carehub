import { NextResponse } from "next/server";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { assertPermission } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveTenantContext } from "@/lib/tenant";
import { clientMedicationSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "visits:read");

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const includeInactive = searchParams.get("includeInactive") === "true";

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
          { error: "You do not have access to this client's medications." },
          { status: 403 }
        );
      }
    }

    const medications = await db.clientMedication.findMany({
      where: {
        organisationId: context.organisation.id,
        ...(includeInactive ? {} : { isActive: true }),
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
            preferredName: true,
            clientReference: true,
            allergies: true,
          },
        },
        administrations: {
          take: 3,
          orderBy: { administeredAt: "desc" },
          select: {
            id: true,
            status: true,
            doseGiven: true,
            administeredAt: true,
            administeredBy: {
              select: { user: { select: { name: true } } },
            },
            witnessedBy: {
              select: { user: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: [{ client: { lastName: "asc" } }, { name: "asc" }],
    });

    return privateJson({ data: medications });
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
    assertPermission(context.membership, "clients:update");

    const body = await request.json();
    const parsed = clientMedicationSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error.flatten());

    const input = parsed.data;

    const client = await db.client.findUnique({
      where: {
        id: input.clientId,
        organisationId: context.organisation.id,
      },
      select: { id: true },
    });

    if (!client) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }

    const medication = await db.$transaction(async (transaction) => {
      const created = await transaction.clientMedication.create({
        data: {
          organisationId: context.organisation.id,
          clientId: input.clientId,
          name: input.name,
          dosage: input.dosage,
          route: input.route,
          scheduleTimes: input.scheduleTimes,
          instructions: input.instructions ?? null,
          isPrn: input.isPrn,
          prnProtocol: input.prnProtocol ?? null,
          isControlledDrug: input.isControlledDrug,
          stockCount: input.stockCount ?? null,
          prescriber: input.prescriber ?? null,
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
        },
      });

      await transaction.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "medication.created",
          entityType: "ClientMedication",
          entityId: created.id,
          metadata: {
            clientId: input.clientId,
            name: input.name,
            isControlledDrug: input.isControlledDrug,
          },
        },
      });

      return created;
    });

    return privateJson({ data: medication }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
