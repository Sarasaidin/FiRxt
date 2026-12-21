import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), quote: vi.fn(), identity: vi.fn(), upsert: vi.fn(), update: vi.fn(), create: vi.fn(), retrieve: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: m.identity, paymentAttempt: { upsert: m.upsert, updateMany: m.update } } }));
vi.mock("@/lib/payments/quote", () => ({ quoteCheckout: m.quote }));
vi.mock("@/lib/stripe", () => ({ stripe: { checkout: { sessions: { create: m.create, retrieve: m.retrieve } } } }));
import { GET, POST } from "@/app/api/checkout/session/route";
import { requireStripeTestConfiguration } from "./stripe-test.server";
const quote = { partnerId: "clinic", lines: [{ id: "package", type: "BLOOD_TEST_PACKAGE", name: "Synthetic package", quantity: 1, unitPrice: 5000, includedTests: [{ code: "SYNTHETIC", name: "Synthetic" }] }], subtotal: 5000, discountAmount: 0, total: 5000, currency: "MYR", fulfillmentType: "IN_STORE_VISIT", addressId: null, appointmentInformation: null };
function request(headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/checkout/session", { method: "POST", headers: { Origin: "http://localhost:3000", "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json", "Idempotency-Key": "test-checkout-key", ...headers }, body: JSON.stringify({ items: [{ id: "package", type: "BLOOD_TEST_PACKAGE", quantity: 1 }] }) });
}
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-21T02:00:00Z"));
  for (const [key, value] of Object.entries({ NODE_ENV: "development", FIRXT_STRIPE_TEST: "v1", FIRXT_LOCAL_LAUNCHER: "v1", NEXTAUTH_URL: "http://localhost:3000", NEXT_PUBLIC_APP_URL: "http://localhost:3000", DATABASE_URL: "postgresql://test:test@[::1]:5432/firxt_dev", STRIPE_SECRET_KEY: "sk_test_SYNTHETICONLY", STRIPE_WEBHOOK_SECRET: "whsec_SYNTHETICONLY" })) vi.stubEnv(key, value);
  m.session.mockResolvedValue({ user: { id: "customer", role: "CUSTOMER" } });
  m.quote.mockResolvedValue(structuredClone(quote));
  m.identity.mockResolvedValue([{ address: "::1", port: 5432, database: "firxt_dev" }]);
  m.upsert.mockImplementation(async ({ create }) => ({ ...create, id: "attempt", createdAt: new Date(), providerTransactionId: null }));
  m.update.mockResolvedValue({ count: 1 });
  m.create.mockImplementation(async params => ({ id: "cs_test_SYNTHETIC", livemode: false, status: "open", url: "https://checkout.stripe.com/c/test_synthetic", currency: "myr", amount_total: 5000, metadata: params.metadata }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
it("creates a test session from server pricing with fixed redirects, idempotency and catalogue fingerprint", async () => {
  const response = await POST(request()); expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ testMode: true, attemptId: "attempt" });
  const [params, options] = m.create.mock.calls[0];
  expect(params.line_items[0].price_data.unit_amount).toBe(5000);
  expect(params.line_items[0].price_data.product_data.metadata).toMatchObject({ type: "BLOOD_TEST_PACKAGE", bloodTestPackageId: "package", catalogueFingerprint: expect.any(String) });
  expect(params.metadata).toMatchObject({ userId: "customer", partnerId: "clinic", checkoutFlow: "LOCAL_STRIPE_TEST_V1", attemptId: "attempt" });
  expect(params.success_url).toBe("http://localhost:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}");
  expect(params.payment_method_types).toBeUndefined(); expect(options.idempotencyKey).toBe("local-stripe-attempt");
  expect(m.update).toHaveBeenCalled();
});
it.each([
  ["NODE_ENV", "production"], ["FIRXT_LOCAL_LAUNCHER", ""], ["STRIPE_SECRET_KEY", "sk_live_SYNTHETICONLY"],
  ["STRIPE_WEBHOOK_SECRET", ""], ["DATABASE_URL", "postgresql://test:test@example.invalid:5432/firxt_dev"],
  ["DATABASE_URL", "postgresql://test:test@[::1]:5432/other"], ["DATABASE_URL", "postgresql://test:test@localhost:5432/firxt_dev"],
  ["NEXT_PUBLIC_APP_URL", "https://example.invalid"],
])("rejects invalid local configuration %s before database/provider calls", async (key, value) => {
  vi.stubEnv(key, value); expect((await POST(request())).status).toBe(503);
  expect(m.identity).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
it("accepts restricted test keys", () => { vi.stubEnv("STRIPE_SECRET_KEY", "rk_test_SYNTHETICONLY"); expect(() => requireStripeTestConfiguration()).not.toThrow(); });
it("rejects SQL identity drift before quoting or creating attempts", async () => {
  m.identity.mockResolvedValue([{ address: "::1", port: 5432, database: "wrong" }]);
  expect((await POST(request())).status).toBe(503); expect(m.quote).not.toHaveBeenCalled(); expect(m.upsert).not.toHaveBeenCalled();
});
it.each<Record<string, string>>([{ Origin: "http://evil.invalid" }, { "Sec-Fetch-Site": "cross-site" }, { "Content-Type": "text/plain" }])("rejects cross-origin/non-JSON requests", async headers => {
  expect((await POST(request(headers))).status).toBe(403); expect(m.identity).not.toHaveBeenCalled();
});
it.each([null, { user: { id: "staff", role: "PARTNER" } }, { user: { id: "local-frpe04-health-v1-patient", role: "CUSTOMER" } }])("denies unauthenticated, staff and fixture identities", async session => {
  m.session.mockResolvedValue(session); expect([401,403]).toContain((await POST(request())).status); expect(m.identity).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
it.each([{ discountAmount: 1 }, { fulfillmentType: "HOME_DELIVERY" }, { appointmentInformation: "Not supported" }])("fails unsupported options before a payment attempt", async change => {
  m.quote.mockResolvedValue({ ...quote, ...change }); expect((await POST(request())).status).toBe(422); expect(m.upsert).not.toHaveBeenCalled();
});
it("rejects old AmBank keys rather than converting attempts", async () => {
  m.upsert.mockImplementation(async ({ create }) => ({ ...create, provider: "AMBANK" })); expect((await POST(request())).status).toBe(409); expect(m.create).not.toHaveBeenCalled();
});
it("retries an uncertain response with identical provider parameters and idempotency key", async () => {
  const createdAt = new Date(); m.upsert.mockImplementation(async ({ create }) => ({ ...create, id: "attempt", createdAt }));
  m.create.mockRejectedValueOnce(new Error("secret must not escape"));
  const failure = await POST(request()); expect(failure.status).toBe(503); expect(await failure.text()).not.toContain("secret must not escape");
  vi.advanceTimersByTime(60_000); expect((await POST(request())).status).toBe(200);
  expect(m.create.mock.calls[1]).toEqual(m.create.mock.calls[0]);
});
it("retrieves the persisted session instead of creating another", async () => {
  m.upsert.mockImplementation(async ({ create }) => ({ ...create, id: "attempt", createdAt: new Date(), providerTransactionId: "cs_test_EXISTING" }));
  m.retrieve.mockImplementation(async id => ({ id, livemode: false, status: "open", currency: "myr", amount_total: 5000, url: "https://checkout.stripe.com/c/test_existing", metadata: { attemptId: "attempt", requestHash: m.upsert.mock.calls[0][0].create.requestHash } }));
  expect((await POST(request())).status).toBe(200); expect(m.create).not.toHaveBeenCalled();
});
it("does not replay old uncertain attempts beyond the fixed retry window", async () => {
  m.upsert.mockImplementation(async ({ create }) => ({ ...create, id: "attempt", createdAt: new Date(Date.now()-26*60_000) }));
  expect((await POST(request())).status).toBe(409); expect(m.create).not.toHaveBeenCalled();
});
it.each([{ livemode: true }, { amount_total: 1 }, { status: "expired" }, { url: "https://evil.invalid" }])("rejects inconsistent Stripe responses", async change => {
  m.create.mockImplementation(async params => ({ id: "cs_test_SYNTHETIC", livemode: false, status: "open", url: "https://checkout.stripe.com/c/test_synthetic", currency: "myr", amount_total: 5000, metadata: params.metadata, ...change }));
  expect((await POST(request())).status).toBe(409); expect(m.update).not.toHaveBeenCalled();
});
it("publishes only readiness, never keys or database configuration", async () => {
  expect(await (await GET()).json()).toEqual({ mode: "STRIPE_TEST" }); vi.stubEnv("STRIPE_SECRET_KEY", "");
  expect(await (await GET()).json()).toEqual({ mode: "UNAVAILABLE" }); expect(m.identity).not.toHaveBeenCalled();
});

it("does not return a payment URL after a concurrent attempt-state change", async () => {
  m.update.mockResolvedValue({ count: 0 }); expect((await POST(request())).status).toBe(409);
});
