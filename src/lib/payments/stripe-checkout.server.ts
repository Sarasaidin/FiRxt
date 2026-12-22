import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { CatalogueError } from "@/lib/blood-test-catalogue";
import { catalogueFingerprint } from "./stripe-test.server";
import type { quoteCheckout } from "./quote";

export const STRIPE_CHECKOUT_FLOW = "STRIPE_CHECKOUT_V1";
// Hosted test checkout requires an explicit setting; the local sandbox flag never enables it.
export function stripeCheckoutTestMode() {
  return process.env.FIRXT_STRIPE_CHECKOUT_MODE === "test";
}
function hostedTestIds(name: string) {
  return (process.env[name] ?? "").split(",").map(id => id.trim()).filter(Boolean);
}
export function requireHostedStripeTestScope(userId: string, partnerId: string) {
  if (stripeCheckoutTestMode() && (!hostedTestIds("FIRXT_STRIPE_TEST_CUSTOMER_IDS").includes(userId) ||
      !hostedTestIds("FIRXT_STRIPE_TEST_PARTNER_IDS").includes(partnerId)))
    throw new CatalogueError("Hosted test checkout is restricted to designated synthetic accounts", 403);
}
export function requireStripeCheckoutConfiguration() {
  let app: URL;
  let auth: URL;
  try {
    app = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "");
    auth = new URL(process.env.NEXTAUTH_URL ?? "");
  } catch { throw new CatalogueError("Stripe checkout is not configured", 503); }
  const mode = process.env.FIRXT_STRIPE_CHECKOUT_MODE || "live";
  const keyPattern = mode === "test" ? /^(sk|rk)_test_[A-Za-z0-9]+$/ : /^(sk|rk)_live_[A-Za-z0-9]+$/;
  if ((mode === "test" && (!hostedTestIds("FIRXT_STRIPE_TEST_CUSTOMER_IDS").length || !hostedTestIds("FIRXT_STRIPE_TEST_PARTNER_IDS").length)) ||
      !["live", "test"].includes(mode) || process.env.NODE_ENV !== "production" ||
      (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") ||
      process.env.FIRXT_STRIPE_TEST === "v1" ||
      app.protocol !== "https:" || app.username || app.password || app.search || app.hash || app.pathname !== "/" ||
      auth.origin !== app.origin || auth.pathname !== "/" || auth.search || auth.hash || auth.username || auth.password ||
      !keyPattern.test(process.env.STRIPE_SECRET_KEY ?? "") ||
      !/^whsec_[A-Za-z0-9]+$/.test(process.env.STRIPE_WEBHOOK_SECRET ?? ""))
    throw new CatalogueError("Stripe checkout is not configured", 503);
  return app.origin;
}
export function requireStripeCheckoutOrigin(req: Request) {
  const origin = requireStripeCheckoutConfiguration();
  if (new URL(req.url).origin !== origin || req.headers.get("origin") !== origin ||
      req.headers.get("sec-fetch-site") !== "same-origin" || req.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw new CatalogueError("Same-origin checkout required", 403);
}

export async function createStripeCheckout(quote: Awaited<ReturnType<typeof quoteCheckout>>, userId: string, key: string) {
  const origin = requireStripeCheckoutConfiguration();
  if (quote.appointmentInformation) throw new CatalogueError("Use the clinic appointment instructions; free-text checkout instructions are not supported", 422);
  requireHostedStripeTestScope(userId, quote.partnerId);
  const testMode = stripeCheckoutTestMode();
  const provider = testMode ? "STRIPE_TEST" : "STRIPE";
  const requestHash = createHash("sha256").update(JSON.stringify(testMode ? { testMode, quote } : quote)).digest("hex");
  const attempt = await prisma.paymentAttempt.upsert({
    where: { userId_idempotencyKey: { userId, idempotencyKey: key } }, update: {},
    create: { userId, idempotencyKey: key, requestHash, amount: quote.total, currency: "MYR", provider, status: "PENDING" },
  });
  if (attempt.requestHash !== requestHash || attempt.provider !== provider)
    throw new CatalogueError("This checkout key was used for different details. Start a new checkout.", 409);
  if (attempt.status !== "PENDING") throw new CatalogueError("Checkout already completed or closed. Check your orders before starting again.", 409);
  // Fixed expiry and provider idempotency key keep retries identical, including after an uncertain response.
  const expiresAt = Math.floor(attempt.createdAt.getTime() / 1000) + 3600;
  let session;
  try {
    if (attempt.providerTransactionId) session = await stripe.checkout.sessions.retrieve(attempt.providerTransactionId);
    else {
      if (Date.now() >= attempt.createdAt.getTime() + 25 * 60_000)
        throw new CatalogueError("Checkout state needs review. Wait for the original session expiry and check your orders before starting again.", 409);
      const coupon = quote.discountAmount ? await stripe.coupons.create({
        amount_off: quote.discountAmount, currency: "myr", duration: "once",
      }, { idempotencyKey: `stripe-discount-${attempt.id}` }) : null;
      session = await stripe.checkout.sessions.create({
        mode: "payment", client_reference_id: attempt.id,
        success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/cart?payment=cancelled`, expires_at: expiresAt,
        metadata: { paymentMode: testMode ? "test" : "live", checkoutFlow: STRIPE_CHECKOUT_FLOW, attemptId: attempt.id, requestHash, userId, partnerId: quote.partnerId, fulfillmentType: quote.fulfillmentType, addressId: quote.addressId ?? "", promotionId: quote.promotionId ?? "" },
        ...(coupon ? { discounts: [{ coupon: coupon.id }] } : {}),
        line_items: quote.lines.map(line => ({ quantity: line.quantity, price_data: {
          currency: "myr", unit_amount: line.unitPrice, product_data: { name: line.name,
            metadata: { type: line.type,
              [line.type === "PHYSICAL" ? "productId" : line.type === "SERVICE" ? "serviceId" : "bloodTestPackageId"]: line.id,
              ...(line.type === "BLOOD_TEST_PACKAGE" ? { catalogueFingerprint: catalogueFingerprint(line.name, line.includedTests) } : {}),
            },
          },
        } })),
      }, { idempotencyKey: `stripe-checkout-${attempt.id}` });
    }
  } catch (error) {
    if (error instanceof CatalogueError) throw error;
    // Never return/log SDK error bodies or secrets. The unchanged key is safe to retry.
    throw new CatalogueError("Unable to open Stripe checkout. Retry with the same checkout details.", 503);
  }
  if (session.livemode !== !testMode || (testMode && session.metadata?.paymentMode !== "test") || session.metadata?.checkoutFlow !== STRIPE_CHECKOUT_FLOW || session.client_reference_id !== attempt.id ||
      session.metadata?.userId !== userId || session.metadata?.partnerId !== quote.partnerId ||
      session.metadata?.attemptId !== attempt.id || session.metadata?.requestHash !== requestHash ||
      session.amount_total !== quote.total || session.currency !== "myr" || session.status !== "open" || !session.url ||
      new URL(session.url).origin !== "https://checkout.stripe.com")
    throw new CatalogueError("Stripe checkout is closed or could not be verified. Check your orders.", 409);
  const linked = await prisma.paymentAttempt.updateMany({ where: { id: attempt.id, provider, status: "PENDING",
    OR: [{ providerTransactionId: null }, { providerTransactionId: session.id }] }, data: { providerTransactionId: session.id } });
  if (linked.count !== 1) throw new CatalogueError("Checkout changed concurrently. Check your orders before continuing.", 409);
  return { url: session.url, attemptId: attempt.id, testMode };
}
