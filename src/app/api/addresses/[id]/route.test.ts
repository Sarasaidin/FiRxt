import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), find: vi.fn(), update: vi.fn(), many: vi.fn(), lock: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (fn: (tx: unknown) => unknown) => fn({
  $queryRaw: m.lock, address: { findFirst: m.find, update: m.update, updateMany: m.many },
}) } }));
import { PATCH } from "./route";
const data = { line1: "New address", city: "City", state: "State", postcode: "00000", country: "MY" };
const patch = (body: unknown) => PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "address" }) });
beforeEach(() => { vi.resetAllMocks(); m.session.mockResolvedValue({ user: { id: "customer", role: "CUSTOMER" } }); m.find.mockResolvedValue({ id: "address" }); m.update.mockResolvedValue({ id: "address", ...data }); });
it.each([null, { user: { id: "admin", role: "ADMIN" } }, { user: { id: "partner", role: "PARTNER" } }])("rejects unauthorized roles", async session => {
  m.session.mockResolvedValue(session); expect((await patch(data)).status).toBe(session ? 403 : 401); expect(m.update).not.toHaveBeenCalled();
});
it.each([data, { isDefault: true }])("rejects foreign and missing addresses before any write", async body => {
  m.find.mockResolvedValue(null); expect((await patch(body)).status).toBe(404);
  expect(m.find).toHaveBeenCalledWith({ where: { id: "address", userId: "customer" } });
  expect(m.update).not.toHaveBeenCalled(); expect(m.many).not.toHaveBeenCalled();
});
it("edits required fields and clears optional line2 without changing defaults", async () => {
  expect((await patch(data)).status).toBe(200);
  expect(m.update).toHaveBeenCalledWith({ where: { id: "address" }, data: { ...data, line2: null, latitude: null, longitude: null } });
  expect(m.many).not.toHaveBeenCalled();
});
it("changes defaults only within the authenticated customer", async () => {
  expect((await patch({ isDefault: true })).status).toBe(200);
  expect(m.lock).toHaveBeenCalled();
  expect(m.many).toHaveBeenCalledWith({ where: { userId: "customer", isDefault: true }, data: { isDefault: false } });
  expect(m.update).toHaveBeenCalledWith({ where: { id: "address" }, data: { isDefault: true } });
});
it.each(["line1", "city", "state", "postcode", "country"])("requires %s", async field => {
  expect((await patch({ ...data, [field]: " " })).status).toBe(400); expect(m.update).not.toHaveBeenCalled();
});
it.each([{ ...data, userId: "victim" }, { ...data, id: "victim" }, { isDefault: false }])("rejects injected or unsupported fields", async body => {
  expect((await patch(body)).status).toBe(400); expect(m.update).not.toHaveBeenCalled();
});
