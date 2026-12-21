import { beforeEach, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
const m = vi.hoisted(() => ({ session: vi.fn(), context: vi.fn(), partner: vi.fn(), visit: vi.fn(), update: vi.fn(), saved: vi.fn(), create: vi.fn(), transaction: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => ({ prisma: { partner: { findFirst: m.partner }, $transaction: m.transaction } }));
import { GET, PATCH } from "./route";
import { GNOSIS_TEMPLATE } from "@/lib/laboratory-requisition-template";
const purchase = { packageName: "Historical", quantity: 2, unitPrice: 6000, totalPrice: 12000, preparationInstructions: null, includedTests: [{ name: "Original", code: "LOCAL" }] };
const record = () => ({ orderItemId: "item", status: "DRAFT", revision: 2, formCode: "FR-PE04", formRevision: "Rev 05", templateHash: "original-hash", createdAt: new Date("2026-12-15"), updatedAt: new Date("2026-12-15"), data: { purchase, clinical: { yourReference: "Keep", urgent: false } }, createdById: "PRIVATE", updatedById: "PRIVATE", submittedSnapshot: { secret: "PRIVATE" } });
const scoped = (r: unknown = record(), status = "PAID", paymentStatus = "PAID") => ({ order: { items: [{ laboratoryRequisition: r }], status, paymentStatus } });
const ctx = { params: Promise.resolve({ id: "visit", orderItemId: "item" }) };
const req = (body: unknown, method = "PATCH") => new Request("http://localhost/api/clinic/appointments/visit/items/item/requisition", { method, ...(method !== "GET" ? { body: JSON.stringify(body) } : {}) });
const get = () => GET(req(null, "GET"), ctx);
const patch = (body: unknown = { expectedRevision: 2, data: { clinical: { urgent: true } } }) => PATCH(req(body), ctx);
beforeEach(() => {
  vi.resetAllMocks(); m.session.mockResolvedValue({ user: { id: "actor", role: "PARTNER" } }); m.context.mockResolvedValue({ activePartner: { id: "clinic" } });
  m.partner.mockResolvedValue({ id: "clinic", userId: "actor" }); m.visit.mockResolvedValue(scoped()); m.update.mockResolvedValue({ count: 1 });
  m.saved.mockResolvedValue({ ...record(), revision: 3, data: { purchase, clinical: { yourReference: "Keep", urgent: true } } });
  m.transaction.mockImplementation(fn => fn({ partner: { findFirst: m.partner }, clinicVisit: { findFirst: m.visit }, laboratoryRequisition: { updateMany: m.update, findUniqueOrThrow: m.saved, create: m.create } }));
});
it("GET returns own data privately, scoped by visit/order/item, without actors or writes", async () => {
  const r = await get(); const body = await r.json();
  expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(body).toMatchObject({ readOnly: false, requisition: { revision: 2, data: { purchase, clinical: { urgent: false } } } });
  expect(JSON.stringify(body)).not.toMatch(/PRIVATE|createdById|submittedSnapshot/); expect(m.create).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  const query = m.visit.mock.calls[0][0]; expect(query.where).toMatchObject({ id: "visit", order: { partnerId: "clinic" } });
  expect(query.select.order.select.items.where).toEqual({ id: "item", itemType: "BLOOD_TEST_PACKAGE" });
  expect(query.select.order.select.items.select.laboratoryRequisition.select.updatedById).toBe(true); // server-only audit source
});
it.each([null, { order: { items: [] } }, scoped(null)])("GET/PATCH rejects missing or foreign scoped records %#", async value => { m.visit.mockResolvedValue(value); expect((await get()).status).toBe(404); expect((await patch()).status).toBe(404); expect(m.update).not.toHaveBeenCalled(); });
it("rejects a mismatched item relation", async () => { m.visit.mockResolvedValue(scoped({ ...record(), orderItemId: "foreign" })); expect((await get()).status).toBe(404); expect((await patch()).status).toBe(404); });
it("submitted records are readable but never editable", async () => { m.visit.mockResolvedValue(scoped({ ...record(), status: "SUBMITTED" })); expect(await (await get()).json()).toMatchObject({ readOnly: true }); expect((await patch()).status).toBe(409); expect(m.update).not.toHaveBeenCalled(); });
it("PATCH preserves omitted fields and purchase, increments once, and derives actor", async () => {
  const r = await patch(); expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(m.update).toHaveBeenCalledTimes(1);
  expect(m.update.mock.calls[0][0]).toMatchObject({ where: { orderItemId: "item", status: "DRAFT", revision: 2 }, data: { data: { purchase, clinical: { yourReference: "Keep", urgent: true } }, revision: { increment: 1 }, updatedById: "actor" } });
  expect(m.update.mock.calls[0][0].data.data.versions).toMatchObject([{ revision: 2, actorId: "PRIVATE", kind: "baseline" }, { revision: 3, actorId: "actor", kind: "edit" }]);
  expect(await r.json()).toMatchObject({ readOnly: false, requisition: { revision: 3 } }); expect(m.create).not.toHaveBeenCalled();
});
it("replaying a committed edit cannot overwrite it or replace its actor", async () => {
  const historical = structuredClone(record());
  expect((await patch()).status).toBe(200);
  m.visit.mockResolvedValue(scoped({ ...record(), revision: 3 }));
  expect((await patch()).status).toBe(409);
  expect(m.update).toHaveBeenCalledTimes(1);
  const mutation = m.update.mock.calls[0][0].data;
  expect(Object.keys(mutation).sort()).toEqual(["data", "revision", "updatedById"]);
  expect(mutation.updatedById).toBe("actor");
  expect(mutation.data.purchase).toEqual(historical.data.purchase);
  expect(record()).toEqual(historical);
  expect(m.partner.mock.calls.at(-1)?.[0].where).toEqual({ id: "clinic", userId: "actor", type: "CLINIC", status: "APPROVED" });
});
it.each(["actorId", "clinicId", "ready", "approved", "correctionReason", "supersedesId"])("rejects forged lifecycle or audit claim %s", async field => {
  expect((await patch({ expectedRevision: 2, data: { clinical: { urgent: true } }, [field]: "PRIVATE" })).status).toBe(400);
  expect(m.update).not.toHaveBeenCalled();
});
it("failed persistence emits neither success nor sensitive console evidence", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    m.update.mockRejectedValueOnce(new Error("PRIVATE snapshot and database detail"));
    const response = await patch();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Unable to load or update requisition." });
    expect(m.saved).not.toHaveBeenCalled(); expect(log).not.toHaveBeenCalled();
  } finally { log.mockRestore(); }
});
it("permits explicit null without clearing omitted values", async () => { expect((await patch({ expectedRevision: 2, data: { clinical: { yourReference: null } } })).status).toBe(200); expect(m.update.mock.calls[0][0].data.data.clinical).toEqual({ yourReference: null, urgent: false }); });
it("permits urgent null as unknown", async () => { await patch({ expectedRevision: 2, data: { clinical: { urgent: null } } }); expect(m.update.mock.calls[0][0].data.data.clinical).toEqual({ yourReference: "Keep", urgent: null }); });
it.each([undefined, 0, -1, 1.5, "2", null, 2147483647])("rejects invalid expected revision %s", async expectedRevision => { expect((await patch({ expectedRevision, data: { clinical: { urgent: true } } })).status).toBe(400); expect(m.update).not.toHaveBeenCalled(); });
it.each([{ urgent: "yes" }, { yourReference: 3 }, { yourReference: "x".repeat(101) }, { yourReference: "line\nline" }, { diagnosis: "invented" }, {}, { yourReference: null, weight: 1 }])("rejects invalid clinical fields %#", async clinical => { expect((await patch({ expectedRevision: 2, data: { clinical } })).status).toBe(400); expect(m.update).not.toHaveBeenCalled(); });
it.each(["id", "orderItemId", "formCode", "formRevision", "templateHash", "status", "submittedSnapshot", "revision", "createdAt", "updatedAt", "submittedAt", "createdById", "updatedById", "submittedById"])("rejects protected field %s at every payload level", async field => {
  const base = { expectedRevision: 2, data: { clinical: { urgent: true } } };
  expect((await patch({ ...base, [field]: "forged" })).status).toBe(400);
  expect((await patch({ ...base, data: { ...base.data, [field]: "forged" } })).status).toBe(400);
  expect((await patch({ ...base, data: { clinical: { urgent: true, [field]: "forged" } } })).status).toBe(400); expect(m.update).not.toHaveBeenCalled();
});
it("rejects purchase changes", async () => { expect((await patch({ expectedRevision: 2, data: { purchase, clinical: { urgent: true } } })).status).toBe(400); });
it("rejects stale revision before writing", async () => { expect((await patch({ expectedRevision: 1, data: { clinical: { urgent: true } } })).status).toBe(409); expect(m.update).not.toHaveBeenCalled(); });
it("rejects compare-and-update race", async () => { m.update.mockResolvedValue({ count: 0 }); expect((await patch()).status).toBe(409); expect(m.saved).not.toHaveBeenCalled(); });
it("concurrent same-revision updates have exactly one winner", async () => {
  let revision = 2; m.update.mockImplementation(async ({ where }) => { if (revision !== where.revision) return { count: 0 }; revision++; return { count: 1 }; });
  expect((await Promise.all([patch(), patch()])).map(r => r.status).sort()).toEqual([200, 409]); expect(revision).toBe(3);
});
it("returns 409 for serialization conflicts without retrying edits", async () => { m.transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("PRIVATE", { code: "P2034", clientVersion: "6" })); expect((await patch()).status).toBe(409); expect(m.transaction).toHaveBeenCalledTimes(1); });
it.each([null, "CUSTOMER", "ADMIN"])("rejects role %s for both methods", async role => { m.session.mockResolvedValue(role ? { user: { id: "actor", role } } : null); expect((await get()).status).toBe(role ? 403 : 401); expect((await patch()).status).toBe(role ? 403 : 401); expect(m.transaction).not.toHaveBeenCalled(); });
it("rechecks approval during edit", async () => { m.partner.mockResolvedValueOnce({ id: "clinic" }).mockResolvedValueOnce(null); expect((await patch()).status).toBe(403); expect(m.update).not.toHaveBeenCalled(); });
it.each([["CANCELLED", "PAID"], ["REFUNDED", "REFUNDED"], ["PENDING_PAYMENT", "PENDING"]])("keeps ineligible orders read-only %s", async (status, payment) => { m.visit.mockResolvedValue(scoped(record(), status, payment)); expect(await (await get()).json()).toMatchObject({ readOnly: true }); expect((await patch()).status).toBe(409); expect(m.update).not.toHaveBeenCalled(); });
it("does not leak unsupported saved JSON or overwrite it", async () => { m.visit.mockResolvedValue(scoped({ ...record(), data: { patientNric: "PRIVATE" } })); const r = await get(); expect(r.status).toBe(409); expect(JSON.stringify(await r.json())).not.toContain("PRIVATE"); expect((await patch()).status).toBe(409); expect(m.update).not.toHaveBeenCalled(); });
it("handles malformed JSON and unexpected failures generically", async () => { expect((await PATCH(new Request("http://localhost", { method: "PATCH", body: "{" }), ctx)).status).toBe(400); m.visit.mockRejectedValue(new Error("PRIVATE")); const r = await get(); expect(r.status).toBe(500); expect(JSON.stringify(await r.json())).not.toContain("PRIVATE"); });
it("saves, reopens and edits Page 2 with prior versions retained and actors kept server-side", async () => {
  let stored = record();
  m.visit.mockImplementation(async () => scoped(stored));
  m.update.mockImplementation(async ({ where, data }) => {
    if (where.revision !== stored.revision) return { count: 0 };
    stored = { ...stored, data: data.data, revision: stored.revision + 1, updatedById: data.updatedById };
    return { count: 1 };
  });
  m.saved.mockImplementation(async () => stored);
  expect((await patch({ expectedRevision: 2, data: { clinical: { fields: { history: "First draft", collectionDate: "2026-12-20" } } } })).status).toBe(200);
  let body = await (await get()).json();
  expect(body.requisition.data.clinical.fields).toEqual({ history: "First draft", collectionDate: "2026-12-20" });
  expect((await patch({ expectedRevision: 3, data: { clinical: { fields: { history: "Edited draft" } } } })).status).toBe(200);
  body = await (await get()).json();
  expect(body.requisition.data.versions.map((v: {revision:number}) => v.revision)).toEqual([2, 3, 4]);
  expect(body.requisition.data.versions[1].clinical.fields.history).toBe("First draft");
  expect(body.requisition.data.clinical.fields.collectionDate).toBe("2026-12-20");
  expect(JSON.stringify(body)).not.toMatch(/actorId|PRIVATE|updatedById/);
  expect((await patch({ expectedRevision: 3, data: { clinical: { fields: { history: "Stale" } } } })).status).toBe(409);
  expect(m.update).toHaveBeenCalledTimes(2);
});
it("reads both document pages in the scoped transaction without writes", async () => {
  m.visit.mockResolvedValue({ ...scoped({ ...record(), ...GNOSIS_TEMPLATE }), healthRecord: { data: { weight: 70, height: 175 }, updatedAt: new Date("2026-12-17T00:00:00Z") }, order: { ...scoped({ ...record(), ...GNOSIS_TEMPLATE }).order, user: { name: "SYNTHETIC" } } });
  const response = await GET(new Request("http://localhost/api/requisition?document=1"), ctx);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ document: { patientName: "SYNTHETIC", health: { weight: 70, height: 175 }, bmi: 22.86 } });
  expect(m.update).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
