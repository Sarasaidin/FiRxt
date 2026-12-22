import { STRIPE_CHECKOUT_FLOW, stripeCheckoutTestMode, requireHostedStripeTestScope, requireStripeCheckoutConfiguration } from "@/lib/payments/stripe-checkout.server";
import { STRIPE_TEST_FLOW, stripeTestRequested, verifyStripeTestDatabase, catalogueFingerprint } from "@/lib/payments/stripe-test.server";
import { rejectFixtureInput, requireOrdinaryIdentity } from "@/lib/local-health-fixture";

import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import {
  generateOrderNumber,
  generateVisitNumber,
} from "@/lib/utils";
import { getRefundDecision } from "@/lib/payment-refund";
import { recoverPaidCheckout } from "@/lib/payment-recovery";
import { DEFAULT_CATALOGUE_VERSION, packageReady } from "@/lib/catalogue-readiness";


type VerifiedItem = {
  id: string;
  type: "PHYSICAL" | "SERVICE" | "BLOOD_TEST_PACKAGE";
  quantity: number;
  unitPrice: number;
  catalogueFingerprint?: string;
};

class RecoverableFulfillmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecoverableFulfillmentError";
  }
}

export async function POST(req: Request) {
  const body = await req.text();
  const headersList = await headers();
  const signature = headersList.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "Webhook signature configuration is missing" },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      webhookSecret
    );
  } catch {
    console.error("[Stripe Webhook] Signature verification failed");

    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 }
    );
  }

  try {
    if (stripeTestRequested()) {
      await verifyStripeTestDatabase();
      if (event.livemode !== false) throw new Error("Live event denied in local test mode");
    }
    if (process.env.VERCEL_ENV === "production") {
      requireStripeCheckoutConfiguration();
      if (event.livemode !== !stripeCheckoutTestMode()) throw new Error("Webhook payment mode mismatch");
      if (event.type.startsWith("checkout.session.")) {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.livemode !== event.livemode) throw new Error("Event/session mode mismatch");
        if (stripeCheckoutTestMode() && (session.metadata?.checkoutFlow !== STRIPE_CHECKOUT_FLOW || session.metadata?.paymentMode !== "test"))
          throw new Error("Unbound hosted test checkout denied");
      }
    }
    switch (event.type) {
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        await reconcileCheckoutAttempt(session);
        break;
      }

      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        rejectFixtureInput(session.metadata);
        if ([STRIPE_TEST_FLOW, STRIPE_CHECKOUT_FLOW].includes(session.metadata?.checkoutFlow ?? "")) {
          const attemptId = await bindCheckoutAttempt(session);
          await prisma.paymentAttempt.updateMany({ where: { id: attemptId, status: "PENDING" },
            data: { status: event.type === "checkout.session.expired" ? "CANCELLED" : "FAILED" } });
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        rejectFixtureInput(paymentIntent.metadata);

        await prisma.order.updateMany({
          where: {
            stripePaymentIntentId: paymentIntent.id,
            ...(process.env.VERCEL_ENV === "production" ? { paymentProvider: stripeCheckoutTestMode() ? "STRIPE_TEST" : "STRIPE" } : {}),
            paymentStatus: { not: "PAID" },
          },
          data: { paymentStatus: "FAILED" },
        });
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        rejectFixtureInput(charge.metadata);

        if (
          typeof charge.payment_intent === "string" &&
          charge.amount > 0 &&
          charge.amount_refunded >= 0 &&
          charge.amount_refunded <= charge.amount
        ) {
          const decision = getRefundDecision(
            charge.amount,
            charge.amount_refunded
          );

          if (decision === "FULL_REFUND") {
            await prisma.order.updateMany({
              where: {
                stripePaymentIntentId: charge.payment_intent,
                ...(process.env.VERCEL_ENV === "production" ? { paymentProvider: stripeCheckoutTestMode() ? "STRIPE_TEST" : "STRIPE" } : {}),
              },
              data: {
                paymentStatus: "REFUNDED",
                status: "REFUNDED",
              },
            });
          } else {
            console.info(
              `[Stripe Webhook] Partial refund for charge ${charge.id}; order remains unchanged.`
            );
          }
        } else {
          throw new Error(
            `Invalid refund amounts for Stripe charge ${charge.id}`
          );
        }

        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch {
    console.error("[Stripe Webhook] Handler failed");

    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 }
    );
  }
}

