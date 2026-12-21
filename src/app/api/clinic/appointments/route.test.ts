import { Prisma } from "@prisma/client";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), context: vi.fn(), partner: vi.fn(), list: vi.fn(), visit: vi.fn(), save: vi.fn(), create: vi.fn(), lock: vi.fn(), transaction: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => {
  const db = { partner: { findFirst: m.partner }, clinicVisit: { findMany: m.list, findFirst: m.visit }, clinicVisitHealthRecord: { updateMany: m.save, create: m.create }, $queryRaw: m.lock };
  return { prisma: { ...db, $transaction: (fn: (tx: typeof db) => unknown) => m.transaction(fn, db) } };
});
import { GET as list } from "./route";
import { GET, PATCH } from "./[id]/route";
const ctx = { params: Promise.resolve({ id: "visit" }) };
const request = () => new Request("http://localhost/api/clinic/appointments");
const patch = (data: unknown) => PATCH(new Request("http://localhost/api/clinic/appointments/visit", { method: "PATCH", body: JSON.stringify({ expectedRevision: "2026-12-15T00:00:00.000Z", data }) }), ctx);
beforeEach(() => {
  vi.resetAllMocks(); m.transaction.mockImplementation((fn, db) => fn(db)); m.lock.mockResolvedValue([{ id: "visit" }]); m.save.mockResolvedValue({ count: 1 }); m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
  m.context.mockResolvedValue({ activePartner: { id: "clinic" } });
  m.partner.mockResolvedValue({ id: "clinic", userId: "owner" }); m.list.mockResolvedValue([]);
  m.visit.mockResolvedValue({ id: "visit", healthRecord: { updatedAt: new Date("2026-12-15T00:00:00.000Z"), data: { weight: 70, height: 175, healthConditions: "Preserve" } } });
});
it("scopes and paginates actual blood test visits with private responses", async () => {
  const r = await list(request()); expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ where: { order: { partnerId: "clinic", fulfillmentType: "IN_STORE_VISIT", items: { some: { itemType: "BLOOD_TEST_PACKAGE", bloodTestPackageId: { not: null } } } } }, take: 21, skip: 0 }));
  expect(m.partner).toHaveBeenCalledWith({ where: { id: "clinic", userId: "owner", type: "CLINIC", status: "APPROVED" } });
});
it.each([null, "CUSTOMER", "ADMIN"])("rejects unauthorized role %s", async role => {
  m.session.mockResolvedValue(role ? { user: { id: "u", role } } : null);
  for (const r of [await list(request()), await GET(request(), ctx), await patch({ weight: 70 })]) expect(r.status).toBe(role ? 403 : 401);
  expect(m.save).not.toHaveBeenCalled(); expect(m.visit).not.toHaveBeenCalled();
});
it("rejects stale, unapproved and non-clinic selection", async () => {
  m.partner.mockResolvedValue(null); expect((await GET(request(), ctx)).status).toBe(403); expect((await patch({ weight: 70 })).status).toBe(403);
});
it("rejects foreign and nonexistent visits without leaking data", async () => {
  m.visit.mockResolvedValue(null); expect((await GET(request(), ctx)).status).toBe(404); expect((await patch({ weight: 70 })).status).toBe(404); expect(m.save).not.toHaveBeenCalled();
});
it("loads stored data with server-derived BMI", async () => { const r = await GET(request(), ctx); expect(await r.json()).toMatchObject({ health: { weight: 70 }, bmi: 22.86 }); });
it("merges partial updates without altering unrelated fields", async () => {
  const r = await patch({ weight: 80 }); expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ health: { weight: 80, height: 175, healthConditions: "Preserve" }, bmi: 26.12 });
  expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ where: { visitId: "visit", updatedAt: new Date("2026-12-15T00:00:00.000Z") }, data: { data: { weight: 80, height: 175, healthConditions: "Preserve" }, updatedAt: expect.any(Date) } }));
});
it("rejects approval revoked during save", async () => { m.partner.mockResolvedValueOnce({ id: "clinic", userId: "owner" }).mockResolvedValueOnce(null); expect((await patch({ weight: 70 })).status).toBe(403); expect(m.save).not.toHaveBeenCalled(); });
it.each([{ bmi: 1 }, { patientId: "x" }, { partnerId: "x" }, { height: 0 }])("rejects injected/invalid fields %j", async data => { expect((await patch(data)).status).toBe(400); expect(m.save).not.toHaveBeenCalled(); });
it.each(["0", "-1", "1.5", "100000", "oops"])("rejects invalid page %s", async page => { expect((await list(new Request(`http://localhost/api/clinic/appointments?page=${page}`))).status).toBe(400); expect(m.list).not.toHaveBeenCalled(); });
it("returns bounded pages and orders unscheduled visits last", async () => {
  m.list.mockResolvedValue(Array.from({ length: 21 }, (_, i) => ({ id: String(i) })));
  const r = await list(new Request("http://localhost/api/clinic/appointments?page=2"));
  const body = await r.json(); expect(body.appointments).toHaveLength(20); expect(body.hasMore).toBe(true);
  expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 21, orderBy: [{ order: { visitAt: { sort: "asc", nulls: "last" } } }, { id: "asc" }] }));
});

