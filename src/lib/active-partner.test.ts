import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), get: vi.fn(), find: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.get }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { partner: { findMany: m.find } } }));
import { getPartnerContext } from "./active-partner";
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ user: { id: "owner", partnerId: "stale-jwt" } });
  m.find.mockResolvedValue([{ id: "a" }, { id: "b" }]);
});
it("requires explicit selection for multiple owned businesses", async () => {
  expect((await getPartnerContext())?.activePartner).toBeNull();
  expect(m.find).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "owner" } }));
});
it("follows the cookie instead of stale JWT partner fields", async () => {
  m.get.mockReturnValue({ value: "b" });
  expect((await getPartnerContext())?.activePartner?.id).toBe("b");
});
it("rejects a foreign or previous account's cookie", async () => {
  m.get.mockReturnValue({ value: "foreign" });
  expect((await getPartnerContext())?.activePartner).toBeNull();
});
it("defaults to the only owned business when there is no cookie", async () => {
  m.find.mockResolvedValue([{ id: "a" }]);
  expect((await getPartnerContext())?.activePartner?.id).toBe("a");
});
it("does not silently replace an invalid cookie even with one owned business", async () => {
  m.find.mockResolvedValue([{ id: "a" }]); m.get.mockReturnValue({ value: "foreign" });
  expect((await getPartnerContext())?.activePartner).toBeNull();
});
it("does not query businesses without a session", async () => {
  m.session.mockResolvedValue(null); expect(await getPartnerContext()).toBeNull(); expect(m.find).not.toHaveBeenCalled();
});