async function bindCheckoutAttempt(session: Stripe.Checkout.Session) {
  if (!session.metadata) throw new Error("Missing checkout metadata");
  const productionFlow = session.metadata?.checkoutFlow === STRIPE_CHECKOUT_FLOW;
  if (productionFlow) requireStripeCheckoutConfiguration();
  else await verifyStripeTestDatabase();
  const hostedTest = productionFlow && stripeCheckoutTestMode();
  const provider = hostedTest ? "STRIPE_TEST" : "STRIPE";
  if (hostedTest) requireHostedStripeTestScope(session.metadata.userId ?? "", session.metadata.partnerId ?? "");
  if (session.livemode !== (productionFlow && !hostedTest) || (hostedTest && session.metadata.paymentMode !== "test") || session.mode !== "payment" ||
      ![STRIPE_TEST_FLOW, STRIPE_CHECKOUT_FLOW].includes(session.metadata?.checkoutFlow ?? ""))
    throw new Error("Checkout mode mismatch");
  const attempt = await prisma.paymentAttempt.findUnique({ where: { id: session.metadata.attemptId || "" } });
  if (!attempt || attempt.provider !== provider || attempt.userId !== session.metadata.userId ||
      attempt.id !== session.client_reference_id || attempt.requestHash !== session.metadata.requestHash ||
      session.currency !== "myr" || session.amount_total !== attempt.amount ||
      (attempt.providerTransactionId && attempt.providerTransactionId !== session.id))
    throw new Error("Checkout attempt mismatch");
  const bound = await prisma.paymentAttempt.updateMany({ where: { id: attempt.id, provider,
    OR: [{ providerTransactionId: null }, { providerTransactionId: session.id }] }, data: { providerTransactionId: session.id } });
  if (bound.count !== 1) throw new Error("Checkout attempt changed");
  return attempt.id;
}
async function reconcileCheckoutAttempt(session: Stripe.Checkout.Session) {
  if (!session.metadata) return;
  if (![STRIPE_TEST_FLOW, STRIPE_CHECKOUT_FLOW].includes(session.metadata?.checkoutFlow ?? "")) return;
  const order = await prisma.order.findUnique({ where: { stripeSessionId: session.id }, select: { id: true, userId: true, paymentStatus: true } });
  if (order && order.userId === session.metadata.userId && order.paymentStatus === "PAID")
    await prisma.paymentAttempt.updateMany({ where: { id: session.metadata.attemptId, provider: session.metadata.checkoutFlow === STRIPE_CHECKOUT_FLOW && stripeCheckoutTestMode() ? "STRIPE_TEST" : "STRIPE", providerTransactionId: session.id },
      data: { status: "PAID", orderId: order.id } });
}

