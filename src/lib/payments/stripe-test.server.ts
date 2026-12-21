import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { CatalogueError } from "@/lib/blood-test-catalogue";
import type { quoteCheckout } from "./quote";

export const STRIPE_TEST_FLOW = "LOCAL_STRIPE_TEST_V1";
export function stripeTestRequested() { return process.env.FIRXT_STRIPE_TEST === "v1"; }
export function requireStripeTestConfiguration() {
  let target: URL;
  try { target = new URL(process.env.DATABASE_URL ?? ""); } catch { throw new CatalogueError("Local Stripe test configuration unavailable", 503); }
  if (!stripeTestRequested() || process.env.NODE_ENV !== "development" ||
      process.env.FIRXT_LOCAL_LAUNCHER !== "v1" || process.env.NEXTAUTH_URL !== "http://localhost:3000" ||
      process.env.NEXT_PUBLIC_APP_URL !== "http://localhost:3000" ||
      !["postgres:", "postgresql:"].includes(target.protocol) ||
      !["[::1]", "127.0.0.1"].includes(target.hostname) || target.port !== "5432" ||
      target.pathname !== "/firxt_dev" || target.hash ||
      [...target.searchParams].some(([k, v]) => k !== "schema" || v !== "public") ||
      target.searchParams.getAll("schema").length > 1 ||
      !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(process.env.STRIPE_SECRET_KEY ?? "") ||
      !/^whsec_[A-Za-z0-9]+$/.test(process.env.STRIPE_WEBHOOK_SECRET ?? ""))
    throw new CatalogueError("Local Stripe test configuration unavailable", 503);
}
export async function verifyStripeTestDatabase() {
  requireStripeTestConfiguration();
  const rows = await prisma.$queryRaw<Array<{ address: string; port: number; database: string }>>`
    SELECT inet_server_addr()::text AS address, inet_server_port() AS port, current_database() AS database`;
  if (rows.length !== 1 || !["::1", "127.0.0.1"].includes(rows[0].address) || rows[0].port !== 5432 || rows[0].database !== "firxt_dev")
    throw new CatalogueError("Local Stripe test database unavailable", 503);
}
export function requireStripeTestOrigin(req: Request) {
  if (new URL(req.url).origin !== "http://localhost:3000" || req.headers.get("origin") !== "http://localhost:3000" ||
      req.headers.get("sec-fetch-site") !== "same-origin" || req.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw new CatalogueError("Local same-origin checkout required", 403);
}
export function catalogueFingerprint(name: string, includedTests: unknown) {
  return createHash("sha256").update(JSON.stringify({ name, includedTests })).digest("hex");
}
export async function createStripeTestCheckout(quote: Awaited<ReturnType<typeof quoteCheckout>>, userId: string, key: string) {
  requireStripeTestConfiguration();
  if (quote.discountAmount || quote.fulfillmentType === "HOME_DELIVERY" || quote.addressId || quote.appointmentInformation)
    throw new CatalogueError("Local Stripe testing currently supports undiscounted pickup or clinic visits only", 422);
  const requestHash = createHash("sha256").update(JSON.stringify(quote)).digest("hex");
  const attempt = await prisma.paymentAttempt.upsert({
    where: { userId_idempotencyKey: { userId, idempotencyKey: key } }, update: {},
    create: { userId, idempotencyKey: key, requestHash, amount: quote.total, currency: "MYR", provider: "STRIPE", status: "PENDING" },
  });
  if (attempt.requestHash !== requestHash || attempt.provider !== "STRIPE")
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
      session = await stripe.checkout.sessions.create({
        mode: "payment", client_reference_id: attempt.id,
        success_url: "http://localhost:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "http://localhost:3000/cart?payment=cancelled", expires_at: expiresAt,
        metadata: { checkoutFlow: STRIPE_TEST_FLOW, attemptId: attempt.id, requestHash, userId, partnerId: quote.partnerId, fulfillmentType: quote.fulfillmentType },
        line_items: quote.lines.map(line => ({ quantity: line.quantity, price_data: {
          currency: "myr", unit_amount: line.unitPrice, product_data: { name: line.name,
            metadata: { type: line.type,
              [line.type === "PHYSICAL" ? "productId" : line.type === "SERVICE" ? "serviceId" : "bloodTestPackageId"]: line.id,
              ...(line.type === "BLOOD_TEST_PACKAGE" ? { catalogueFingerprint: catalogueFingerprint(line.name, line.includedTests) } : {}),
            },
          },
        } })),
      }, { idempotencyKey: `local-stripe-${attempt.id}` });
    }
  } catch (error) {
    if (error instanceof CatalogueError) throw error;
    // Never return/log SDK error bodies or secrets. The unchanged key is safe to retry.
    throw new CatalogueError("Unable to open Stripe test checkout. Retry with the same checkout details.", 503);
  }
  if (session.livemode !== false || session.metadata?.attemptId !== attempt.id || session.metadata?.requestHash !== requestHash ||
      session.amount_total !== quote.total || session.currency !== "myr" || session.status !== "open" || !session.url ||
      new URL(session.url).origin !== "https://checkout.stripe.com")
    throw new CatalogueError("Stripe test checkout is closed or could not be verified. Check your orders.", 409);
  const linked = await prisma.paymentAttempt.updateMany({ where: { id: attempt.id, provider: "STRIPE", status: "PENDING",
    OR: [{ providerTransactionId: null }, { providerTransactionId: session.id }] }, data: { providerTransactionId: session.id } });
  if (linked.count !== 1) throw new CatalogueError("Checkout changed concurrently. Check your orders before continuing.", 409);
  return { url: session.url, attemptId: attempt.id, testMode: true };
}
