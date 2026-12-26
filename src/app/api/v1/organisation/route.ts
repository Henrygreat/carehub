import { NextResponse } from "next/server";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/permissions";
import { resolveTenantContext } from "@/lib/tenant";
import { organisationExtendedSchema } from "@/lib/validation";

const orgSelect = {
  id: true,
  name: true,
  slug: true,
  brandName: true,
  brandColour: true,
  tradingName: true,
  companyRegistrationNo: true,
  contactEmail: true,
  contactPhone: true,
  registeredAddressLine1: true,
  registeredAddressLine2: true,
  registeredCity: true,
  registeredPostcode: true,
  registeredCountry: true,
  operatingAddressLine1: true,
  operatingAddressLine2: true,
  operatingCity: true,
  operatingPostcode: true,
  operatingCountry: true,
  cqcProviderId: true,
  cqcProviderName: true,
  cqcRegisteredManager: true,
  timezone: true,
  status: true,
} as const;

export async function GET() {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "organisation:read");
    const organisation = await db.organisation.findUnique({
      where: { id: context.organisation.id },
      select: orgSelect,
    });
    return privateJson({ data: organisation });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const context = await resolveTenantContext();
    assertPermission(context.membership, "organisation:update");
    const parsed = organisationExtendedSchema.partial().safeParse(await request.json());
    if (!parsed.success) return validationError(parsed.error.flatten());

    const updated = await db.$transaction(async (transaction) => {
      const organisation = await transaction.organisation.update({
        where: { id: context.organisation.id },
        data: parsed.data,
        select: orgSelect,
      });

      // Automatically mark onboarding profile step completed if onboarding record exists
      const existingOnboarding = await transaction.organisationOnboarding.findUnique({
        where: { organisationId: context.organisation.id },
        select: { completedSteps: true, status: true },
      });
      if (existingOnboarding && existingOnboarding.status !== "ACTIVE") {
        const nextSteps = Array.from(
          new Set([...existingOnboarding.completedSteps, 0])
        );
        await transaction.organisationOnboarding.update({
          where: { organisationId: context.organisation.id },
          data: {
            profileCompleted: true,
            status: "IN_PROGRESS",
            completedSteps: nextSteps,
            lastStepAt: new Date(),
          },
        });
      }

      await transaction.auditLog.create({
        data: {
          organisationId: context.organisation.id,
          actorUserId: context.userId,
          actorMembershipId: context.membership.id,
          action: "organisation.updated",
          entityType: "Organisation",
          entityId: organisation.id,
          metadata: { fields: Object.keys(parsed.data) },
        },
      });
      return organisation;
    });
    return NextResponse.json({ data: updated });
  } catch (error) {
    return jsonError(error);
  }
}
