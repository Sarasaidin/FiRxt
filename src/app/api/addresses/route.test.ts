import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  session: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { address: { findMany: m.list, create: m.create } },
}));
import { GET, POST } from "./route";
const address = {
  line1: "Test address",
  city: "Test city",
  state: "Test state",
  postcode: "00000",
  country: "MY",
};
const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/addresses", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ user: { id: "customer", role: "CUSTOMER" } });
  m.list.mockResolvedValue([]);
  m.create.mockResolvedValue({ ...address, id: "new" });
});
it("lists only the authenticated customer's addresses without caching", async () => {
  const res = await GET();
  expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  expect(m.list).toHaveBeenCalledWith(
    expect.objectContaining({ where: { userId: "customer" } }),
  );
  expect(await res.json()).toEqual({ addresses: [] });
});
it.each([
  null,
  { user: { id: "p", role: "PARTNER" } },
  { user: { id: "a", role: "ADMIN" } },
])(
  "protects both address endpoints from unauthorized sessions",
  async (session) => {
    m.session.mockResolvedValue(session);
    expect((await GET()).status).toBe(session ? 403 : 401);
    expect((await post(address)).status).toBe(session ? 403 : 401);
    expect(m.create).not.toHaveBeenCalled();
    expect(m.list).not.toHaveBeenCalled();
  },
);
it("saves an address for the session with optional line 2", async () => {
  expect((await post(address)).status).toBe(201);
  expect(m.create).toHaveBeenCalledWith(
    expect.objectContaining({ data: { ...address, userId: "customer" } }),
  );
});
it.each(["line1", "city", "state", "postcode", "country"])(
  "requires %s",
  async (field) => {
    expect((await post({ ...address, [field]: "  " })).status).toBe(400);
    expect(m.create).not.toHaveBeenCalled();
  },
);
it("rejects injected ownership and default-address changes", async () => {
  expect(
    (await post({ ...address, userId: "victim", isDefault: true })).status,
  ).toBe(400);
  expect(m.create).not.toHaveBeenCalled();
});
it("rejects malformed JSON", async () => {
  expect(
    (await POST(new Request("http://localhost", { method: "POST", body: "{" })))
      .status,
  ).toBe(400);
});
