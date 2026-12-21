import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), context: vi.fn(), partner: vi.fn(), visit: vi.fn(), write: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => {
  const writes = { create: m.write, update: m.write, upsert: m.write, delete: m.write, createMany: m.write, updateMany: m.write, deleteMany: m.write };
  return { prisma: {
    clinicVisit: { findFirst: m.visit, ...writes }, partner: { findFirst: m.partner, ...writes },
    laboratoryRequisition: writes, order: writes, orderItem: writes,
    clinicVisitHealthRecord: writes, $transaction: m.write, $executeRaw: m.write, $executeRawUnsafe: m.write,
  } };
});
import * as route from "./route";
const request = () => new Request("http://localhost/api/clinic/appointments/visit/requisitions");
const get = (id = "visit") => route.GET(request(), { params: Promise.resolve({ id }) });
const item = (id = "item-1") => ({
  id, packageNameSnapshot: "Purchased package", quantity: 2, unitPrice: 6000, totalPrice: 12000,
  includedTestsSnapshot: [{ name: "Historical test", code: "LOCAL" }],
  preparationInstructionsSnapshot: "Historical preparation", laboratoryRequisition: null,
});
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
  m.context.mockResolvedValue({ activePartner: { id: "clinic" } });
  m.partner.mockResolvedValue({ id: "clinic", userId: "owner" });
  m.visit.mockResolvedValue({ id: "visit", order: { paymentStatus: "PAID", status: "PAID", items: [item()] } });
});
it("uses existing clinic ownership and selects only blood-test items, without current catalogue", async () => {
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(m.partner).toHaveBeenCalledWith({ where: { id: "clinic", userId: "owner", type: "CLINIC", status: "APPROVED" } });
  expect(m.visit).toHaveBeenCalledWith({
    where: { id: "visit", order: { partnerId: "clinic", fulfillmentType: "IN_STORE_VISIT", items: { some: { itemType: "BLOOD_TEST_PACKAGE", bloodTestPackageId: { not: null } } } } },
    select: { id: true, order: { select: { paymentStatus: true, status: true, items: {
      where: { itemType: "BLOOD_TEST_PACKAGE" }, orderBy: { id: "asc" },
      select: { id: true, packageNameSnapshot: true, quantity: true, unitPrice: true, totalPrice: true,
        includedTestsSnapshot: true, preparationInstructionsSnapshot: true,
        laboratoryRequisition: { select: { status: true, revision: true, createdAt: true, updatedAt: true, submittedAt: true } } },
    } } } },
  });
  expect(await response.json()).toEqual({ appointmentId: "visit", items: [{
    orderItemId: "item-1", canCreate: true, packageName: "Purchased package", quantity: 2, unitPrice: 6000, totalPrice: 12000,
    preparationInstructions: "Historical preparation", includedTests: [{ name: "Historical test", code: "LOCAL" }],
    snapshotStatus: "VALID", blockers: [], requisition: null,
  }] });
  expect(m.write).not.toHaveBeenCalled();
  expect(Object.keys(route).sort()).toEqual(["GET", "dynamic"]);
});
it("returns one entry per item, preserves metadata and strips excess sensitive properties", async () => {
  const timestamp = new Date("2026-12-01T00:00:00Z");
  m.visit.mockResolvedValue({ id: "visit", healthRecord: { secret: "PRIVATE" }, order: {
    user: { nric: "PRIVATE" }, items: [
      { ...item(), bloodTestPackage: { name: "Current catalogue" }, laboratoryRequisition: {
        status: "SUBMITTED", revision: 3, createdAt: timestamp, updatedAt: timestamp, submittedAt: timestamp,
        createdById: "PRIVATE", updatedById: "PRIVATE", submittedById: "PRIVATE", data: { private: "PRIVATE" }, submittedSnapshot: { private: "PRIVATE" },
      } }, item("item-2"),
    ],
  } });
  const body = await (await get()).json();
  expect(body.items).toHaveLength(2);
  expect(body.items[0].requisition).toEqual({ status: "SUBMITTED", revision: 3, createdAt: timestamp.toISOString(), updatedAt: timestamp.toISOString(), submittedAt: timestamp.toISOString() });
  expect(body.items[1].requisition).toBeNull();
  expect(JSON.stringify(body)).not.toMatch(/PRIVATE|Current catalogue|createdById|submittedSnapshot|nric/);
  expect(m.write).not.toHaveBeenCalled();
});
it.each([null, "CUSTOMER", "ADMIN"])("rejects role %s", async role => {
  m.session.mockResolvedValue(role ? { user: { id: "u", role } } : null);
  expect((await get()).status).toBe(role ? 403 : 401);
  expect(m.visit).not.toHaveBeenCalled(); expect(m.write).not.toHaveBeenCalled();
});
it("rejects an unavailable/unapproved/foreign active clinic", async () => {
  m.partner.mockResolvedValue(null);
  expect((await get()).status).toBe(403); expect(m.visit).not.toHaveBeenCalled();
});
it("rejects missing active selection", async () => {
  m.context.mockResolvedValue({ activePartner: null });
  expect((await get()).status).toBe(403); expect(m.visit).not.toHaveBeenCalled();
});
it("returns 404 for a foreign or nonexistent appointment", async () => {
  m.visit.mockResolvedValue(null);
  expect((await get()).status).toBe(404); expect(m.write).not.toHaveBeenCalled();
});
it.each(["", " ", " padded ", "x".repeat(129)])("rejects invalid appointment ID %#", async id => {
  expect((await get(id)).status).toBe(400); expect(m.visit).not.toHaveBeenCalled();
});
it.each([[null, "MISSING"], [[], "EMPTY"], [[{ name: 3 }], "MALFORMED"]])("returns snapshot blockers without catalogue fallback %#", async (snapshot, status) => {
  m.visit.mockResolvedValue({ id: "visit", order: { items: [{ ...item(),
    packageNameSnapshot: null, includedTestsSnapshot: snapshot,
    bloodTestPackage: { name: "Current name", definitionTestLabels: ["Current label"] },
  }] } });
  const body = await (await get()).json();
  expect(body.items[0]).toMatchObject({ packageName: null, includedTests: [], snapshotStatus: status,
    blockers: [{ code: `TEST_SNAPSHOT_${status}` }, { code: "PACKAGE_NAME_MISSING" }] });
  expect(JSON.stringify(body)).not.toContain("Current"); expect(m.write).not.toHaveBeenCalled();
});
it("returns generic private errors without logging database or patient information", async () => {
  const logger = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    m.visit.mockRejectedValue(new Error("PRIVATE patient database information"));
    const response = await get();
    expect(response.status).toBe(500);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: "Unable to retrieve appointment requisitions." });
    expect(logger).not.toHaveBeenCalled(); expect(m.write).not.toHaveBeenCalled();
  } finally { logger.mockRestore(); }
});
it.each([
  ["PENDING", "PENDING_PAYMENT"], ["FAILED", "PAID"], ["REFUNDED", "REFUNDED"],
  ["PAID", "CANCELLED"], ["PAID", "REFUNDED"], ["PAID", "PENDING_PAYMENT"],
])("does not offer creation for %s/%s", async (paymentStatus, status) => {
  m.visit.mockResolvedValue({ id: "visit", order: { paymentStatus, status, items: [item()] } });
  expect((await (await get()).json()).items[0].canCreate).toBe(false); expect(m.write).not.toHaveBeenCalled();
});
it.each([{ quantity: 0 }, { unitPrice: -1 }, { totalPrice: -1 }, { includedTestsSnapshot: [] }, { packageNameSnapshot: "" }, { laboratoryRequisition: { status: "DRAFT", revision: 1 } }])("does not offer creation for invalid or existing item %#", async patch => {
  m.visit.mockResolvedValue({ id: "visit", order: { paymentStatus: "PAID", status: "PAID", items: [{ ...item(), ...patch }] } });
  expect((await (await get()).json()).items[0].canCreate).toBe(false);
});
