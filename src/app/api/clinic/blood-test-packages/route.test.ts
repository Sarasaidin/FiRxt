import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  session: vi.fn(),
  context: vi.fn(),
  clinic: vi.fn(),
  list: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    partner: { findFirst: m.clinic },
    bloodTestPackage: { findMany: m.list },
  },
}));
import { GET, POST } from "./route";
import { DEFAULT_CATALOGUE_VERSION } from '@/lib/catalogue-readiness';
beforeEach(() => {
  vi.clearAllMocks();
  m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
  m.context.mockResolvedValue({ activePartner: { id: "clinic" } });
  m.clinic.mockResolvedValue({ id: "clinic" });
  m.list.mockResolvedValue([]);
});
it("forbids clinic package creation", async () => {
  expect((await POST(new Request("http://localhost"))).status).toBe(403);
});
it("lists official definitions and only the selected clinic's offers", async () => {
  expect((await GET()).status).toBe(200);
  expect(m.list).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { catalogueSlot: { in: [1, 2, 3, 4] }, ownerPartnerId: null, defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION },
      include: expect.objectContaining({
        clinicLinks: { where: { clinicId: "clinic" } },
      }),
    }),
  );
});
it("revalidates clinic ownership and approval", async () => {
  m.clinic.mockResolvedValue(null);
  expect((await GET()).status).toBe(403);
  expect(m.clinic).toHaveBeenCalledWith({
    where: {
      id: "clinic",
      userId: "owner",
      type: "CLINIC",
      status: "APPROVED",
    },
  });
  expect(m.list).not.toHaveBeenCalled();
});
it("denies unauthenticated access", async () => {
  m.session.mockResolvedValue(null);
  expect((await GET()).status).toBe(401);
});
