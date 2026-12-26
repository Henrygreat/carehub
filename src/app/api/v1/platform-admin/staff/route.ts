import { randomBytes } from "node:crypto";
import { EmploymentType, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import {
  createPlatformAuditLog,
  getClientIp,
  getUserAgent,
  resolvePlatformAdminContext,
} from "@/lib/platform-admin";

const ORG_ROLES = ["ORG_ADMIN", "MANAGER", "COORDINATOR", "CARE_WORKER"] as const;

const createPlatformStaffSchema = z
  .object({
    name: z.string().trim().min(2, "Full name is required (at least 2 characters).").max(120),
    email: z.string().trim().email("Please enter a valid email address.").max(190),
    password: z
      .string()
      .optional()
      .refine((v) => !v || v.length >= 10, {
        message: "Password must be at least 10 characters (or leave blank to auto-generate).",
      }),
    accessLevel: z.enum(["PLATFORM_ONLY", "ORGANISATION", "BOTH"]),
    organisationId: z.string().uuid().optional().or(z.literal("")),
    role: z.enum(ORG_ROLES).optional(),
    branchId: z.string().uuid().optional().or(z.literal("")),
    branchRole: z.string().trim().max(80).optional().or(z.literal("")),
    createStaffProfile: z.boolean().optional().default(true),
    jobTitle: z.string().trim().max(100).optional().or(z.literal("")),
    phone: z.string().trim().max(40).optional().or(z.literal("")),
    employeeNumber: z.string().trim().max(40).optional().or(z.literal("")),
    employmentType: z.nativeEnum(EmploymentType).optional().default("FULL_TIME"),
    contractedWeeklyHours: z.coerce.number().min(0).max(80).optional().default(37.5),
  })
  .superRefine((data, ctx) => {
    if (data.accessLevel !== "PLATFORM_ONLY") {
      if (!data.organisationId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["organisationId"],
          message: "Select an organisation for organisation-level access.",
        });
      }
      if (!data.role) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["role"],
          message: "Select a role for this organisation.",
        });
      }
    }
  });

function generateTemporaryPassword(): string {
  const bytes = randomBytes(12).toString("base64url");
  return `Ec!${bytes.slice(0, 11)}9`;
}

function defaultJobTitleForRole(role: (typeof ORG_ROLES)[number]): string {
  switch (role) {
    case "ORG_ADMIN":
      return "Account Owner / Director";
    case "MANAGER":
      return "Registered Care Manager";
    case "COORDINATOR":
      return "Care Coordinator";
    case "CARE_WORKER":
      return "Care Worker";
  }
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "-" };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

/**
 * GET /api/v1/platform-admin/staff
 * List platform admins and organisation staff across all organisations.
 */
