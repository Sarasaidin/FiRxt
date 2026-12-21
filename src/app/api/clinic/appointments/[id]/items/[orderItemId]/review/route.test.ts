import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ clinic: vi.fn(), partner: vi.fn(), visit: vi.fn(), template: vi.fn(), transaction: vi.fn(), write: vi.fn() }));
vi.mock("@/lib/catalogue-api", () => ({ requireClinic: m.clinic }));
vi.mock("@/lib/laboratory-requisition-template", () => ({ verifiedGnosisTemplate: m.template }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: m.transaction } }));
import { CatalogueError } from "@/lib/blood-test-catalogue";
import * as route from "./route";
const template = { formCode: "FR-PE04", formRevision: "Rev 05", templateHash: "pinned" };
const token = "2026-12-15T00:00:00.000Z";
const purchase = { packageName: "Historical synthetic package", includedTests: [{ name: "Historical test" }], quantity: 1, unitPrice: 100, totalPrice: 100, preparationInstructions: null };
function fixture() { return { healthRecord: { data: { weight: 60, height: 170 }, updatedAt: new Date(token) }, order: { user: { name: "Synthetic patient" }, status: "PAID", paymentStatus: "PAID", items: [{ id: "item", packageNameSnapshot: purchase.packageName, includedTestsSnapshot: purchase.includedTests, preparationInstructionsSnapshot: null, quantity: 1, unitPrice: 100, totalPrice: 100, laboratoryRequisition: { orderItemId: "item", revision: 1, status: "DRAFT", ...template, data: { purchase, clinical: { urgent: null } } } }] } }; }
const call = (health = token, revision = "1", extra = "") => route.GET(new Request(`http://localhost/api/review?healthRevision=${encodeURIComponent(health)}&requisitionRevision=${revision}${extra}`), { params: Promise.resolve({ id: "visit", orderItemId: "item" }) });
beforeEach(() => {
  vi.resetAllMocks(); m.clinic.mockResolvedValue({ id: "clinic", authenticatedUserId: "owner" }); m.partner.mockResolvedValue({ id: "clinic" }); m.visit.mockResolvedValue(fixture()); m.template.mockResolvedValue(template);
  const writes = { create: m.write, update: m.write, updateMany: m.write, upsert: m.write, delete: m.write };
  m.transaction.mockImplementation(fn => fn({ partner: { findFirst: m.partner }, clinicVisit: { findFirst: m.visit, ...writes }, clinicVisitHealthRecord: writes, laboratoryRequisition: writes }));
});
it("returns a consistent allowlisted read-only review without writes or creation", async () => {
  const r = await call(); expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toBe("private, no-store"); const body = await r.json();
  expect(body).toMatchObject({ patient: { name: "Synthetic patient" }, health: { present: true, bmi: 20.76 }, purchase: { packageName: purchase.packageName }, template });
  expect(body.patient).toEqual({ name: "Synthetic patient" }); expect(body.purchase.unitPrice).toBeUndefined(); expect(m.write).not.toHaveBeenCalled();
  expect(Object.keys(route).sort()).toEqual(["GET", "dynamic", "runtime"]);
  expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: "Serializable" });
  const query = m.visit.mock.calls[0][0]; expect(query.where.order.partnerId).toBe("clinic"); expect(query.select.order.select.items.where.id).toBe("item");
  expect(query.select.order.select.user.select).toEqual({ name: true }); expect(JSON.stringify(query.select)).not.toMatch(/createdById|submittedSnapshot|nric|email|bloodTestPackage":/);
});
it("reports absent health explicitly without creating it", async () => {
  m.visit.mockResolvedValue({ ...fixture(), healthRecord: null }); const r = await call("absent"); expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ health: { present: false, data: {}, bmi: null }, healthRevision: null }); expect(m.write).not.toHaveBeenCalled();
});
it.each(["missing", "malformed", "diverged", "submitted", "foreign", "template"])("blocks %s requisition", async kind => {
  const value = fixture(); const item = value.order.items[0];
  if (kind === "missing") Object.assign(item, { laboratoryRequisition: null });
  if (kind === "malformed") Object.assign(item.laboratoryRequisition, { data: {} });
  if (kind === "diverged") item.packageNameSnapshot = "Changed historical source";
  if (kind === "submitted") item.laboratoryRequisition.status = "SUBMITTED";
  if (kind === "foreign") item.laboratoryRequisition.orderItemId = "foreign";
  if (kind === "template") item.laboratoryRequisition.templateHash = "different";
  m.visit.mockResolvedValue(value); expect((await call()).status).toBe(409); expect(m.write).not.toHaveBeenCalled();
});
it.each([["absent", "1"], [token, "2"]])("rejects stale expected revisions %s %s", async (health, revision) => { expect((await call(health, revision)).status).toBe(409); });
it.each([401,403])("preserves unauthorized status %s", async status => { m.clinic.mockRejectedValue(new CatalogueError("Denied", status)); expect((await call()).status).toBe(status); expect(m.visit).not.toHaveBeenCalled(); });
it("rechecks revoked clinic in transaction", async () => { m.partner.mockResolvedValue(null); expect((await call()).status).toBe(403); expect(m.visit).not.toHaveBeenCalled(); });
it("rejects foreign appointment or item", async () => { m.visit.mockResolvedValue(null); expect((await call()).status).toBe(404); });
it("rejects browser payload fields and malformed revisions", async () => { expect((await call(token,"1","&patient=forged")).status).toBe(400); expect((await call("bad")).status).toBe(400); expect(m.visit).not.toHaveBeenCalled(); });
it("invalid persisted health blocks review", async () => { const value=fixture(); value.healthRecord.data.weight=-1; m.visit.mockResolvedValue(value); expect((await call()).status).toBe(409); });
it("sanitizes transaction/template failure", async () => { m.transaction.mockRejectedValue(new Error("secret")); const r=await call(); expect(r.status).toBe(500); expect(await r.text()).not.toContain("secret"); });

it.each([null, [], "invalid", { healthConditions: " padded " }, { unknown: true }])("rejects malformed or normalized persisted health %#", async data => {
  const value = fixture(); Object.assign(value.healthRecord, { data }); m.visit.mockResolvedValue(value);
  const response = await call(); expect(response.status).toBe(409);
  expect(response.headers.get("cache-control")).toBe("private, no-store"); expect(m.write).not.toHaveBeenCalled();
});
it.each(["fingerprints", "combined", "reviewToken", "snapshot"])("rejects client authority query %s before source reads", async key => {
  expect((await call(token, "1", `&${key}=forged`)).status).toBe(400);
  expect(m.visit).not.toHaveBeenCalled(); expect(m.write).not.toHaveBeenCalled();
});
it("distinguishes a saved empty health record from absence", async () => {
  const value = fixture(); Object.assign(value.healthRecord, { data: {} }); m.visit.mockResolvedValue(value);
  const response = await call(); expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ healthRevision: token, health: { present: true, data: {}, bmi: null } });
  expect(m.write).not.toHaveBeenCalled();
});
