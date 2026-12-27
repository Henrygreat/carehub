import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const model = () => ({
    create: vi.fn(),
    count: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  });
  return {
    db: {
      staffProfile: model(),
      careVisit: model(),
      clientMedication: model(),
      medicationAdministration: model(),
      membership: model(),
      auditLog: model(),
      user: model(),
      organisation: model(),
      platformAuditLog: model(),
      shift: model(),
      shiftAssignment: model(),
      $transaction: vi.fn(),
    },
    resolveTenantContext: vi.fn(),
    resolvePlatformAdminContext: vi.fn(),
  };
});

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/tenant", () => ({
  resolveTenantContext: mocks.resolveTenantContext,
  AuthenticationRequiredError: class AuthenticationRequiredError extends Error {},
  TenantAccessError: class TenantAccessError extends Error {},
}));
vi.mock("@/lib/platform-admin", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/platform-admin")>();
  return {
    ...actual,
    resolvePlatformAdminContext: mocks.resolvePlatformAdminContext,
    createPlatformAuditLog: vi.fn(),
  };
});

import { hasValidOrigin } from "@/lib/api";
import { hasPermission, PlatformAccessDeniedError } from "@/lib/permissions";
import { shiftSchema } from "@/lib/validation";
import { PUT as rescheduleRota } from "@/app/api/v1/rota/route";
import { POST as recordMar } from "@/app/api/v1/medications/administrations/route";
import { POST as markMissed } from "@/app/api/v1/visits/[id]/miss/route";
import { GET as exportReport } from "@/app/api/v1/reports/export/route";
import { POST as createPlatformStaff } from "@/app/api/v1/platform-admin/staff/route";
import { POST as importClients } from "@/app/api/v1/clients/import/route";
import { POST as startShiftRoute } from "@/app/api/v1/shifts/[id]/start/route";
import {
  autoMapHeaders,
  buildMappedClientRows,
  normalizeImportDate,
  parseTabularText,
} from "@/lib/client-import";

const ORG_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const MEMBERSHIP_ID = "22222222-2222-4222-8222-222222222222";
const VISIT_ID = "33333333-3333-4333-8333-333333333333";
const MED_ID = "44444444-4444-4444-8444-444444444444";
const CLIENT_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_ORG_STAFF_ID = "66666666-6666-4666-8666-666666666666";

