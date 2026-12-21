import { beforeEach, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
const m = vi.hoisted(() => ({ session: vi.fn(), context: vi.fn(), partner: vi.fn(), visit: vi.fn(), create: vi.fn(), template: vi.fn(), transaction: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/laboratory-requisition-template", () => ({ verifiedGnosisTemplate: m.template }));
vi.mock("@/lib/prisma", () => ({ prisma: { partner: { findFirst: m.partner }, $transaction: m.transaction } }));
import { POST } from "./route";
const identity = { formCode: "FR-PE04", formRevision: "Rev 05", templateHash: "verified-test-hash" };
const draft = { orderItemId: "item", status: "DRAFT", revision: 1, ...identity, createdAt: "2026-12-15", updatedAt: "2026-12-15" };
const purchase = () => ({ id: "item", packageNameSnapshot: "Historical", includedTestsSnapshot: [{ name: "Original test" }], preparationInstructionsSnapshot: null, quantity: 3, unitPrice: 6000, totalPrice: 18000, laboratoryRequisition: null });
const visit = (item = purchase(), paymentStatus = "PAID", status = "PAID") => ({ order: { items: [item], paymentStatus, status } });
const post = (body: unknown = {}) => POST(new Request("http://localhost/api/clinic/appointments/visit/items/item/requisition", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "visit", orderItemId: "item" }) });
const race = (code = "P2002") => new Prisma.PrismaClientKnownRequestError("sensitive database detail", { code, clientVersion: "6.19.3" });
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ user: { id: "actor", role: "PARTNER" } });
  m.context.mockResolvedValue({ activePartner: { id: "clinic" } });
  m.partner.mockResolvedValue({ id: "clinic", userId: "actor" });
  m.template.mockResolvedValue(identity); m.visit.mockResolvedValue(visit()); m.create.mockResolvedValue(draft);
  m.transaction.mockImplementation(fn => fn({ partner: { findFirst: m.partner }, clinicVisit: { findFirst: m.visit }, laboratoryRequisition: { create: m.create } }));
});
it("creates one draft per item regardless of quantity with trusted actors and purchase", async () => {
  const r = await post(); expect(r.status).toBe(201); expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(await r.json()).toEqual({ requisition: draft });
  expect(m.create).toHaveBeenCalledTimes(1);
  expect(m.create.mock.calls[0][0].data).toEqual({ orderItemId: "item", ...identity, status: "DRAFT", revision: 1, createdById: "actor", updatedById: "actor", data: { purchase: { packageName: "Historical", quantity: 3, unitPrice: 6000, totalPrice: 18000, preparationInstructions: null, includedTests: [{ name: "Original test" }] }, clinical: {} } });
  expect(m.visit.mock.calls[0][0].where).toMatchObject({ id: "visit", order: { partnerId: "clinic", fulfillmentType: "IN_STORE_VISIT" } });
  expect(m.visit.mock.calls[0][0].select.order.select.items.where).toEqual({ id: "item", itemType: "BLOOD_TEST_PACKAGE" });
  expect(m.create.mock.calls[0][0].select).not.toHaveProperty("createdById");
  expect(m.transaction.mock.calls[0][1]).toEqual({ isolationLevel: "Serializable" });
});
it.each([null, "CUSTOMER", "ADMIN"])("rejects unauthorized role %s", async role => {
  m.session.mockResolvedValue(role ? { user: { id: "actor", role } } : null);
  expect((await post()).status).toBe(role ? 403 : 401); expect(m.create).not.toHaveBeenCalled();
});
it("rejects unapproved clinic", async () => { m.partner.mockResolvedValue(null); expect((await post()).status).toBe(403); expect(m.transaction).not.toHaveBeenCalled(); });
it("rechecks approval inside transaction", async () => { m.partner.mockResolvedValueOnce({ id: "clinic" }).mockResolvedValueOnce(null); expect((await post()).status).toBe(403); expect(m.create).not.toHaveBeenCalled(); });
it.each([null, { order: { items: [] } }])("rejects foreign visit, foreign-order item or non-blood-test item %#", async value => { m.visit.mockResolvedValue(value); expect((await post()).status).toBe(404); expect(m.create).not.toHaveBeenCalled(); });
it.each([["PENDING", "PENDING_PAYMENT", 422], ["FAILED", "PAID", 422], ["PAID", "CANCELLED", 409], ["PAID", "REFUNDED", 409], ["REFUNDED", "PAID", 409], ["PAID", "PENDING_PAYMENT", 409]])("rejects payment/order combination %s %s", async (payment, status, expected) => {
  m.visit.mockResolvedValue(visit(purchase(), String(payment), String(status))); expect((await post()).status).toBe(expected); expect(m.create).not.toHaveBeenCalled();
});
it.each([null, [], [{ name: 3 }]])("rejects invalid historical tests %# without catalogue fallback", async snapshot => {
  m.visit.mockResolvedValue(visit({ ...purchase(), includedTestsSnapshot: snapshot } as never)); expect((await post()).status).toBe(422); expect(m.create).not.toHaveBeenCalled();
});
it("rejects missing historical name", async () => { m.visit.mockResolvedValue(visit({ ...purchase(), packageNameSnapshot: " " })); expect((await post()).status).toBe(422); });
it("returns existing draft without mutation", async () => { m.visit.mockResolvedValue(visit({ ...purchase(), laboratoryRequisition: draft } as never)); expect((await post()).status).toBe(200); expect(m.create).not.toHaveBeenCalled(); });
it("rejects submitted requisition", async () => { m.visit.mockResolvedValue(visit({ ...purchase(), laboratoryRequisition: { ...draft, status: "SUBMITTED" } } as never)); expect((await post()).status).toBe(409); expect(m.create).not.toHaveBeenCalled(); });
it.each(["patientId", "clinicId", "createdById", "updatedById", "includedTests", "packageName", "unitPrice", "formCode", "formRevision", "templateHash"])("rejects protected field %s", async field => { expect((await post({ [field]: "forged" })).status).toBe(400); expect(m.create).not.toHaveBeenCalled(); });
it("rereads a unique race in a fresh scoped transaction", async () => {
  m.create.mockRejectedValueOnce(race());
  m.visit.mockResolvedValueOnce(visit()).mockResolvedValueOnce(visit({ ...purchase(), laboratoryRequisition: draft } as never));
  expect((await post()).status).toBe(200); expect(m.create).toHaveBeenCalledTimes(1); expect(m.transaction).toHaveBeenCalledTimes(2); expect(m.session).toHaveBeenCalledTimes(2);
});
it("does not return raced data after clinic scope is lost", async () => {
  m.create.mockRejectedValueOnce(race()); m.visit.mockResolvedValueOnce(visit()).mockResolvedValueOnce(null);
  expect((await post()).status).toBe(404); expect(m.create).toHaveBeenCalledTimes(1);
});
it("does not create again if race reread finds no record", async () => { m.create.mockRejectedValueOnce(race()); expect((await post()).status).toBe(409); expect(m.create).toHaveBeenCalledTimes(1); });
it("retries serialization once and stops repeated conflicts", async () => { m.transaction.mockRejectedValue(race("P2034")); expect((await post()).status).toBe(409); expect(m.transaction).toHaveBeenCalledTimes(2); });
it("handles simultaneous creation with one winner", async () => {
  let exists = false;
  m.visit.mockImplementation(async () => visit({ ...purchase(), laboratoryRequisition: exists ? draft : null } as never));
  m.create.mockImplementation(async () => { if (exists) throw race(); exists = true; return draft; });
  const results = await Promise.all([post(), post()]);
  expect(results.map(r => r.status).sort()).toEqual([200, 201]);
});
it("returns generic private error for template failure without writing", async () => {
  m.template.mockRejectedValue(new Error("sensitive path")); const r = await post();
  expect(r.status).toBe(500); expect(await r.json()).toEqual({ error: "Unable to create requisition draft." }); expect(m.transaction).not.toHaveBeenCalled();
});