export async function GET(request: Request) {
  try {
    await resolvePlatformAdminContext();

    const url = new URL(request.url);
    const search = url.searchParams.get("q")?.trim() ?? "";
    const level = url.searchParams.get("level") ?? "all";
    const roleFilter = url.searchParams.get("role") ?? "";
    const organisationId = url.searchParams.get("organisationId") ?? "";

    const users = await db.user.findMany({
      where: {
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(level === "platform" ? { isPlatformAdmin: true } : {}),
        ...(level === "organisation" ? { isPlatformAdmin: false } : {}),
        ...(organisationId || roleFilter
          ? {
              memberships: {
                some: {
                  ...(organisationId ? { organisationId } : {}),
                  ...(roleFilter && Object.values(Role).includes(roleFilter as Role)
                    ? { role: roleFilter as Role }
                    : {}),
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        isPlatformAdmin: true,
        disabledAt: true,
        createdAt: true,
        memberships: {
          select: {
            id: true,
            organisationId: true,
            role: true,
            active: true,
            createdAt: true,
            organisation: {
              select: { id: true, name: true, slug: true, status: true },
            },
            staffProfiles: {
              select: {
                id: true,
                employeeNumber: true,
                jobTitle: true,
                phone: true,
                employmentStatus: true,
                employmentType: true,
                contractedWeeklyHours: true,
                branchAssignments: {
                  where: { endDate: null },
                  select: {
                    id: true,
                    isPrimary: true,
                    role: true,
                    branch: { select: { id: true, name: true, code: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ isPlatformAdmin: "desc" }, { createdAt: "desc" }],
      take: 250,
    });

    const organisations = await db.organisation.findMany({
      where: { status: { in: ["ACTIVE", "PENDING"] } },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        branches: {
          where: { status: "ACTIVE" },
          select: { id: true, name: true, code: true, isHeadOffice: true },
          orderBy: [{ isHeadOffice: "desc" }, { name: "asc" }],
        },
      },
      orderBy: { name: "asc" },
    });

    return privateJson({
      data: users.map((u) => ({
        ...u,
        memberships: u.memberships.map((m) => ({
          ...m,
          staffProfiles: m.staffProfiles.map((sp) => ({
            ...sp,
            contractedWeeklyHours: Number(sp.contractedWeeklyHours),
          })),
        })),
      })),
      organisations,
    });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * POST /api/v1/platform-admin/staff
 * Provision a new or existing user at Platform level, Organisation level, or both,
 * with configurable role, optional staff profile, and optional branch assignment.
 */
export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolvePlatformAdminContext();
    const parsed = createPlatformStaffSchema.safeParse(await request.json());
    if (!parsed.success) {
      return validationError(parsed.error.flatten());
    }

    const input = parsed.data;
    const normalizedEmail = input.email.toLowerCase();
    const grantPlatformAdmin = input.accessLevel === "PLATFORM_ONLY" || input.accessLevel === "BOTH";
    const assignOrg = input.accessLevel !== "PLATFORM_ONLY";

    // Validate organisation and branch if assigning to an organisation
    let targetOrg: { id: string; name: string } | null = null;
    if (assignOrg && input.organisationId) {
      targetOrg = await db.organisation.findUnique({
        where: { id: input.organisationId },
        select: { id: true, name: true },
      });
      if (!targetOrg) {
        return validationError({
          fieldErrors: { organisationId: ["Selected organisation was not found."] },
        });
      }
      if (input.branchId) {
        const branch = await db.branch.findFirst({
          where: { id: input.branchId, organisationId: targetOrg.id },
          select: { id: true },
        });
        if (!branch) {
          return validationError({
            fieldErrors: { branchId: ["Selected branch does not belong to that organisation."] },
          });
        }
      }
    }

    const existingUser = await db.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, name: true, email: true, isPlatformAdmin: true, disabledAt: true },
    });

    let generatedPassword: string | null = null;
    let passwordHash: string | null = null;
    if (!existingUser) {
      const rawPassword = input.password?.trim() || generateTemporaryPassword();
      if (!input.password?.trim()) {
        generatedPassword = rawPassword;
      }
      passwordHash = await hashPassword(rawPassword);
    }

    const result = await db.$transaction(async (tx) => {
      const user = existingUser
        ? await tx.user.update({
            where: { id: existingUser.id },
            data: {
              ...(grantPlatformAdmin ? { isPlatformAdmin: true } : {}),
              disabledAt: null,
            },
            select: { id: true, name: true, email: true, isPlatformAdmin: true },
          })
        : await tx.user.create({
            data: {
              name: input.name,
              email: normalizedEmail,
              passwordHash: passwordHash!,
              emailVerified: new Date(),
              isPlatformAdmin: grantPlatformAdmin,
            },
            select: { id: true, name: true, email: true, isPlatformAdmin: true },
          });

      let membership: { id: string; role: Role; organisationId: string } | null = null;
      let staffProfileId: string | null = null;

      if (assignOrg && targetOrg && input.role) {
        membership = await tx.membership.upsert({
          where: {
            userId_organisationId: {
              userId: user.id,
              organisationId: targetOrg.id,
            },
          },
          update: {
            role: input.role,
            active: true,
          },
          create: {
            userId: user.id,
            organisationId: targetOrg.id,
            role: input.role,
            active: true,
          },
          select: { id: true, role: true, organisationId: true },
        });

        if (input.createStaffProfile) {
          const existingProfile = await tx.staffProfile.findUnique({
            where: {
              membershipUserId_organisationId: {
                membershipUserId: user.id,
                organisationId: targetOrg.id,
              },
            },
            select: { id: true },
          });

          const today = new Date();
          const startDate = new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
          );

          if (existingProfile) {
            staffProfileId = existingProfile.id;
            await tx.staffProfile.update({
              where: { id: existingProfile.id },
              data: {
                ...(input.jobTitle ? { jobTitle: input.jobTitle } : {}),
                ...(input.phone ? { phone: input.phone } : {}),
                employmentStatus: "ACTIVE",
              },
            });
          } else {
            const { firstName, lastName } = splitName(user.name);
            const empNumber =
              input.employeeNumber?.trim() ||
              `STF-${randomBytes(3).toString("hex").toUpperCase()}`;
            const jobTitle = input.jobTitle?.trim() || defaultJobTitleForRole(input.role);

            const createdProfile = await tx.staffProfile.create({
              data: {
                organisationId: targetOrg.id,
                membershipUserId: user.id,
                employeeNumber: empNumber,
                firstName,
                lastName,
                email: user.email,
                phone: input.phone?.trim() || null,
                employmentStatus: "ACTIVE",
                employmentType: input.employmentType,
                jobTitle,
                startDate,
                contractedWeeklyHours: input.contractedWeeklyHours,
              },
              select: { id: true },
            });
            staffProfileId = createdProfile.id;

            await tx.employmentRecord.create({
              data: {
                organisationId: targetOrg.id,
                staffProfileId: createdProfile.id,
                title: jobTitle,
                employmentType: input.employmentType,
                startDate,
                weeklyHours: input.contractedWeeklyHours,
              },
            });
          }

          if (staffProfileId && input.branchId) {
            await tx.branchAssignment.upsert({
              where: {
                branchId_staffProfileId: {
                  branchId: input.branchId,
                  staffProfileId,
                },
              },
              update: {
                isPrimary: true,
                role: input.branchRole?.trim() || null,
                endDate: null,
              },
              create: {
                branchId: input.branchId,
                staffProfileId,
                organisationId: targetOrg.id,
                isPrimary: true,
                role: input.branchRole?.trim() || null,
                startDate,
              },
            });
          }
        }
      }

      return { user, membership, staffProfileId };
    });

    await createPlatformAuditLog(context, "platform.staff.provisioned", {
      entityType: "User",
      entityId: result.user.id,
      targetOrgId: targetOrg?.id,
      metadata: {
        email: result.user.email,
        accessLevel: input.accessLevel,
        isPlatformAdmin: result.user.isPlatformAdmin,
        organisationName: targetOrg?.name ?? null,
        role: result.membership?.role ?? null,
        staffProfileCreated: Boolean(result.staffProfileId),
        reusedExistingUser: Boolean(existingUser),
      },
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
    });

    return privateJson(
      {
        data: result.user,
        reusedExistingUser: Boolean(existingUser),
        temporaryPassword: generatedPassword,
      },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