async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session
) {
  if (session.mode !== "payment" || session.payment_status !== "paid") {
    console.log(
      `[Stripe Webhook] Session ${session.id} is not a paid payment session.`
    );
    return;
  }

  if (
    session.currency !== "myr" ||
    session.amount_total === null ||
    session.amount_subtotal === null
  ) {
    throw new Error("Invalid checkout currency or amount");
  }

  rejectFixtureInput(session.metadata);
  if (stripeTestRequested() || [STRIPE_TEST_FLOW, STRIPE_CHECKOUT_FLOW].includes(session.metadata?.checkoutFlow ?? "")) await bindCheckoutAttempt(session);
  const metadata = session.metadata;
  const userId = metadata?.userId;
  const partnerId = metadata?.partnerId;
  const requestedFulfillment = metadata?.fulfillmentType;
  const promotionId = metadata?.promotionId || null;

  if (!userId || !partnerId) {
    throw new Error("Missing checkout user or partner metadata");
  }

  const existingOrder = await prisma.order.findUnique({
    where: { stripeSessionId: session.id },
    select: { id: true },
  });

  if (existingOrder) {
    await ensureClinicVisit(existingOrder.id);
    return;
  }

  // Retrieve the actual line items from Stripe, not the browser cart.
  const stripeLineItems = await stripe.checkout.sessions.listLineItems(
    session.id,
    { limit: 100, expand: ["data.price.product"] }
  );

  if (stripeLineItems.has_more || stripeLineItems.data.length === 0) {
    throw new Error("Checkout line items are empty or exceed the supported limit");
  }

  const verifiedItems: VerifiedItem[] = [];

  for (const line of stripeLineItems.data) {
    const stripeProduct = line.price?.product;

    if (
      !stripeProduct ||
      typeof stripeProduct === "string" ||
      !line.price ||
      line.price.unit_amount === null ||
      line.quantity === null ||
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      line.currency !== "myr"
    ) {
      throw new Error("Invalid Stripe checkout line item");
    }

    // Stripe can return a DeletedProduct, which has no metadata.
    if ("deleted" in stripeProduct && stripeProduct.deleted) {
      throw new Error("Stripe checkout references a deleted product");
    }

    const itemType = stripeProduct.metadata.type;

    const itemId =
      itemType === "PHYSICAL"
        ? stripeProduct.metadata.productId
        : itemType === "SERVICE"
        ? stripeProduct.metadata.serviceId
        : itemType === "BLOOD_TEST_PACKAGE"
        ? stripeProduct.metadata.bloodTestPackageId
        : undefined;

    if (
      !itemId ||
      (
        itemType !== "PHYSICAL" &&
        itemType !== "SERVICE" &&
        itemType !== "BLOOD_TEST_PACKAGE"
      )
    ) {
      throw new Error("Missing or invalid Stripe product metadata");
    }

    if (
      !Number.isSafeInteger(line.price.unit_amount) ||
      line.price.unit_amount < 0 ||
      line.amount_subtotal !== line.price.unit_amount * line.quantity
    ) {
      throw new Error("Stripe line item amount is inconsistent");
    }

    verifiedItems.push({
      id: itemId,
      type: itemType,
      quantity: line.quantity,
      unitPrice: line.price.unit_amount,
      catalogueFingerprint: stripeProduct.metadata.catalogueFingerprint,
    });
  }

  // Stripe's pre-discount line-item subtotal must match the session.
  const calculatedSubtotal = verifiedItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  if (calculatedSubtotal !== session.amount_subtotal) {
    throw new Error("Checkout subtotal does not match Stripe line items");
  }

  if (session.amount_total > session.amount_subtotal) {
    throw new Error("Unexpected checkout total");
  }

  const hasClinicVisitItem = verifiedItems.some(
    (item) =>
      item.type === "SERVICE" ||
      item.type === "BLOOD_TEST_PACKAGE"
  );

  const fulfillmentType = hasClinicVisitItem
    ? "IN_STORE_VISIT"
    : requestedFulfillment === "HOME_DELIVERY"
    ? "HOME_DELIVERY"
    : "IN_STORE_PICKUP";

  const orderStatus =
    fulfillmentType === "IN_STORE_VISIT"
      ? "BOOKING_CONFIRMED"
      : "READY_FOR_COLLECTION";

  const discountAmount =
    session.amount_subtotal - session.amount_total;

  try {
    await prisma.$transaction(
      async (tx) => {
        // Recheck inside the transaction to reduce duplicate processing.
        const duplicate = await tx.order.findUnique({
          where: { stripeSessionId: session.id },
          select: { id: true },
        });

        if (duplicate) {
          return;
        }

        const partner = await tx.partner.findUnique({
          where: { id: partnerId },
          select: {
            id: true,
            type: true,
            status: true,
            },
          });

        if (!partner || (metadata.checkoutFlow === STRIPE_CHECKOUT_FLOW && partner.status !== "APPROVED")) {
          throw new RecoverableFulfillmentError(
            `Checkout partner is unavailable: ${partnerId}`
          );
        }

        if (metadata.checkoutFlow === STRIPE_CHECKOUT_FLOW &&
            (fulfillmentType === "HOME_DELIVERY" || metadata.addressId)) {
          const address = metadata.addressId && await tx.address.findFirst({
            where: { id: metadata.addressId, userId }, select: { id: true },
          });
          if (!address) throw new RecoverableFulfillmentError("Delivery address is unavailable");
        }
        const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];

        for (const item of verifiedItems) {
          if (item.type === "PHYSICAL") {
            const product = await tx.product.findUnique({
              where: { id: item.id },
              select: {
                id: true,
                partnerId: true,
                isActive: true,
              },
            });

            if (
              !product ||
              !product.isActive ||
              product.partnerId !== partnerId
            ) {
              throw new RecoverableFulfillmentError(
                `Purchased product is unavailable or invalid: ${item.id}`
              );
            }

            orderItems.push({
              product: { connect: { id: product.id } },
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.unitPrice * item.quantity,
              itemType: "PHYSICAL",
            });
          } else if (item.type === "SERVICE") {
            const service = await tx.service.findUnique({
              where: { id: item.id },
              select: {
                id: true,
                partnerId: true,
                isActive: true,
              },
            });

            if (
              !service ||
              !service.isActive ||
              service.partnerId !== partnerId
            ) {
              throw new RecoverableFulfillmentError(
                `Purchased service is unavailable or invalid: ${item.id}`
              );
            }

            orderItems.push({
              service: { connect: { id: service.id } },
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.unitPrice * item.quantity,
              itemType: "SERVICE",
            });
          } else if (item.type === "BLOOD_TEST_PACKAGE") {
            // The merchant must be an approved clinic.
            if (
              partner.type !== "CLINIC" ||
              partner.status !== "APPROVED"
            ) {
              throw new RecoverableFulfillmentError(
                `Blood-test package merchant is not an approved clinic: ${partnerId}`
              );
            }

            const bloodTestPackage = await tx.bloodTestPackage.findUnique({
              where: { id: item.id },
              include: {
                packageTests: {
                  orderBy: { sortOrder: "asc" },
                  include: {
                    labTest: {
                      select: {
                        id: true,
                        code: true,
                        name: true,
                        description: true,
                        category: true,
                        isActive: true,
                      },
                    },
                  },
                },
              },
            });

            if (
              !bloodTestPackage ||
              !bloodTestPackage.isActive ||
              bloodTestPackage.approvalStatus !== "APPROVED"
            ) {
              throw new RecoverableFulfillmentError(
                `Purchased blood-test package is unavailable or invalid: ${item.id}`
              );
            }

            if ([STRIPE_TEST_FLOW, STRIPE_CHECKOUT_FLOW].includes(metadata.checkoutFlow) && item.catalogueFingerprint !== catalogueFingerprint(
              bloodTestPackage.name, bloodTestPackage.packageTests.map(entry => ({ code: entry.labTest.code, name: entry.labTest.name }))
            )) throw new RecoverableFulfillmentError("Purchased package definition changed during checkout");

            // Only current official system-owned packages may omit an owner.
            // The selected selling clinic and its participation are checked separately.
            const systemOwnedOfficial =
              bloodTestPackage.ownerPartnerId === null &&
              bloodTestPackage.visibility === "SHARED" &&
              [1, 2, 3, 4].includes(bloodTestPackage.catalogueSlot ?? 0) &&
              bloodTestPackage.defaultCatalogueVersion === DEFAULT_CATALOGUE_VERSION;

            if (systemOwnedOfficial && !packageReady(bloodTestPackage)) {
              throw new RecoverableFulfillmentError(
                `Official package laboratory definitions are not ready: ${item.id}`,
              );
            }

            // Partner-owned shared packages still require an approved owner clinic.
            if (
              bloodTestPackage.visibility === "SHARED" &&
              !systemOwnedOfficial &&
              (
                !bloodTestPackage.ownerPartnerId ||
                !(
                  await tx.partner.findFirst({
                    where: {
                      id: bloodTestPackage.ownerPartnerId,
                      type: "CLINIC",
                      status: "APPROVED",
                    },
                    select: { id: true },
                  })
                )
              )
            ) {
              throw new RecoverableFulfillmentError(
                `Shared blood-test package owner clinic is not approved: ${item.id}`
              );
            }

            // Private packages can only be sold by their owner clinic.
            if (
              bloodTestPackage.visibility === "PRIVATE" &&
              bloodTestPackage.ownerPartnerId !== partnerId
            ) {
              throw new RecoverableFulfillmentError(
                `Blood-test package is not available through this clinic: ${item.id}`
              );
            }

            // Confirm that the clinic still offers this package.
            const clinicOffer = await tx.clinicPackage.findUnique({
              where: {
                clinicId_packageId: {
                  clinicId: partnerId,
                  packageId: bloodTestPackage.id,
                },
              },
              select: {
                isAvailable: true,
              },
            });

            if (!clinicOffer || !clinicOffer.isAvailable) {
              throw new RecoverableFulfillmentError(
                `Blood-test package is no longer offered by this clinic: ${item.id}`
              );
            }

            // Preserve the package contents at the time of purchase.
            const includedTestsSnapshot = bloodTestPackage.packageTests.map(
              (entry) => ({
                labTestId: entry.labTestId,
                code: entry.labTest.code,
                name: entry.labTest.name,
                description: entry.labTest.description,
                category: entry.labTest.category,
                notes: entry.notes,
                sortOrder: entry.sortOrder,
              })
            );

            orderItems.push({
              bloodTestPackage: {
                connect: { id: bloodTestPackage.id },
              },
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.unitPrice * item.quantity,
              itemType: "BLOOD_TEST_PACKAGE",
              packageNameSnapshot: bloodTestPackage.name,
              includedTestsSnapshot,
              preparationInstructionsSnapshot:
                bloodTestPackage.preparationInstructions,
            });
          }
        }


        // Use the promotion only if it still exists. The paid Stripe
        // session remains the authority for the amount actually charged.
        const promotion = promotionId
          ? await tx.promotion.findUnique({
              where: { id: promotionId },
              select: { id: true },
            })
          : null;

        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId,
            partnerId,
            addressId: metadata.addressId || null,
            promotionId: promotion?.id ?? null,
            status: orderStatus,
            paymentStatus: "PAID",
            fulfillmentType,
            subtotal: session.amount_subtotal!,
            discountAmount,
            deliveryFee: 0,
            tax: 0,
            total: session.amount_total!,
            stripeSessionId: session.id,
            paymentProvider: metadata.checkoutFlow === STRIPE_CHECKOUT_FLOW && session.livemode === false ? "STRIPE_TEST" : "STRIPE",
            stripePaymentIntentId:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : null,
            items: { create: orderItems },
          },
        });

        // Conditional decrement prevents stock from going negative.
        for (const item of verifiedItems) {
          if (item.type !== "PHYSICAL") continue;

          const result = await tx.product.updateMany({
            where: {
              id: item.id,
              partnerId,
              isActive: true,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
            },
          });

          if (result.count !== 1) {
            throw new RecoverableFulfillmentError(
              `Insufficient stock or product unavailable: ${item.id}`
            );
          }
        }

        if (promotion) {
          await tx.promotion.update({
            where: { id: promotion.id },
            data: { usageCount: { increment: 1 } },
          });
        }

        if (
          partner.type === "CLINIC" &&
          fulfillmentType === "IN_STORE_VISIT" &&
          hasClinicVisitItem
        ) {
          await tx.clinicVisit.upsert({
            where: { orderId: order.id },
            update: {},
            create: {
              visitNumber: generateVisitNumber(),
              orderId: order.id,
              status: "REGISTERED",
            },
          });
        }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 15000,
      }
    );
  } catch (error) {
    // A concurrent Stripe retry may win the unique stripeSessionId race.
    // Confirm that an order now exists before treating the event as handled.
    const orderAfterError = await prisma.order.findUnique({
      where: { stripeSessionId: session.id },
      select: { id: true },
    });

    if (orderAfterError) {
      await ensureClinicVisit(orderAfterError.id);
      return;
    }

    if (error instanceof RecoverableFulfillmentError) {
      await recoverPaidCheckout(session, error.message);
      return;
    }

    throw error;
  }
}

async function ensureClinicVisit(orderId: string) {
  requireOrdinaryIdentity(orderId);
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        partner: { select: { type: true } },
        items: { select: { itemType: true } },
      },
    });

    if (
      !order ||
      order.paymentStatus !== "PAID" ||
      order.partner.type !== "CLINIC" ||
      order.fulfillmentType !== "IN_STORE_VISIT" ||
      !order.items.some(
        (item) =>
          item.itemType === "SERVICE" ||
          item.itemType === "BLOOD_TEST_PACKAGE"
      )
    ) {
      return;
    }

    await tx.clinicVisit.upsert({
      where: { orderId: order.id },
      update: {},
      create: {
        visitNumber: generateVisitNumber(),
        orderId: order.id,
        status: "REGISTERED",
      },
    });
  });
}
