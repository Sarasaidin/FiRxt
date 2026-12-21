import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), partner: vi.fn(), list: vi.fn(), create: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { partner: { findFirst: m.partner },
  product: { findMany: m.list, create: m.create }, service: { findMany: m.list, create: m.create } } }));
import * as products from "./products/route";
import * as services from "./services/route";
beforeEach(() => { vi.resetAllMocks(); m.list.mockResolvedValue([]); });
for (const [name, route] of [["product", products], ["service", services]] as const) {
  it(`${name} browsing excludes unapproved businesses`, async () => {
    await route.GET(new Request("http://localhost?partnerId=foreign"));
    expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true, partner: { status: "APPROVED" }, partnerId: "foreign" } }));
  });
  it(`${name} creation rejects another business's ID`, async () => {
    m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
    m.partner.mockResolvedValueOnce({ id: "owned" }).mockResolvedValueOnce(null);
    const res = await route.POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ partnerId: "foreign", name: "Fixture" }) }));
    expect(res.status).toBe(403);
    expect(m.partner).toHaveBeenLastCalledWith({ where: { id: "foreign", userId: "owner", status: "APPROVED" } });
    expect(m.create).not.toHaveBeenCalled();
  });
}
