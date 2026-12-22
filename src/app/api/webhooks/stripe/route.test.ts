
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  addressFind: vi.fn(), productFind: vi.fn(), identity: vi.fn(), attemptFind: vi.fn(), attemptUpdate: vi.fn(),
  constructEvent: vi.fn(),
  getHeaders: vi.fn(),

  listLineItems: vi.fn(),
  recoverPaidCheckout: vi.fn(),
  generateOrderNumber: vi.fn(),
  generateVisitNumber: vi.fn(),

  orderFindUnique: vi.fn(),
  orderUpdateMany: vi.fn(),
  transaction: vi.fn(),

  txOrderFindUnique: vi.fn(),
  partnerFindUnique: vi.fn(),
  partnerFindFirst: vi.fn(),
  bloodTestPackageFindUnique: vi.fn(),
  clinicPackageFindUnique: vi.fn(),
  orderCreate: vi.fn(),
  clinicVisitUpsert: vi.fn(),

  productUpdateMany: vi.fn(),
  promotionFindUnique: vi.fn(),
  promotionUpdate: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: mocks.getHeaders,
}));

vi.mock("@/lib/stripe", () => ({
  stripe: {
    webhooks: {
      constructEvent: mocks.constructEvent,
    },
    checkout: {
      sessions: {
        listLineItems: mocks.listLineItems,
      },
    },
    refunds: {
      list: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: mocks.identity,
    paymentAttempt: { findUnique: mocks.attemptFind, updateMany: mocks.attemptUpdate },
    order: {
      findUnique: mocks.orderFindUnique,
      updateMany: mocks.orderUpdateMany,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("@/lib/utils", () => ({
  generateOrderNumber: mocks.generateOrderNumber,
  generateVisitNumber: mocks.generateVisitNumber,
}));

vi.mock("@/lib/payment-recovery", () => ({
  recoverPaidCheckout: mocks.recoverPaidCheckout,
}));

import { POST } from "./route";
import { catalogueFingerprint } from "@/lib/payments/stripe-test.server";
import { DEFAULT_CATALOGUE_VERSION } from "@/lib/catalogue-readiness";

const packageId = "package_test_001";
const partnerId = "clinic_test_001";
const sessionId = "cs_test_package_001";

function createCheckoutEvent() {
  return {
    id: "evt_checkout_test",
    type: "checkout.session.completed",
    data: {
      object: {
        id: sessionId,
        mode: "payment",
        payment_status: "paid",
        currency: "myr",
        amount_subtotal: 15000,
        amount_total: 15000,
        payment_intent: "pi_test_package",
        metadata: {
          userId: "user_test_001",
          partnerId,
          fulfillmentType: "IN_STORE_VISIT",
        },
      },
    },
  };
}

function createPackageLineItem() {
  return {
    quantity: 1,
    currency: "myr",
    amount_subtotal: 15000,
    price: {
      unit_amount: 15000,
      product: {
        id: "stripe_product_test",
        metadata: {
          type: "BLOOD_TEST_PACKAGE",
          bloodTestPackageId: packageId,
        },
      },
    },
  };
}

function createBloodTestPackage() {
  return {
    id: packageId,
    name: "Complete Health Screening",
    isActive: true,
    approvalStatus: "APPROVED",
    visibility: "SHARED",
    ownerPartnerId: partnerId,
    preparationInstructions: "Fast for 8 hours before the test.",
    packageTests: [
      {
        labTestId: "lab_test_001",
        notes: "Required",
        sortOrder: 1,
        labTest: {
          id: "lab_test_001",
          code: "FBC",
          name: "Full Blood Count",
          description: "Measures blood cell components.",
          category: "Haematology",
        },
      },
    ],
  };
}

// Ownership/readiness test double, not a provisionable Sweet Control catalogue.
// Only supplied workbook codes are used; Glucose remains unresolved.
function createOfficialPackage() {
  const tests = [
    { code: "UMAL", name: "MicroAlb /Cre" },
    { code: "A1C", name: "HbA1c" },
    { code: "UFEM", name: "Urine FEME" },
  ];
  return {
    ...createBloodTestPackage(),
    ownerPartnerId: null,
    catalogueSlot: 3,
    defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION,
    definitionTestLabels: tests.map(test => test.name),
    packageTests: tests.map((test, sortOrder) => ({
      labTestId: `lab_${sortOrder}`, notes: null, sortOrder,
      labTest: { ...test, id: `lab_${sortOrder}`, isActive: true,
        description: null, category: null },
    })),
  };
}

function createTransactionContext() {
  return {
    order: {
      findUnique: mocks.txOrderFindUnique,
      create: mocks.orderCreate,
    },
    partner: {
      findUnique: mocks.partnerFindUnique,
      findFirst: mocks.partnerFindFirst,
    },
    bloodTestPackage: {
      findUnique: mocks.bloodTestPackageFindUnique,
    },
    clinicPackage: {
      findUnique: mocks.clinicPackageFindUnique,
    },
    clinicVisit: {
      upsert: mocks.clinicVisitUpsert,
    },
    address: { findFirst: mocks.addressFind },
    product: {
      findUnique: mocks.productFind,
      updateMany: mocks.productUpdateMany,
    },
    promotion: {
      findUnique: mocks.promotionFindUnique,
      update: mocks.promotionUpdate,
    },
  };
}

async function sendWebhook() {
  return POST(
    new Request("http://localhost/api/webhooks/stripe", {
      method: "POST",
      body: "{}",
    }),
  );
}

describe("Stripe webhook POST", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("fixture webhook rejects before line items, fulfillment or recovery/refund", async () => {
    const event = createCheckoutEvent();
    event.data.object.metadata.userId = "local-frpe04-health-v1-patient";
    mocks.constructEvent.mockReturnValue(event);
    const response = await sendWebhook();
    expect(response.status).toBeGreaterThanOrEqual(400);
    for (const fn of [mocks.listLineItems,mocks.orderCreate,mocks.clinicVisitUpsert,mocks.recoverPaidCheckout,mocks.transaction]) expect(fn).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    vi.clearAllMocks();

    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_only";

    mocks.getHeaders.mockResolvedValue(
      new Headers({ "stripe-signature": "test-signature" }),
    );

    mocks.constructEvent.mockReturnValue({
      id: "evt_test_001",
      type: "customer.created",
      data: { object: {} },
    });

    mocks.orderFindUnique.mockResolvedValue(null);
    mocks.orderUpdateMany.mockResolvedValue({ count: 0 });

    mocks.txOrderFindUnique.mockResolvedValue(null);

    mocks.partnerFindUnique.mockResolvedValue({
      id: partnerId,
      type: "CLINIC",
      status: "APPROVED",
    });
    mocks.partnerFindFirst.mockResolvedValue({ id: partnerId });

    mocks.bloodTestPackageFindUnique.mockResolvedValue(
      createBloodTestPackage(),
    );

    mocks.clinicPackageFindUnique.mockResolvedValue({
      isAvailable: true,
    });

    mocks.orderCreate.mockResolvedValue({
      id: "order_test_001",
    });

    mocks.clinicVisitUpsert.mockResolvedValue({
      id: "clinic_visit_test_001",
    });

    mocks.productUpdateMany.mockResolvedValue({ count: 1 });

    mocks.promotionFindUnique.mockResolvedValue(null);
    mocks.promotionUpdate.mockResolvedValue({});

    mocks.listLineItems.mockResolvedValue({
      has_more: false,
      data: [createPackageLineItem()],
    });

    mocks.generateOrderNumber.mockReturnValue("ORD-TEST-001");
    mocks.generateVisitNumber.mockReturnValue("VIS-TEST-001");

    mocks.recoverPaidCheckout.mockResolvedValue(undefined);

    mocks.transaction.mockImplementation(async (callback) => {
      return callback(createTransactionContext());
    });
  });

  it("fulfills a ready official system-owned package at the selected clinic with exact ordered snapshots", async () => {
    const pkg = createOfficialPackage();
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());
    mocks.bloodTestPackageFindUnique.mockResolvedValue(pkg);
    expect((await sendWebhook()).status).toBe(200);
    expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
    expect(mocks.partnerFindFirst).not.toHaveBeenCalled();
    expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
    const data = mocks.orderCreate.mock.calls[0][0].data;
    expect(data).toMatchObject({ userId: "user_test_001", partnerId });
    expect(data.items.create[0].includedTestsSnapshot).toEqual(pkg.packageTests.map(entry => ({
      labTestId: entry.labTestId, code: entry.labTest.code, name: entry.labTest.name,
      description: null, category: null, notes: null, sortOrder: entry.sortOrder,
    })));
    expect(mocks.clinicPackageFindUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { clinicId_packageId: { clinicId: partnerId, packageId } },
    }));
    expect(mocks.clinicVisitUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ orderId: "order_test_001" }),
    }));
  });

  it("fulfills partner-owned SHARED packages only after verifying their approved owner", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());
    mocks.bloodTestPackageFindUnique.mockResolvedValue({ ...createBloodTestPackage(), ownerPartnerId: "owner_clinic" });
    mocks.partnerFindFirst.mockResolvedValue({ id: "owner_clinic" });
    expect((await sendWebhook()).status).toBe(200);
    expect(mocks.partnerFindFirst).toHaveBeenCalledWith({
      where: { id: "owner_clinic", type: "CLINIC", status: "APPROVED" }, select: { id: true },
    });
    expect(mocks.orderCreate.mock.calls[0][0].data.partnerId).toBe(partnerId);
    expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
  });

  it.each([
    { catalogueSlot: null }, { catalogueSlot: 0 }, { catalogueSlot: 5 },
    { defaultCatalogueVersion: "old" }, { defaultCatalogueVersion: null },
    { ownerPartnerId: undefined }, { visibility: "PRIVATE" },
  ])("rejects missing ownership without the exact official identity: %j", async override => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());
    mocks.bloodTestPackageFindUnique.mockResolvedValue({ ...createOfficialPackage(), ...override });
    expect((await sendWebhook()).status).toBe(200);
    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(mocks.clinicVisitUpsert).not.toHaveBeenCalled();
    expect(mocks.recoverPaidCheckout).toHaveBeenCalledTimes(1);
  });

  it.each(["owner", "package"])("rejects an unapproved partner-owned %s", async failure => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());
    if (failure === "owner") mocks.partnerFindFirst.mockResolvedValue(null);
    else mocks.bloodTestPackageFindUnique.mockResolvedValue({ ...createBloodTestPackage(), approvalStatus: "PENDING" });
    expect((await sendWebhook()).status).toBe(200);
    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(mocks.recoverPaidCheckout).toHaveBeenCalledTimes(1);
  });

  it.each(["blank-code", "inactive-lab", "missing-link", "inactive-package", "unapproved-package"])("rejects an official package with %s", async failure => {
    const pkg = createOfficialPackage();
    if (failure === "blank-code") pkg.packageTests[0].labTest.code = " ";
    if (failure === "inactive-lab") pkg.packageTests[0].labTest.isActive = false;
    if (failure === "missing-link") pkg.packageTests.pop();
    if (failure === "inactive-package") pkg.isActive = false;
    if (failure === "unapproved-package") pkg.approvalStatus = "PENDING";
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());
    mocks.bloodTestPackageFindUnique.mockResolvedValue(pkg);
    expect((await sendWebhook()).status).toBe(200);
    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(mocks.recoverPaidCheckout).toHaveBeenCalledTimes(1);
  });

  it("keeps repeated official-package events idempotent", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());
    mocks.bloodTestPackageFindUnique.mockResolvedValue(createOfficialPackage());
    expect((await sendWebhook()).status).toBe(200);
    mocks.orderFindUnique.mockResolvedValue({ id: "order_test_001" });
    mocks.txOrderFindUnique.mockResolvedValue({ id: "order_test_001", paymentStatus: "PAID",
      fulfillmentType: "IN_STORE_VISIT", partner: { type: "CLINIC" }, items: [{ itemType: "BLOOD_TEST_PACKAGE" }] });
    expect((await sendWebhook()).status).toBe(200);
    expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
    expect(mocks.listLineItems).toHaveBeenCalledTimes(1);
    expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
    for (const [call] of mocks.clinicVisitUpsert.mock.calls) {
      expect(call).toMatchObject({ where: { orderId: "order_test_001" }, update: {} });
    }
  });

  it("recovers a paid checkout when the selling clinic is no longer approved", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());

    mocks.partnerFindUnique.mockResolvedValue({
      id: partnerId,
      type: "CLINIC",
      status: "SUSPENDED",
    });

    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(mocks.orderCreate).not.toHaveBeenCalled();

    expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ id: sessionId }),
      expect.stringContaining("not an approved clinic"),
    );
  });

  it("recovers a paid checkout when the clinic package offer is disabled", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());

    mocks.clinicPackageFindUnique.mockResolvedValue({
      isAvailable: false,
    });

    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(mocks.orderCreate).not.toHaveBeenCalled();

    expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ id: sessionId }),
      expect.stringContaining("no longer offered by this clinic"),
    );
  });

  it("recovers a paid checkout when a private package is purchased through another clinic", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());

    mocks.bloodTestPackageFindUnique.mockResolvedValue({
      ...createBloodTestPackage(),
      visibility: "PRIVATE",
      ownerPartnerId: "different_owner_clinic",
    });

    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(mocks.clinicPackageFindUnique).not.toHaveBeenCalled();
    expect(mocks.orderCreate).not.toHaveBeenCalled();

    expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ id: sessionId }),
      expect.stringContaining("not available through this clinic"),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });


  it("rejects a request without a Stripe signature", async () => {
    mocks.getHeaders.mockResolvedValue(new Headers());

    const response = await sendWebhook();

    expect(response.status).toBe(400);
    expect(mocks.constructEvent).not.toHaveBeenCalled();
  });

  it("rejects an invalid Stripe signature", async () => {
    mocks.constructEvent.mockImplementation(() => {
      throw new Error("Invalid signature");
    });

    const response = await sendWebhook();

    expect(response.status).toBe(400);
    expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
  });

  it("acknowledges an unhandled event without touching the database", async () => {
    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });
    expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
  });

  it("returns an error when a payment-failed database update fails", async () => {
    mocks.constructEvent.mockReturnValue({
      id: "evt_test_failed",
      type: "payment_intent.payment_failed",
      data: {
        object: { id: "pi_test_failed" },
      },
    });

    mocks.orderUpdateMany.mockRejectedValue(
      new Error("Simulated database failure"),
    );

    const response = await sendWebhook();

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Webhook handler failed",
    });
  });

  it("creates a paid order with blood-test package snapshots and a clinic visit", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());

    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });

    expect(mocks.listLineItems).toHaveBeenCalledWith(sessionId, {
      limit: 100,
      expand: ["data.price.product"],
    });

    expect(mocks.orderCreate).toHaveBeenCalledTimes(1);

    const orderCreateCall = mocks.orderCreate.mock.calls[0][0];

    expect(orderCreateCall.data).toMatchObject({
      orderNumber: "ORD-TEST-001",
      userId: "user_test_001",
      partnerId,
      status: "BOOKING_CONFIRMED",
      paymentStatus: "PAID",
      fulfillmentType: "IN_STORE_VISIT",
      subtotal: 15000,
      total: 15000,
      stripeSessionId: sessionId,
      stripePaymentIntentId: "pi_test_package",
    });

    expect(orderCreateCall.data.items.create).toEqual([
      expect.objectContaining({
        bloodTestPackage: {
          connect: { id: packageId },
        },
        quantity: 1,
        unitPrice: 15000,
        totalPrice: 15000,
        itemType: "BLOOD_TEST_PACKAGE",
        packageNameSnapshot: "Complete Health Screening",
        preparationInstructionsSnapshot:
          "Fast for 8 hours before the test.",
        includedTestsSnapshot: [
          {
            labTestId: "lab_test_001",
            code: "FBC",
            name: "Full Blood Count",
            description: "Measures blood cell components.",
            category: "Haematology",
            notes: "Required",
            sortOrder: 1,
          },
        ],
      }),
    ]);

    expect(mocks.clinicVisitUpsert).toHaveBeenCalledWith({
      where: { orderId: "order_test_001" },
      update: {},
      create: {
        visitNumber: "VIS-TEST-001",
        orderId: "order_test_001",
        status: "REGISTERED",
      },
    });

    expect(mocks.productUpdateMany).not.toHaveBeenCalled();
    expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
  });

  it("does not create a duplicate order when the Stripe session already exists", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());

    mocks.orderFindUnique.mockResolvedValue({
      id: "order_existing_001",
    });

    mocks.txOrderFindUnique.mockResolvedValue({
      id: "order_existing_001",
      paymentStatus: "PAID",
      fulfillmentType: "IN_STORE_VISIT",
      partner: {
        type: "CLINIC",
      },
      items: [
        {
          itemType: "BLOOD_TEST_PACKAGE",
        },
      ],
    });

    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });

    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(mocks.listLineItems).not.toHaveBeenCalled();

    expect(mocks.clinicVisitUpsert).toHaveBeenCalledWith({
      where: { orderId: "order_existing_001" },
      update: {},
      create: {
        visitNumber: "VIS-TEST-001",
        orderId: "order_existing_001",
        status: "REGISTERED",
      },
    });
  });

  it("recovers a paid checkout when the blood-test package is unavailable", async () => {
    mocks.constructEvent.mockReturnValue(createCheckoutEvent());

    mocks.bloodTestPackageFindUnique.mockResolvedValue(null);

    const response = await sendWebhook();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });

    expect(mocks.orderCreate).not.toHaveBeenCalled();

    expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        id: sessionId,
        payment_status: "paid",
      }),
      expect.stringContaining("unavailable or invalid"),
    );
  });
  describe("production Stripe checkout", () => {
    function liveEvent() {
      const event = createCheckoutEvent();
      return { ...event, livemode: true, data: { object: { ...event.data.object, livemode: true,
        client_reference_id: "attempt", metadata: { ...event.data.object.metadata, checkoutFlow: "STRIPE_CHECKOUT_V1", attemptId: "attempt", requestHash: "synthetic-hash" } } } };
    }
    beforeEach(() => {
      for (const [key,value] of Object.entries({ NODE_ENV: "production", VERCEL_ENV: "production", FIRXT_STRIPE_TEST: "", FIRXT_STRIPE_CHECKOUT_MODE: "", NEXTAUTH_URL: "https://store.example.invalid", NEXT_PUBLIC_APP_URL: "https://store.example.invalid", STRIPE_SECRET_KEY: "rk_live_SYNTHETICONLY", STRIPE_WEBHOOK_SECRET: "whsec_SYNTHETICONLY" })) vi.stubEnv(key,value);
      mocks.attemptFind.mockResolvedValue({ id: "attempt", provider: "STRIPE", userId: "user_test_001", requestHash: "synthetic-hash", amount: 15000, providerTransactionId: sessionId });
      mocks.attemptUpdate.mockResolvedValue({ count: 1 });
      const pkg = createOfficialPackage(); mocks.bloodTestPackageFindUnique.mockResolvedValue(pkg);
      const line = createPackageLineItem();
      mocks.listLineItems.mockResolvedValue({ has_more: false, data: [{ ...line, price: { ...line.price, product: { ...line.price.product, metadata: { ...line.price.product.metadata,
        catalogueFingerprint: catalogueFingerprint(pkg.name, pkg.packageTests.map(e=>({code:e.labTest.code,name:e.labTest.name}))) } } } }] });
      mocks.constructEvent.mockReturnValue(liveEvent());
    });
    it("fulfills an official package for the selected clinic with ordered snapshots and a paid attempt",async()=>{
      mocks.orderFindUnique.mockResolvedValueOnce(null).mockResolvedValue({id:"order_test_001",userId:"user_test_001",paymentStatus:"PAID"});
      expect((await sendWebhook()).status).toBe(200);
      expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
      const data=mocks.orderCreate.mock.calls[0][0].data;
      expect(data).toMatchObject({partnerId,paymentStatus:"PAID",paymentProvider:"STRIPE",fulfillmentType:"IN_STORE_VISIT"});
      expect(data.items.create[0].includedTestsSnapshot.map((t:{code:string})=>t.code)).toEqual(["UMAL","A1C","UFEM"]);
      expect(mocks.attemptUpdate).toHaveBeenCalledWith(expect.objectContaining({data:{status:"PAID",orderId:"order_test_001"}}));
      expect(mocks.identity).not.toHaveBeenCalled();
    });
    it("does not fulfill duplicate deliveries twice",async()=>{
      expect((await sendWebhook()).status).toBe(200);
      mocks.orderFindUnique.mockResolvedValue({id:"order_test_001",userId:"user_test_001",paymentStatus:"PAID"});
      expect((await sendWebhook()).status).toBe(200);expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
    });
    it.each(["checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"])("handles %s",async type=>{
      mocks.constructEvent.mockReturnValue({...liveEvent(),type});expect((await sendWebhook()).status).toBe(200);
      if(type.endsWith("succeeded")) expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
      else {expect(mocks.orderCreate).not.toHaveBeenCalled();expect(mocks.attemptUpdate).toHaveBeenCalledWith(expect.objectContaining({data:{status:type.endsWith("expired")?"CANCELLED":"FAILED"}}));}
    });
    it("waits for delayed payment confirmation",async()=>{
      const event=liveEvent();event.data.object.payment_status="unpaid";mocks.constructEvent.mockReturnValue(event);
      expect((await sendWebhook()).status).toBe(200);expect(mocks.orderCreate).not.toHaveBeenCalled();
    });
    it.each(["test-event","test-session","wrong-user","wrong-hash","wrong-amount","wrong-session"])("rejects %s before fulfillment",async failure=>{
      const event=liveEvent();
      if(failure==="test-event")event.livemode=false;
      if(failure==="test-session")event.data.object.livemode=false;
      if(failure==="wrong-user")event.data.object.metadata.userId="other";
      if(failure==="wrong-hash")event.data.object.metadata.requestHash="wrong";
      if(failure==="wrong-amount")event.data.object.amount_total=1;
      if(failure==="wrong-session")event.data.object.id="other";
      mocks.constructEvent.mockReturnValue(event);expect((await sendWebhook()).status).toBe(500);
      expect(mocks.orderCreate).not.toHaveBeenCalled();expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
    });
    it("recovers a paid session instead of granting changed laboratory entitlements",async()=>{
      const pkg=createOfficialPackage();pkg.packageTests.reverse();mocks.bloodTestPackageFindUnique.mockResolvedValue(pkg);
      expect((await sendWebhook()).status).toBe(200);expect(mocks.orderCreate).not.toHaveBeenCalled();expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(expect.anything(),"Purchased package definition changed during checkout");
    });
    it.each([true,false])("validates delivery address ownership at fulfillment: %s",async owned=>{
      const event=liveEvent();
      const metadata={...event.data.object.metadata,fulfillmentType:"HOME_DELIVERY",addressId:"delivery-address",promotionId:"promo"};
      mocks.constructEvent.mockReturnValue({...event,data:{object:{...event.data.object,amount_total:14000,metadata}}});
      mocks.attemptFind.mockResolvedValue({id:"attempt",provider:"STRIPE",userId:"user_test_001",requestHash:"synthetic-hash",amount:14000,providerTransactionId:sessionId});
      mocks.addressFind.mockResolvedValue(owned?{id:"delivery-address"}:null);
      mocks.productFind.mockResolvedValue({id:"product",partnerId,isActive:true});
      mocks.promotionFindUnique.mockResolvedValue({id:"promo"});
      mocks.listLineItems.mockResolvedValue({has_more:false,data:[{quantity:1,currency:"myr",amount_subtotal:15000,price:{unit_amount:15000,product:{id:"stripe_product",metadata:{type:"PHYSICAL",productId:"product"}}}}]});
      expect((await sendWebhook()).status).toBe(200);
      expect(mocks.addressFind).toHaveBeenCalledWith({where:{id:"delivery-address",userId:"user_test_001"},select:{id:true}});
      if(owned){
        expect(mocks.orderCreate.mock.calls[0][0].data).toMatchObject({fulfillmentType:"HOME_DELIVERY",addressId:"delivery-address",promotionId:"promo",discountAmount:1000,total:14000});
        expect(mocks.productUpdateMany).toHaveBeenCalledTimes(1);expect(mocks.promotionUpdate).toHaveBeenCalledTimes(1);
      }else{expect(mocks.orderCreate).not.toHaveBeenCalled();expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(expect.anything(),"Delivery address is unavailable");}
    });
    describe("explicit hosted test checkout", () => {
      function testEvent() {
        const event=liveEvent();
        return { ...event, livemode:false, data:{object:{...event.data.object,livemode:false,
          metadata:{...event.data.object.metadata,paymentMode:"test"}}} };
      }
      beforeEach(() => {
        vi.stubEnv("FIRXT_STRIPE_TEST_CUSTOMER_IDS","user_test_001");vi.stubEnv("FIRXT_STRIPE_TEST_PARTNER_IDS",partnerId);
        vi.stubEnv("FIRXT_STRIPE_CHECKOUT_MODE","test");vi.stubEnv("STRIPE_SECRET_KEY","sk_test_SYNTHETICONLY");
        mocks.attemptFind.mockResolvedValue({id:"attempt",provider:"STRIPE_TEST",userId:"user_test_001",requestHash:"synthetic-hash",amount:15000,providerTransactionId:sessionId});
        mocks.constructEvent.mockReturnValue(testEvent());
      });
      it("labels verified simulated orders and remains idempotent",async()=>{
        expect((await sendWebhook()).status).toBe(200);
        expect(mocks.orderCreate.mock.calls[0][0].data).toMatchObject({paymentProvider:"STRIPE_TEST",partnerId});
        mocks.orderFindUnique.mockResolvedValue({id:"order_test_001",userId:"user_test_001",paymentStatus:"PAID"});
        expect((await sendWebhook()).status).toBe(200);expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
        expect(mocks.attemptUpdate).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({provider:"STRIPE_TEST"}),data:{status:"PAID",orderId:"order_test_001"}}));
      });
      it.each(["live-event","live-session","unbound","wrong-attempt-mode","non-designated"])("rejects %s without fulfillment",async failure=>{
        const event=testEvent();
        if(failure==="live-event")event.livemode=true;
        if(failure==="live-session")event.data.object.livemode=true;
        if(failure==="non-designated")vi.stubEnv("FIRXT_STRIPE_TEST_CUSTOMER_IDS","different-synthetic-customer");
        if(failure==="unbound")event.data.object.metadata.paymentMode="";
        if(failure==="wrong-attempt-mode")mocks.attemptFind.mockResolvedValue({id:"attempt",provider:"STRIPE",userId:"user_test_001",requestHash:"synthetic-hash",amount:15000,providerTransactionId:sessionId});
        mocks.constructEvent.mockReturnValue(event);expect((await sendWebhook()).status).toBe(500);
        expect(mocks.orderCreate).not.toHaveBeenCalled();expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
      });
    });
    it("continues to process a verified legacy session without a new attempt",async()=>{
      const event=createCheckoutEvent();mocks.constructEvent.mockReturnValue({...event,livemode:true,data:{object:{...event.data.object,livemode:true}}});
      expect((await sendWebhook()).status).toBe(200);expect(mocks.attemptFind).not.toHaveBeenCalled();expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
    });
  });
  describe("local Stripe test flow", () => {
    function localEvent() {
      const event = createCheckoutEvent();
      return { ...event, livemode: false, data: { object: { ...event.data.object, livemode: false,
        client_reference_id: "attempt", metadata: { ...event.data.object.metadata, checkoutFlow: "LOCAL_STRIPE_TEST_V1", attemptId: "attempt", requestHash: "synthetic-hash" } } } };
    }
    beforeEach(() => {
      for (const [key,value] of Object.entries({ NODE_ENV: "development", FIRXT_STRIPE_TEST: "v1", FIRXT_LOCAL_LAUNCHER: "v1", NEXTAUTH_URL: "http://localhost:3000", NEXT_PUBLIC_APP_URL: "http://localhost:3000", DATABASE_URL: "postgresql://test:test@[::1]:5432/firxt_dev", STRIPE_SECRET_KEY: "sk_test_SYNTHETICONLY", STRIPE_WEBHOOK_SECRET: "whsec_SYNTHETICONLY" })) vi.stubEnv(key,value);
      mocks.identity.mockResolvedValue([{ address: "::1", port: 5432, database: "firxt_dev" }]);
      mocks.attemptFind.mockResolvedValue({ id: "attempt", provider: "STRIPE", userId: "user_test_001", requestHash: "synthetic-hash", amount: 15000, providerTransactionId: sessionId });
      mocks.attemptUpdate.mockResolvedValue({ count: 1 });
      const line = createPackageLineItem();
      mocks.listLineItems.mockResolvedValue({ has_more: false, data: [{ ...line, price: { ...line.price, product: { ...line.price.product, metadata: { ...line.price.product.metadata,
        catalogueFingerprint: catalogueFingerprint("Complete Health Screening", [{ code: "FBC", name: "Full Blood Count" }]) } } } }] });
      mocks.constructEvent.mockReturnValue(localEvent());
    });
    it("creates the order only after verified test payment and reconciles the attempt", async () => {
      mocks.orderFindUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: "order_test_001", userId: "user_test_001", paymentStatus: "PAID" });
      expect((await sendWebhook()).status).toBe(200);
      expect(mocks.orderCreate).toHaveBeenCalledTimes(1); expect(mocks.clinicVisitUpsert).toHaveBeenCalledTimes(1);
      expect(mocks.attemptUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "PAID", orderId: "order_test_001" } }));
    });
    it.each([false, true])("checks the official package fingerprint before fulfillment (changed=%s)", async changed => {
      const pkg = createOfficialPackage();
      const fingerprint = catalogueFingerprint(pkg.name, pkg.packageTests.map(({ labTest }) => ({
        code: labTest.code, name: labTest.name,
      })));
      const line = createPackageLineItem();
      mocks.listLineItems.mockResolvedValue({ has_more: false, data: [{ ...line,
        price: { ...line.price, product: { ...line.price.product,
          metadata: { ...line.price.product.metadata, catalogueFingerprint: fingerprint },
        } },
      }] });
      if (changed) pkg.packageTests.reverse();
      mocks.bloodTestPackageFindUnique.mockResolvedValue(pkg);
      expect((await sendWebhook()).status).toBe(200);
      if (changed) {
        expect(mocks.orderCreate).not.toHaveBeenCalled();
        expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(expect.anything(), "Purchased package definition changed during checkout");
      } else {
        expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
        expect(mocks.clinicVisitUpsert).toHaveBeenCalledTimes(1);
        expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
      }
    });
    it("handles delayed payment success with the same fulfillment path", async () => {
      mocks.constructEvent.mockReturnValue({ ...localEvent(), type: "checkout.session.async_payment_succeeded" });
      expect((await sendWebhook()).status).toBe(200); expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
    });
    it("does not fulfill an unpaid completed session", async () => {
      const event=localEvent();event.data.object.payment_status="unpaid";mocks.constructEvent.mockReturnValue(event);
      expect((await sendWebhook()).status).toBe(200); expect(mocks.orderCreate).not.toHaveBeenCalled(); expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
    });
    it.each(["checkout.session.async_payment_failed", "checkout.session.expired"])("closes a pending attempt without creating an order: %s", async type => {
      mocks.constructEvent.mockReturnValue({ ...localEvent(), type });
      expect((await sendWebhook()).status).toBe(200); expect(mocks.orderCreate).not.toHaveBeenCalled();
      expect(mocks.attemptUpdate).toHaveBeenCalledWith({ where: { id: "attempt", status: "PENDING" }, data: { status: type.endsWith("expired") ? "CANCELLED" : "FAILED" } });
    });
    it.each(["live", "wrong-amount", "wrong-user", "wrong-session", "fixture", "database"])("rejects %s without order or recovery", async failure => {
      const event=localEvent();
      if (failure === "live") event.livemode=true;
      if (failure === "wrong-amount") event.data.object.amount_total=1;
      if (failure === "wrong-user") event.data.object.metadata.userId="other";
      if (failure === "wrong-session") event.data.object.id="cs_test_OTHER";
      if (failure === "fixture") event.data.object.metadata.userId="local-frpe04-health-v1-patient";
      if (failure === "database") mocks.identity.mockResolvedValue([{ address: "::1", port: 5432, database: "wrong" }]);
      mocks.constructEvent.mockReturnValue(event);
      expect((await sendWebhook()).status).toBe(500); expect(mocks.orderCreate).not.toHaveBeenCalled(); expect(mocks.recoverPaidCheckout).not.toHaveBeenCalled();
    });
    it("does not snapshot a changed package definition as the purchased entitlement", async () => {
      const pkg=createBloodTestPackage();pkg.name="Changed package";mocks.bloodTestPackageFindUnique.mockResolvedValue(pkg);
      expect((await sendWebhook()).status).toBe(200); expect(mocks.orderCreate).not.toHaveBeenCalled();
      expect(mocks.recoverPaidCheckout).toHaveBeenCalledWith(expect.anything(), "Purchased package definition changed during checkout");
    });
  });

});
