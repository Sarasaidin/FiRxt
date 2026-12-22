import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ upsert: vi.fn(), update: vi.fn(), create: vi.fn(), retrieve: vi.fn(), coupon: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { paymentAttempt: { upsert: m.upsert, updateMany: m.update } } }));
vi.mock("@/lib/stripe", () => ({ stripe: { checkout: { sessions: { create: m.create, retrieve: m.retrieve } }, coupons: { create: m.coupon } } }));
import { createStripeCheckout, requireStripeCheckoutConfiguration, requireStripeCheckoutOrigin } from "./stripe-checkout.server";
const quote: Parameters<typeof createStripeCheckout>[0] = { partnerId: "merchant", lines: [{ id: "product", type: "PHYSICAL", name: "Synthetic item", quantity: 2, unitPrice: 1000 }], subtotal: 2000, discountAmount: 0, promotionId: null as string | null, total: 2000, currency: "MYR", fulfillmentType: "IN_STORE_PICKUP", addressId: null as string | null, appointmentInformation: null };
function response(params: { metadata: Record<string,string>; client_reference_id: string }) {
  return { id: "cs_mock", livemode: true, mode: "payment", status: "open", url: "https://checkout.stripe.com/c/mock", currency: "myr", amount_total: 2000, metadata: params.metadata, client_reference_id: params.client_reference_id };
}
beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-21T00:00:00Z"));
  for (const [key,value] of Object.entries({ NODE_ENV: "production", VERCEL_ENV: "production", FIRXT_STRIPE_TEST: "", FIRXT_STRIPE_CHECKOUT_MODE: "", FIRXT_STRIPE_TEST_CUSTOMER_IDS: "customer", FIRXT_STRIPE_TEST_PARTNER_IDS: "merchant", NEXTAUTH_URL: "https://store.example.invalid", NEXT_PUBLIC_APP_URL: "https://store.example.invalid", STRIPE_SECRET_KEY: "rk_live_SYNTHETICONLY", STRIPE_WEBHOOK_SECRET: "whsec_SYNTHETICONLY" })) vi.stubEnv(key,value);
  m.upsert.mockImplementation(async ({create}) => ({...create,id:"attempt",createdAt:new Date("2026-12-21T00:00:00Z")}));
  m.update.mockResolvedValue({count:1}); m.create.mockImplementation(async p=>response(p)); m.coupon.mockResolvedValue({id:"coupon_mock"});
});
afterEach(() => {vi.unstubAllEnvs();vi.useRealTimers();});
it("creates live Stripe checkout from the server quote with stable idempotency and no paid order", async () => {
  expect(await createStripeCheckout(quote,"customer","key12345")).toMatchObject({testMode:false,attemptId:"attempt"});
  const [params,options]=m.create.mock.calls[0];
  expect(params).toMatchObject({success_url:"https://store.example.invalid/checkout/success?session_id={CHECKOUT_SESSION_ID}",metadata:{checkoutFlow:"STRIPE_CHECKOUT_V1",userId:"customer",partnerId:"merchant"}});
  expect(params.line_items[0]).toMatchObject({quantity:2,price_data:{unit_amount:1000}});
  expect(options).toEqual({idempotencyKey:"stripe-checkout-attempt"}); expect(params.payment_method_types).toBeUndefined();
  expect(m.upsert.mock.calls[0][0].create).toMatchObject({provider:"STRIPE",status:"PENDING",amount:2000});
});
it.each([["NODE_ENV","development"],["VERCEL_ENV","preview"],["FIRXT_STRIPE_TEST","v1"],["STRIPE_SECRET_KEY","sk_test_SYNTHETICONLY"],["STRIPE_WEBHOOK_SECRET",""],["NEXTAUTH_URL","https://other.invalid"],["NEXT_PUBLIC_APP_URL","http://store.example.invalid"],["NEXT_PUBLIC_APP_URL","https://store.example.invalid/path"]])("refuses unsafe configuration %s before provider/database calls",async(key,value)=>{
  vi.stubEnv(key,value); await expect(createStripeCheckout(quote,"customer","key12345")).rejects.toThrow("not configured");expect(m.upsert).not.toHaveBeenCalled();expect(m.create).not.toHaveBeenCalled();
});
it("rejects cross-origin checkout",()=>{
  expect(()=>requireStripeCheckoutOrigin(new Request("https://store.example.invalid/api/checkout/session",{method:"POST",headers:{Origin:"https://other.invalid"}}))).toThrow("Same-origin");
});
it("uses the server-approved discount and delivery address",async()=>{
  m.create.mockImplementation(async p=>({...response(p),amount_total:1500}));
  await createStripeCheckout({...quote,total:1500,discountAmount:500,promotionId:"promo",addressId:"owned-address",fulfillmentType:"HOME_DELIVERY"},"customer","key12345");
  expect(m.coupon).toHaveBeenCalledWith({amount_off:500,currency:"myr",duration:"once"},{idempotencyKey:"stripe-discount-attempt"});
  expect(m.create.mock.calls[0][0]).toMatchObject({discounts:[{coupon:"coupon_mock"}],metadata:{promotionId:"promo",addressId:"owned-address",fulfillmentType:"HOME_DELIVERY"}});
});
it("retries an uncertain response with identical parameters",async()=>{
  m.create.mockRejectedValueOnce(new Error("sensitive SDK body"));
  await expect(createStripeCheckout(quote,"customer","key12345")).rejects.toThrow("Unable to open Stripe checkout");
  vi.advanceTimersByTime(60000);await createStripeCheckout(quote,"customer","key12345");expect(m.create.mock.calls[1]).toEqual(m.create.mock.calls[0]);
});
it("retrieves the bound session rather than creating another",async()=>{
  await createStripeCheckout(quote,"customer","key12345");const params=m.create.mock.calls[0][0];m.create.mockClear();
  m.upsert.mockImplementation(async({create})=>({...create,id:"attempt",createdAt:new Date(),providerTransactionId:"cs_mock"}));m.retrieve.mockResolvedValue(response(params));
  await createStripeCheckout(quote,"customer","key12345");expect(m.create).not.toHaveBeenCalled();expect(m.retrieve).toHaveBeenCalledWith("cs_mock");
});
it.each([{provider:"AMBANK"},{requestHash:"changed"},{status:"PAID"},{createdAt:new Date("2026-12-20T00:00:00Z")}])("rejects conflicting or stale attempts",async change=>{
  m.upsert.mockImplementation(async({create})=>({...create,id:"attempt",createdAt:new Date(),...change}));await expect(createStripeCheckout(quote,"customer","key12345")).rejects.toThrow();expect(m.create).not.toHaveBeenCalled();
});
it.each([{livemode:false},{amount_total:1},{currency:"usd"},{status:"expired"},{url:"https://other.invalid"},{client_reference_id:"other"},{metadata:{}}])("rejects inconsistent provider responses",async change=>{
  m.create.mockImplementation(async p=>({...response(p),...change}));await expect(createStripeCheckout(quote,"customer","key12345")).rejects.toThrow("could not be verified");expect(m.update).not.toHaveBeenCalled();
});
it("does not release a session URL after concurrent attempt closure",async()=>{
  m.update.mockResolvedValue({count:0});await expect(createStripeCheckout(quote,"customer","key12345")).rejects.toThrow("concurrently");
});
it("exposes only the configured origin",()=>{expect(requireStripeCheckoutConfiguration()).toBe("https://store.example.invalid");});