function makeReq(url: string, method: string, body?: unknown, extraHeaders?: Record<string, string>) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: {
      origin: "http://localhost",
      ...(body ? { "content-type": "application/json" } : {}),
      ...extraHeaders,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe("CareHub v2 Security & Clinical Safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.APP_URL = "http://localhost";
  });

  it("keeps PLATFORM_ADMIN read-only within organisation roles", () => {
    expect(hasPermission("PLATFORM_ADMIN", "organisation:read")).toBe(true);
    expect(hasPermission("PLATFORM_ADMIN", "organisation:update")).toBe(false);
  });

  it("allows mobile Bearer requests in hasValidOrigin while rejecting cross-origin browser requests", () => {
    const mobileReq = new Request("http://localhost/api/v1/visits/my-day", {
      method: "POST",
      headers: { authorization: "Bearer test-mobile-token" },
    });
    expect(hasValidOrigin(mobileReq)).toBe(true);

    const crossOriginReq = new Request("http://localhost/api/v1/visits/my-day", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(hasValidOrigin(crossOriginReq)).toBe(false);
  });

  it("blocks cross-tenant staffProfileId IDOR on rota reschedule", async () => {
    mocks.resolveTenantContext.mockResolvedValue({
      userId: USER_ID,
      organisation: { id: ORG_A, name: "Org A" },
      membership: { id: MEMBERSHIP_ID, role: "MANAGER", organisationId: ORG_A },
    });
    mocks.db.careVisit.findFirst.mockResolvedValue({
      id: VISIT_ID,
      clientId: CLIENT_ID,
      staffProfileId: null,
      status: "SCHEDULED",
      scheduledDate: new Date("2026-05-01"),
    });
    mocks.db.staffProfile.findFirst.mockResolvedValue(null);

    const response = await rescheduleRota(
      makeReq(`/api/v1/rota?visitId=${VISIT_ID}`, "PUT", {
        scheduledDate: "2026-05-01",
        scheduledStart: "09:00",
        scheduledEnd: "09:30",
        staffProfileId: OTHER_ORG_STAFF_ID,
      })
    );

    expect(response.status).toBe(404);
  });

  it("requires a different second staff witness for Controlled Drug eMAR administration", async () => {
    mocks.resolveTenantContext.mockResolvedValue({
      userId: USER_ID,
      organisation: { id: ORG_A, name: "Org A" },
      membership: { id: MEMBERSHIP_ID, role: "MANAGER", organisationId: ORG_A },
    });
    mocks.db.clientMedication.findFirst.mockResolvedValue({
      id: MED_ID,
      clientId: CLIENT_ID,
      name: "Morphine Sulfate",
      dosage: "10mg",
      isControlledDrug: true,
      isPrn: false,
      stockCount: 10,
    });

    const noWitness = await recordMar(
      makeReq("/api/v1/medications/administrations", "POST", {
        medicationId: MED_ID,
        status: "GIVEN",
      })
    );
    expect(noWitness.status).toBe(400);

    const selfWitness = await recordMar(
      makeReq("/api/v1/medications/administrations", "POST", {
        medicationId: MED_ID,
        status: "GIVEN",
        witnessedById: MEMBERSHIP_ID,
      })
    );
    expect(selfWitness.status).toBe(400);
  });

  it("rejects CARE_WORKER from marking visits missed or exporting reports", async () => {
    mocks.resolveTenantContext.mockResolvedValue({
      userId: USER_ID,
      organisation: { id: ORG_A, name: "Org A" },
      membership: { id: MEMBERSHIP_ID, role: "CARE_WORKER", organisationId: ORG_A },
    });

    const missRes = await markMissed(
      makeReq(`/api/v1/visits/${VISIT_ID}/miss`, "POST", { reason: "No answer" }),
      { params: Promise.resolve({ id: VISIT_ID }) }
    );
    expect(missRes.status).toBe(403);

    const reportRes = await exportReport(
      makeReq("/api/v1/reports/export?type=timesheets", "GET")
    );
    expect(reportRes.status).toBe(403);
  });

  it("restricts audit trail CSV export to ORG_ADMIN and MANAGER", async () => {
    mocks.resolveTenantContext.mockResolvedValue({
      userId: USER_ID,
      organisation: { id: ORG_A, name: "Org A" },
      membership: { id: MEMBERSHIP_ID, role: "COORDINATOR", organisationId: ORG_A },
    });

    const res = await exportReport(makeReq("/api/v1/reports/export?type=audit", "GET"));
    expect(res.status).toBe(403);
  });

  it("allows shift creation when optional shiftReference is omitted or empty", () => {
    const parsedOmitted = shiftSchema.safeParse({
      locationName: "Test Day Shift",
      scheduledDate: "2026-12-27",
      scheduledStart: "2026-12-27T09:00:00",
      scheduledEnd: "2026-12-27T17:00:00",
    });
    expect(parsedOmitted.success).toBe(true);

    const parsedEmpty = shiftSchema.safeParse({
      shiftReference: "",
      locationName: "Test Day Shift",
      scheduledDate: "2026-12-27",
      scheduledStart: "2026-12-27T09:00:00",
      scheduledEnd: "2026-12-27T17:00:00",
    });
    expect(parsedEmpty.success).toBe(true);
  });

  it("enforces Platform Admin boundary and validation on multi-level staff provisioning", async () => {
    mocks.resolvePlatformAdminContext.mockRejectedValueOnce(new PlatformAccessDeniedError());
    const forbiddenRes = await createPlatformStaff(
      makeReq("/api/v1/platform-admin/staff", "POST", {
        name: "Regular User",
        email: "regular@example.com",
        accessLevel: "PLATFORM_ONLY",
      })
    );
    expect(forbiddenRes.status).toBe(403);

    mocks.resolvePlatformAdminContext.mockResolvedValueOnce({
      userId: USER_ID,
      user: { id: USER_ID, name: "Super Admin", email: "super@encare.test", isPlatformAdmin: true },
    });
    const invalidRes = await createPlatformStaff(
      makeReq("/api/v1/platform-admin/staff", "POST", {
        name: "Org Staff",
        email: "staff@example.com",
        accessLevel: "ORGANISATION",
      })
    );
    expect(invalidRes.status).toBe(400);
  });

  it("parses UK CSV client rows, maps headers, normalises UK dates, and enforces clients:create RBAC", async () => {
    const csv = [
      "Full Name,DOB,Post Code,Allergies,Next of Kin,NOK Phone",
      '"Margaret Evans",14/05/1942,ls6 3aa,"Penicillin; Latex",David Evans,07700 900222',
    ].join("\n");

    const parsed = parseTabularText(csv);
    expect(parsed.headers).toHaveLength(6);
    const mapping = autoMapHeaders(parsed.headers);
    const mapped = buildMappedClientRows(parsed.rows, mapping);
    expect(mapped[0].errors).toEqual([]);
    expect(mapped[0].data?.firstName).toBe("Margaret");
    expect(mapped[0].data?.lastName).toBe("Evans");
    expect(mapped[0].data?.dateOfBirth).toBe("1942-05-14");
    expect(mapped[0].data?.postcode).toBe("LS6 3AA");
    expect(mapped[0].data?.allergies).toEqual(["Penicillin", "Latex"]);
    expect(mapped[0].data?.emergencyContact?.name).toBe("David Evans");
    expect(normalizeImportDate("31/02/1950")).toBeUndefined();

    // CARE_WORKER must be rejected on bulk client import
    mocks.resolveTenantContext.mockResolvedValueOnce({
      userId: USER_ID,
      organisation: { id: ORG_A, name: "Org A" },
      membership: { id: MEMBERSHIP_ID, role: "CARE_WORKER", organisationId: ORG_A },
    });
    const forbidden = await importClients(
      makeReq("/api/v1/clients/import", "POST", {
        duplicateMode: "skip",
        rows: [mapped[0].data],
      })
    );
    expect(forbidden.status).toBe(403);
  });

  it("allows a second assigned carer to clock into an already IN_PROGRESS multi-staff shift", async () => {
    const SHIFT_ID = "77777777-7777-4777-8777-777777777777";
    const CARER_1_ID = "88888888-8888-4888-8888-888888888881";
    const CARER_2_ID = "88888888-8888-4888-8888-888888888882";

    mocks.resolveTenantContext.mockResolvedValueOnce({
      userId: USER_ID,
      organisation: { id: ORG_A, name: "Org A" },
      membership: { id: MEMBERSHIP_ID, role: "CARE_WORKER", organisationId: ORG_A },
    });
    mocks.db.staffProfile.findFirst.mockResolvedValueOnce({ id: CARER_2_ID });

    const tx = {
      shift: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({
            id: SHIFT_ID,
            status: "IN_PROGRESS",
            locationName: "Oakwood Supported Living",
            assignments: [
              { id: "a1", staffProfileId: CARER_1_ID, status: "IN_PROGRESS" },
              { id: "a2", staffProfileId: CARER_2_ID, status: "SCHEDULED" },
            ],
          })
          .mockResolvedValueOnce({ id: SHIFT_ID, status: "IN_PROGRESS", assignments: [] }),
        update: vi.fn(),
      },
      shiftAssignment: { update: vi.fn() },
      auditLog: { create: vi.fn() },
    };
    mocks.db.$transaction.mockImplementationOnce(async (cb: (client: typeof tx) => unknown) =>
      cb(tx),
    );

    const res = await startShiftRoute(
      makeReq(`/api/v1/shifts/${SHIFT_ID}/start`, "POST", { latitude: 53.8, longitude: -1.55 }),
      { params: Promise.resolve({ id: SHIFT_ID }) },
    );
    expect(res.status).toBe(200);
    expect(tx.shiftAssignment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "a2" },
        data: expect.objectContaining({ status: "IN_PROGRESS" }),
      }),
    );
  });
});
