import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  session: vi.fn(),
  context: vi.fn(),
  list: vi.fn(),
  count: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => ({
  prisma: { order: { findMany: m.list, count: m.count } },
}));
import { GET } from "./route";
const get = (query = "") =>
  GET(new Request(`http://localhost/api/orders${query}`));
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ user: { id: "customer", role: "CUSTOMER" } });
  m.list.mockResolvedValue([]);
  m.count.mockResolvedValue(0);
});
it("scopes customer order and booking history to the session", async () => {
  expect((await get("?userId=victim")).status).toBe(200);
  expect(m.list).toHaveBeenCalledWith(
    expect.objectContaining({ where: { userId: "customer" } }),
  );
  expect(m.count).toHaveBeenCalledWith({ where: { userId: "customer" } });
});
it("scopes partner orders to the approved active business", async () => {
  m.session.mockResolvedValue({ user: { id: "p", role: "PARTNER" } });
  m.context.mockResolvedValue({
    activePartner: { id: "owned", status: "APPROVED" },
  });
  expect((await get("?partnerId=foreign")).status).toBe(200);
  expect(m.list).toHaveBeenCalledWith(
    expect.objectContaining({ where: { partnerId: "owned" } }),
  );
});
it("denies partners without an approved business", async () => {
  m.session.mockResolvedValue({ user: { id: "p", role: "PARTNER" } });
  m.context.mockResolvedValue(null);
  expect((await get()).status).toBe(403);
  expect(m.list).not.toHaveBeenCalled();
});
it("allows admin order management listing", async () => {
  m.session.mockResolvedValue({ user: { id: "a", role: "ADMIN" } });
  expect((await get()).status).toBe(200);
  expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
});
it("requires login", async () => {
  m.session.mockResolvedValue(null);
  expect((await get()).status).toBe(401);
});
it.each(["?page=-1", "?page=NaN", "?limit=0", "?limit=101", "?page=1.5"])(
  "rejects unsafe pagination %s",
  async (query) => {
    expect((await get(query)).status).toBe(400);
    expect(m.list).not.toHaveBeenCalled();
  },
);