it("creates explicitly enabled hosted test checkout and labels its pending attempt", async () => {
  vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SYNTHETICONLY");
  m.create.mockImplementation(async p => ({ ...response(p), livemode: false }));
  expect(await createStripeCheckout(quote, "customer", "key12345")).toMatchObject({ testMode: true });
  expect(m.upsert.mock.calls[0][0].create).toMatchObject({ provider: "STRIPE_TEST", status: "PENDING" });
  expect(m.create.mock.calls[0][0].metadata).toMatchObject({ paymentMode: "test", checkoutFlow: "STRIPE_CHECKOUT_V1" });
});
it.each(["unexpected", "test"])("rejects invalid mode or live keys in test mode: %s", async mode => {
  vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", mode);
  await expect(createStripeCheckout(quote, "customer", "key12345")).rejects.toThrow("not configured");
  expect(m.upsert).not.toHaveBeenCalled();
});
it("rejects a live provider response in hosted test mode", async () => {
  vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SYNTHETICONLY");
  await expect(createStripeCheckout(quote, "customer", "key12345")).rejects.toThrow("could not be verified");
  expect(m.update).not.toHaveBeenCalled();
});
it("does not reuse a live attempt when switching to test mode", async () => {
  await createStripeCheckout(quote, "customer", "key12345"); const original=m.upsert.mock.calls[0][0].create;
  m.upsert.mockResolvedValue({ ...original, id: "attempt", createdAt: new Date() });
  m.create.mockClear(); vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SYNTHETICONLY");
  await expect(createStripeCheckout(quote, "customer", "key12345")).rejects.toThrow("different details");
  expect(m.create).not.toHaveBeenCalled();
});

it.each(["customer", "partner"])("rejects non-designated hosted test %s before writes", async kind => {
  vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SYNTHETICONLY");
  await expect(createStripeCheckout(kind === "partner" ? {...quote,partnerId:"real-merchant"} : quote,
    kind === "customer" ? "real-customer" : "customer", "key12345")).rejects.toThrow("designated synthetic accounts");
  expect(m.upsert).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
it("requires a configured synthetic scope before enabling hosted test checkout", () => {
  vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SYNTHETICONLY");
  vi.stubEnv("FIRXT_STRIPE_TEST_CUSTOMER_IDS", ""); expect(()=>requireStripeCheckoutConfiguration()).toThrow("not configured");
});
