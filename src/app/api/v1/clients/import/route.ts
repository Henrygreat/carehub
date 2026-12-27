import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidOrigin, jsonError, privateJson, validationError } from "@/lib/api";
import { CLIENT_IMPORT_TEMPLATE_CSV, normalizeImportDate } from "@/lib/client-import";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/permissions";
import { resolveTenantContext } from "@/lib/tenant";

const MAX_IMPORT_ROWS = 500;

const importRowSchema = z.object({
  rowNumber: z.number().int().min(1).optional(),
  clientReference: z.string().trim().max(32).optional(),
  firstName: z.string().trim().min(1, "First name is required.").max(80),
  lastName: z.string().trim().min(1, "Last name is required.").max(80),
  preferredName: z.string().trim().max(80).nullable().optional(),
  dateOfBirth: z.string().trim().max(32).nullable().optional(),
  email: z
    .string()
    .trim()
    .email("Invalid email address.")
    .max(254)
    .transform((v) => v.toLowerCase())
    .nullable()
    .optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  addressLine1: z.string().trim().max(200).nullable().optional(),
  addressLine2: z.string().trim().max(200).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  postcode: z.string().trim().max(20).nullable().optional(),
  allergies: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  dnacprStatus: z.string().trim().max(80).nullable().optional(),
  keySafeHint: z.string().trim().max(200).nullable().optional(),
  careNotes: z.string().max(5000).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional().default("ACTIVE"),
  emergencyContact: z
    .object({
      name: z.string().trim().min(1).max(120),
      relationship: z.string().trim().min(1).max(60),
      phone: z.string().trim().min(1).max(32),
      email: z
        .string()
        .trim()
        .email()
        .max(254)
        .transform((v) => v.toLowerCase())
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

const bulkImportSchema = z.object({
  duplicateMode: z.enum(["skip", "update"]).default("skip"),
  rows: z
    .array(importRowSchema)
    .min(1, "Provide at least 1 client row to import.")
    .max(MAX_IMPORT_ROWS, `Maximum ${MAX_IMPORT_ROWS} clients can be imported per batch.`),
});

function generateClientReference(): string {
  return `CL-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/**
 * GET /api/v1/clients/import
 * Downloads a ready-to-use Excel/CSV template for bulk client imports.
 */
export async function GET() {
  try {
    const context = await resolveTenantContext();
    assertPermission(context.membership, "clients:create");

    return new NextResponse(`\uFEFF${CLIENT_IMPORT_TEMPLATE_CSV}`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="encare-clients-import-template.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * POST /api/v1/clients/import
 * Bulk-imports validated customer/client records into the authenticated organisation.
 */
export async function POST(request: Request) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await resolveTenantContext();
    assertPermission(context.membership, "clients:create");

    const body = await request.json();
    const parsed = bulkImportSchema.safeParse(body);
    if (!parsed.success) {
      return validationError(parsed.error.flatten());
    }

    const { duplicateMode, rows } = parsed.data;
    const organisationId = context.organisation.id;

    // Fetch existing references in this organisation once for fast duplicate checking
    const incomingRefs = rows
      .map((r) => r.clientReference?.trim())
      .filter((ref): ref is string => Boolean(ref));

    const existingClients = incomingRefs.length
      ? await db.client.findMany({
          where: {
            organisationId,
            clientReference: { in: incomingRefs },
          },
          select: { id: true, clientReference: true },
        })
      : [];

    const existingMap = new Map<string, string>(
      existingClients.map((c) => [c.clientReference.toLowerCase(), c.id]),
    );
    const seenInBatch = new Set<string>();

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const rowErrors: { rowNumber: number; message: string }[] = [];

    for (let idx = 0; idx < rows.length; idx += 1) {
      const item = rows[idx];
      const rowNumber = item.rowNumber ?? idx + 2;

      const normalizedDob = normalizeImportDate(item.dateOfBirth);
      if (normalizedDob === undefined) {
        rowErrors.push({
          rowNumber,
          message: `Invalid date of birth "${item.dateOfBirth ?? ""}".`,
        });
        continue;
      }

      const dobDate = normalizedDob ? new Date(`${normalizedDob}T00:00:00.000Z`) : null;
      const providedRef = item.clientReference?.trim() || "";
      const refKey = providedRef.toLowerCase();

      if (providedRef && seenInBatch.has(refKey)) {
        skipped += 1;
        rowErrors.push({
          rowNumber,
          message: `Duplicate client reference "${providedRef}" repeated inside the same file (skipped).`,
        });
        continue;
      }
      if (providedRef) {
        seenInBatch.add(refKey);
      }

      const existingId = providedRef ? existingMap.get(refKey) : undefined;

      try {
        if (existingId) {
          if (duplicateMode === "skip") {
            skipped += 1;
            continue;
          }

          await db.$transaction(async (tx) => {
            await tx.client.update({
              where: { id: existingId },
              data: {
                firstName: item.firstName,
                lastName: item.lastName,
                ...(item.preferredName !== undefined ? { preferredName: item.preferredName } : {}),
                ...(dobDate ? { dateOfBirth: dobDate } : {}),
                ...(item.email !== undefined ? { email: item.email } : {}),
                ...(item.phone !== undefined ? { phone: item.phone } : {}),
                ...(item.addressLine1 !== undefined ? { addressLine1: item.addressLine1 } : {}),
                ...(item.addressLine2 !== undefined ? { addressLine2: item.addressLine2 } : {}),
                ...(item.city !== undefined ? { city: item.city } : {}),
                ...(item.postcode !== undefined ? { postcode: item.postcode } : {}),
                ...(item.allergies.length > 0 ? { allergies: item.allergies } : {}),
                ...(item.dnacprStatus !== undefined ? { dnacprStatus: item.dnacprStatus } : {}),
                ...(item.keySafeHint !== undefined ? { keySafeHint: item.keySafeHint } : {}),
                ...(item.careNotes !== undefined ? { careNotes: item.careNotes } : {}),
                status: item.status,
              },
            });

            if (item.emergencyContact) {
              const hasPrimary = await tx.emergencyContact.findFirst({
                where: { clientId: existingId, isPrimary: true },
                select: { id: true },
              });
              if (hasPrimary) {
                await tx.emergencyContact.update({
                  where: { id: hasPrimary.id },
                  data: {
                    name: item.emergencyContact.name,
                    relationship: item.emergencyContact.relationship,
                    phone: item.emergencyContact.phone,
                    email: item.emergencyContact.email ?? null,
                  },
                });
              } else {
                await tx.emergencyContact.create({
                  data: {
                    clientId: existingId,
                    name: item.emergencyContact.name,
                    relationship: item.emergencyContact.relationship,
                    phone: item.emergencyContact.phone,
                    email: item.emergencyContact.email ?? null,
                    isPrimary: true,
                  },
                });
              }
            }
          });

          updated += 1;
        } else {
          const finalReference = providedRef || generateClientReference();
          const newClient = await db.$transaction(async (tx) => {
            const c = await tx.client.create({
              data: {
                organisationId,
                clientReference: finalReference,
                firstName: item.firstName,
                lastName: item.lastName,
                preferredName: item.preferredName ?? null,
                dateOfBirth: dobDate,
                email: item.email ?? null,
                phone: item.phone ?? null,
                addressLine1: item.addressLine1 ?? null,
                addressLine2: item.addressLine2 ?? null,
                city: item.city ?? null,
                postcode: item.postcode ?? null,
                allergies: item.allergies,
                dnacprStatus: item.dnacprStatus ?? null,
                keySafeHint: item.keySafeHint ?? null,
                careNotes: item.careNotes ?? null,
                status: item.status,
              },
              select: { id: true, clientReference: true },
            });

            if (item.emergencyContact) {
              await tx.emergencyContact.create({
                data: {
                  clientId: c.id,
                  name: item.emergencyContact.name,
                  relationship: item.emergencyContact.relationship,
                  phone: item.emergencyContact.phone,
                  email: item.emergencyContact.email ?? null,
                  isPrimary: true,
                },
              });
            }

            return c;
          });

          existingMap.set(newClient.clientReference.toLowerCase(), newClient.id);
          created += 1;
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message.slice(0, 140) : "Failed to save client row.";
        rowErrors.push({ rowNumber, message });
      }
    }

    await db.auditLog.create({
      data: {
        organisationId,
        actorUserId: context.userId,
        actorMembershipId: context.membership.id,
        action: "client.bulk_imported",
        entityType: "Client",
        metadata: {
          totalSubmitted: rows.length,
          created,
          updated,
          skipped,
          failed: rowErrors.length,
          duplicateMode,
        },
      },
    });

    return privateJson(
      {
        summary: {
          total: rows.length,
          created,
          updated,
          skipped,
          failed: rowErrors.length,
        },
        errors: rowErrors,
      },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
