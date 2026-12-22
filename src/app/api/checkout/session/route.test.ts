import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  session: vi.fn(),
  pkg: vi.fn(),
  offer: vi.fn(),
  product: vi.fn(),
  service: vi.fn(),
  attempt: vi.fn(),
  address: vi.fn(),
  create: vi.fn(), update: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    bloodTestPackage: { findFirst: m.pkg },
    clinicPackage: { findFirst: m.offer },
    product: { findUnique: m.product },
    service: { findUnique: m.service },
    paymentAttempt: { upsert: m.attempt, updateMany: m.update },
    address: { findFirst: m.address },
  },
}));
vi.mock("@/lib/stripe", () => ({ stripe: { checkout: { sessions: { create: m.create } } } }));
import { GET, POST } from "./route";
import { quoteCheckout } from "@/lib/payments/quote";
import { DEFAULT_CATALOGUE_VERSION } from '@/lib/catalogue-readiness';
const item = {
  id: "package",
  partnerId: "clinic",
  type: "BLOOD_TEST_PACKAGE",
  quantity: 1,
};
it.each(["", "  ", 123, null])("rejects invalid address ID %s", async addressId => {
  expect((await POST(request({ items: [{ id: "product", type: "PHYSICAL", quantity: 1 }], fulfillmentType: "HOME_DELIVERY", addressId }))).status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
});
function request(body: unknown = { items: [item] }, key = "checkout-key-1") {
  return new Request("https://checkout.example.invalid/api/checkout/session", {
    method: "POST",
    headers: { "Idempotency-Key": key, Origin: "https://checkout.example.invalid", "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
afterEach(() => vi.unstubAllEnvs());
beforeEach(() => {
  for (const [k,v] of Object.entries({FIRXT_STRIPE_TEST_CUSTOMER_IDS:"customer",FIRXT_STRIPE_TEST_PARTNER_IDS:"clinic",NODE_ENV:"production",VERCEL_ENV:"production",NEXTAUTH_URL:"https://checkout.example.invalid",NEXT_PUBLIC_APP_URL:"https://checkout.example.invalid",STRIPE_SECRET_KEY:"sk_live_SYNTHETICONLY",STRIPE_WEBHOOK_SECRET:"whsec_SYNTHETICONLY"})) vi.stubEnv(k,v);
  vi.clearAllMocks();
  m.session.mockResolvedValue({ user: { id: "customer", role: "CUSTOMER" } });
  m.pkg.mockResolvedValue({
    id: "package",
    name: "TEST",
    price: 10000,
    definitionTestLabels: ['Test'],
    packageTests: [{ labTest: { id: 'test', name: "Test", code: "TEST", isActive: true } }],
  });
  m.offer.mockResolvedValue({ clinicId: "clinic", priceOverride: 1 });
  m.attempt.mockImplementation(async ({ create }) => ({
    ...create,
    id: "attempt", createdAt: new Date(),
  }));
  m.update.mockResolvedValue({count:1});
  m.create.mockImplementation(async p => ({id:"cs_mock",client_reference_id:p.client_reference_id,livemode:true,status:"open",currency:"myr",amount_total:p.line_items.reduce((sum: number, line: {quantity:number;price_data:{unit_amount:number}}) => sum + line.quantity * line.price_data.unit_amount,0),url:"https://checkout.stripe.com/c/mock",metadata:p.metadata}));
  m.product.mockResolvedValue({
    id: "product",
    name: "Product",
    price: 500,
    stock: 10,
    isActive: true,
    partnerId: "clinic",
    partner: { status: "APPROVED" },
  });
  m.service.mockResolvedValue({
    id: "service",
    name: "Service",
    price: 1000,
    isActive: true,
    partnerId: "clinic",
    partner: { status: "APPROVED" },
  });
});
it("uses official price and ignores clinic override", async () => {
  const quote = await quoteCheckout(
    { items: [item] },
    "customer",
  );
  expect(quote.total).toBe(10000);
  expect(quote.lines[0].includedTests).toEqual([
    { name: "Test", code: "TEST" },
  ]);
  expect(quote.partnerId).toBe("clinic");
});
it("queries only active offers at approved clinics", async () => {
  await quoteCheckout({ items: [item] }, "customer");
  expect(m.pkg).toHaveBeenCalledWith(expect.objectContaining({where:{id:'package',catalogueSlot:{in:[1,2,3,4]},ownerPartnerId:null,defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION,isActive:true,approvalStatus:'APPROVED'}}));
  expect(m.offer).toHaveBeenCalledWith({
    where: {
      packageId: "package",
      clinicId: "clinic",
      isAvailable: true,
      clinic: { type: "CLINIC", status: "APPROVED" },
    },
  });
});
it("excludes unavailable packages", async () => {
  m.pkg.mockResolvedValue(null);
  expect((await POST(request())).status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
});
it.for([[], [{labTest:{id:'test',name:'Test',code:'',isActive:true}}], [{labTest:{id:'test',name:'Test',code:'TEST',isActive:false}}]])('refuses unverified laboratory content %#', async packageTests => {
  m.pkg.mockResolvedValue({id:'package',name:'TEST',price:10000,definitionTestLabels:['Test'],packageTests});
  await expect(quoteCheckout({items:[item]},'customer')).rejects.toThrow('Laboratory verification');
  expect(m.attempt).not.toHaveBeenCalled();
});
it("excludes clinics that do not offer the package", async () => {
  m.offer.mockResolvedValue(null);
  expect((await POST(request())).status).toBe(400);
});
it("creates a pending Stripe checkout without creating a paid order", async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({url:"https://checkout.stripe.com/c/mock",testMode:false});
  expect(m.attempt).toHaveBeenCalledWith(
    expect.objectContaining({
      create: expect.objectContaining({
        provider: "STRIPE",
        status: "PENDING",
        amount: 10000,
        userId: "customer",
      }),
    }),
  );
});
it("rejects a forged userId and binds valid attempts to authenticated user", async () => {
  expect((await POST(request({ items: [item], userId: "victim" }))).status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
  await POST(request({ items: [item] }));
  expect(m.attempt).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        userId_idempotencyKey: {
          userId: "customer",
          idempotencyKey: "checkout-key-1",
        },
      },
    }),
  );
});
it("reuses the same unique attempt key", async () => {
  await POST(request());
  await POST(request());
  expect(m.attempt.mock.calls[0][0].where).toEqual(
    m.attempt.mock.calls[1][0].where,
  );
  expect(m.attempt.mock.calls[1][0].update).toEqual({});
});
it("rejects reusing a key for different checkout details", async () => {
  m.attempt.mockResolvedValue({ requestHash: "different" });
  expect((await POST(request())).status).toBe(409);
});
it("requires authentication", async () => {
  m.session.mockResolvedValue(null);
  expect((await POST(request())).status).toBe(401);
});
it("requires customer role", async () => {
  m.session.mockResolvedValue({ user: { id: "partner", role: "PARTNER" } });
  expect((await POST(request())).status).toBe(403);
});
it("requires an idempotency key", async () => {
  expect((await POST(request(undefined, ""))).status).toBe(400);
});
it.each([0, -1, 1.5, 101])("rejects invalid quantity %s", async (quantity) => {
  expect((await POST(request({ items: [{ ...item, quantity }] }))).status).toBe(
    400,
  );
});
it("rejects duplicate items", async () => {
  expect((await POST(request({ items: [item, item] }))).status).toBe(400);
});
it("rejects home delivery for a blood test", async () => {
  expect(
    (await POST(request({ items: [item], fulfillmentType: "HOME_DELIVERY" })))
      .status,
  ).toBe(400);
});
it("quotes physical products with server price", async () => {
  const q = await quoteCheckout(
    { items: [{ id: "product", type: "PHYSICAL", quantity: 2 }] },
    "customer",
  );
  expect(q.total).toBe(1000);
  expect(q.fulfillmentType).toBe("IN_STORE_PICKUP");
});
it("quotes service appointments with server price", async () => {
  const q = await quoteCheckout(
    { items: [{ id: "service", type: "SERVICE", quantity: 1 }] },
    "customer",
  );
  expect(q.total).toBe(1000);
  expect(q.fulfillmentType).toBe("IN_STORE_VISIT");
});
it("opens Stripe checkout for physical products", async () => {
  expect(
    (
      await POST(
        request({ items: [{ id: "product", type: "PHYSICAL", quantity: 1 }] }),
      )
    ).status,
  ).toBe(200);
});
it("rejects insufficient stock", async () => {
  expect(
    (
      await POST(
        request({ items: [{ id: "product", type: "PHYSICAL", quantity: 20 }] }),
      )
    ).status,
  ).toBe(400);
});
it("rejects another customer's address", async () => {
  m.address.mockResolvedValue(null);
  expect(
    (
      await POST(
        request({
          items: [{ id: "product", type: "PHYSICAL", quantity: 1 }],
          addressId: "other",
          fulfillmentType: "HOME_DELIVERY",
        }),
      )
    ).status,
  ).toBe(404);
});

it("rejects mixing a blood test with other purchases before recording an attempt", async () => {
  const response = await POST(request({ items: [item, { id: "product", type: "PHYSICAL", quantity: 1 }] }));
  expect(response.status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
});

it("rejects discounts on official blood test pricing", async () => {
  expect((await POST(request({ items: [item], promoCode: "DISCOUNT" }))).status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
});

it("requires a delivery address before recording an attempt", async () => {
  expect((await POST(request({ items: [{ id: "product", type: "PHYSICAL", quantity: 1 }], fulfillmentType: "HOME_DELIVERY" }))).status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
});

it("validates delivery address ownership before Stripe checkout", async () => {
  m.address.mockResolvedValue({ id: "owned-address" });
  const response = await POST(request({ items: [{ id: "product", type: "PHYSICAL", quantity: 1 }], addressId: "owned-address", fulfillmentType: "HOME_DELIVERY" }));
  expect(response.status).toBe(200);
  expect(m.address).toHaveBeenCalledWith({ where: { id: "owned-address", userId: "customer" } });
});

it("never records an attempt for a malformed checkout body", async () => {
  const response = await POST(new Request("https://checkout.example.invalid/api/checkout/session", { method: "POST", headers: { "Idempotency-Key": "checkout-key-1", Origin: "https://checkout.example.invalid", "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" }, body: "{" }));
  expect(response.status).toBe(400);
  expect(m.attempt).not.toHaveBeenCalled();
});

it("fixture checkout denies before quote or payment attempt", async () => {
  vi.clearAllMocks();
  m.session.mockResolvedValue({ user:{ id:"local-frpe04-health-v1-patient",role:"CUSTOMER" } });
  const response = await POST(request({ items: [item] }));
  expect(response.status).toBeGreaterThanOrEqual(400);
  for(const fn of [m.pkg,m.offer,m.product,m.service,m.attempt,m.address]) expect(fn).not.toHaveBeenCalled();
});

it("advertises hosted test mode only with explicit opt-in and matching keys", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_SYNTHETICONLY");
  expect(await (await GET()).json()).toEqual({ mode: "UNAVAILABLE" });
  vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE", "test");
  expect(await (await GET()).json()).toEqual({ mode: "STRIPE_HOSTED_TEST" });
  expect(m.attempt).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
