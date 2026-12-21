import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), context: vi.fn(), find: vi.fn(), set: vi.fn(), remove: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ ACTIVE_PARTNER_COOKIE: "firxt-active-partner", getPartnerContext: m.context }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: m.set, delete: m.remove }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { partner: { findFirst: m.find } } }));
import { GET, POST, DELETE } from "./route";
const post = (data: unknown) => POST(new Request("http://localhost/api/partner/active", { method: "POST", body: JSON.stringify(data) }));
beforeEach(() => {
  vi.resetAllMocks(); m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
  m.find.mockResolvedValue({ id: "a" }); m.context.mockResolvedValue({ userId: "owner", activePartner: { id: "a" } });
});
it("sets an HTTP-only cookie only after current ownership is verified", async () => {
  expect((await post({ partnerId: "a" })).status).toBe(200);
  expect(m.find).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "a", userId: "owner" } }));
  expect(m.set).toHaveBeenCalledWith("firxt-active-partner", "a", expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }));
});
it("rejects foreign selections without overwriting the cookie", async () => {
  m.find.mockResolvedValue(null); expect((await post({ partnerId: "foreign" })).status).toBe(404); expect(m.set).not.toHaveBeenCalled();
});
it.each([{}, { partnerId: "" }, { partnerId: "a", userId: "victim" }, { partnerId: 4 }])("rejects malformed or injected selection %j", async data => {
  expect((await post(data)).status).toBe(400); expect(m.find).not.toHaveBeenCalled(); expect(m.set).not.toHaveBeenCalled();
});
it.each([null, "CUSTOMER"])("blocks unauthenticated/customer access: %s", async role => {
  m.session.mockResolvedValue(role ? { user: { id: "customer", role } } : null);
  const status = role ? 403 : 401;
  expect((await GET()).status).toBe(status); expect((await post({ partnerId: "a" })).status).toBe(status); expect((await DELETE()).status).toBe(status);
  expect(m.find).not.toHaveBeenCalled(); expect(m.set).not.toHaveBeenCalled(); expect(m.remove).not.toHaveBeenCalled();
});
it("rechecks ownership on reads", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect((await response.json()).userId).toBe("owner");
  expect(m.find).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "a", userId: "owner" } }));
});
it("returns a private session-bound no-selection result", async () => {
  m.context.mockResolvedValue({ userId: "owner", activePartner: null });
  const response = await GET(); expect(response.status).toBe(404);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect((await response.json()).userId).toBe("owner");
});
it("preserves owned-business switching for Admin", async () => {
  m.session.mockResolvedValue({ user: { id: "owner", role: "ADMIN" } }); expect((await post({ partnerId: "a" })).status).toBe(200);
});
