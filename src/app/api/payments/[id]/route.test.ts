import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), find: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { paymentAttempt: { findFirst: mocks.find } },
}));
import { GET } from "./route";

const request = () => GET(new Request("http://localhost/api/payments/attempt?status=PAID&userId=victim"), {
  params: Promise.resolve({ id: "attempt" }),
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ user: { id: "customer" } });
});

it("rejects anonymous access before querying payment records", async () => {
  mocks.session.mockResolvedValue(null);
  expect((await request()).status).toBe(401);
  expect(mocks.find).not.toHaveBeenCalled();
});

it("scopes lookup to the session and hides missing or foreign attempts", async () => {
  mocks.find.mockResolvedValue(null);
  const response = await request();
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "Not found" });
  expect(mocks.find).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "attempt", userId: "customer" },
  }));
});

it("returns saved status, ignores forged query parameters and prohibits caching", async () => {
  const attempt = { id: "attempt", status: "UNSUPPORTED", provider: "AMBANK",
    amount: 10000, currency: "MYR", orderId: null, providerTransactionId: null };
  mocks.find.mockResolvedValue(attempt);
  const response = await request();
  expect(await response.json()).toEqual({ attempt });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const selection = mocks.find.mock.calls[0][0].select;
  expect(selection).not.toHaveProperty("requestHash");
  expect(selection).not.toHaveProperty("idempotencyKey");
  expect(selection).not.toHaveProperty("userId");
});