const rawPatch = (body: unknown) => PATCH(new Request("http://localhost/api/clinic/appointments/visit", { method: "PATCH", body: JSON.stringify(body) }), ctx);
it("exposes an explicit missing-record token and creates only from that token", async () => {
  m.visit.mockResolvedValue({ id: "visit", healthRecord: null });
  expect(await (await GET(request(), ctx)).json()).toMatchObject({ healthRevision: null, health: {} });
  const r = await rawPatch({ expectedRevision: null, data: { weight: 70 } });
  expect(r.status).toBe(200); expect((await r.json()).healthRevision).toEqual(expect.any(String));
  expect(m.create).toHaveBeenCalledWith({ data: { visitId: "visit", data: { weight: 70 }, updatedAt: expect.any(Date) } });
  expect(m.lock.mock.invocationCallOrder[0]).toBeLessThan(m.create.mock.invocationCallOrder[0]);
});
it.each([{ weight: 80 }, { race: "Other" }])("rejects stale same-field or non-overlapping updates %j", async data => {
  expect((await rawPatch({ expectedRevision: "2026-12-14T00:00:00.000Z", data })).status).toBe(409);
  expect(m.save).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
it("null clears only the explicit field and advances revision", async () => {
  const r = await patch({ weight: null }); const body = await r.json();
  expect(body.health).toEqual({ weight: null, height: 175, healthConditions: "Preserve" });
  expect(Date.parse(body.healthRevision)).toBeGreaterThan(Date.parse("2026-12-15T00:00:00.000Z"));
});
it.each([undefined, 1, "bad", "2026-12-15", {}, false])("invalid revision %j is rejected before transaction", async expectedRevision => {
  expect((await rawPatch({ expectedRevision, data: { weight: 80 } })).status).toBe(400);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("conditional update losing a race returns 409 without retry", async () => {
  m.save.mockResolvedValue({ count: 0 }); expect((await patch({ weight: 80 })).status).toBe(409);
  expect(m.save).toHaveBeenCalledTimes(1);
});
it("transaction failure is sanitized and not retried", async () => {
  m.transaction.mockRejectedValue(new Error("sensitive database details"));
  const r = await patch({ weight: 80 }); expect(r.status).toBe(500);
  expect(await r.text()).not.toContain("sensitive"); expect(m.transaction).toHaveBeenCalledTimes(1);
});
it("serialized concurrent first-time requests cannot both create (mock coordination)", async () => {
  let persisted: { data: unknown; updatedAt: Date } | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  m.transaction.mockImplementation((fn, db) => { const result = queue.then(() => fn(db)); queue = result.catch(() => {}); return result; });
  m.visit.mockImplementation(async () => ({ id: "visit", healthRecord: persisted }));
  m.create.mockImplementation(async ({ data }) => { persisted = data; return data; });
  const responses = await Promise.all([rawPatch({ expectedRevision: null, data: { weight: 70 } }), rawPatch({ expectedRevision: null, data: { weight: 80 } })]);
  expect(responses.map(r => r.status)).toEqual([200, 409]); expect(m.create).toHaveBeenCalledTimes(1);
});
it("missing token cannot overwrite an existing record", async () => {
  expect((await rawPatch({ expectedRevision: null, data: {} })).status).toBe(409); expect(m.save).not.toHaveBeenCalled();
});

it.each(["P2034", "P2002"])("maps transaction conflict %s to 409 without retry", async code => {
  m.transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("private detail", { code, clientVersion: "test" }));
  const r = await patch({ weight: 80 }); expect(r.status).toBe(409);
  expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(await r.text()).not.toContain("private detail"); expect(m.transaction).toHaveBeenCalledTimes(1);
});
it("fresh non-overlapping updates merge after explicit read of latest token", async () => {
  let persisted = { updatedAt: new Date("2026-12-15T00:00:00.000Z"), data: { weight: 70, height: 175, healthConditions: "Preserve" } };
  m.visit.mockImplementation(async () => ({ id: "visit", healthRecord: persisted }));
  m.save.mockImplementation(async ({ data }) => { persisted = data; return { count: 1 }; });
  expect((await patch({ weight: 80 })).status).toBe(200);
  const current = await (await GET(request(), ctx)).json();
  const r = await rawPatch({ expectedRevision: current.healthRevision, data: { height: 180 } });
  expect(r.status).toBe(200); expect((await r.json()).health).toEqual({ weight: 80, height: 180, healthConditions: "Preserve" });
});
it("existing token cannot recreate a deleted record", async () => {
  m.visit.mockResolvedValue({ id: "visit", healthRecord: null });
  expect((await patch({ weight: 80 })).status).toBe(409); expect(m.create).not.toHaveBeenCalled();
});
