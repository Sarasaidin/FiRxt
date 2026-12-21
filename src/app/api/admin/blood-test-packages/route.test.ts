import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  session: vi.fn(),
  list: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { bloodTestPackage: { findMany: m.list } },
}));
import * as route from './route';
const { GET } = route;
describe("Official admin catalogue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.session.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
    m.list.mockResolvedValue([]);
  });
  it("lists official and historical packages for audit", async () => {
    expect((await GET()).status).toBe(200);
    expect(m.list).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ catalogueSlot: "asc" }, { createdAt: "asc" }],
      }),
    );
  });
  it.each(["CUSTOMER", "PARTNER"])(
    "rejects %s management access before database queries",
    async (role) => {
      m.session.mockResolvedValue({ user: { id: "other", role } });
      expect((await GET()).status).toBe(403);
      expect(m.list).not.toHaveBeenCalled();
    },
  );
  it("rejects anonymous catalogue access", async () => {
    m.session.mockResolvedValue(null);
    expect((await GET()).status).toBe(403);
  });
  it("exports no ordinary creation handler (Next rejects unsupported POST)", () => {
    expect('POST' in route).toBe(false);
  });
});
