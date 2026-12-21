import { createStripeTestCheckout, stripeTestRequested, requireStripeTestConfiguration, requireStripeTestOrigin, verifyStripeTestDatabase } from "@/lib/payments/stripe-test.server";
import { requireOrdinaryIdentity, FixtureDenied } from "@/lib/local-health-fixture";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { quoteCheckout } from "@/lib/payments/quote";
import { PaymentUnavailableError } from "@/lib/payments/provider";
import { catalogueError } from "@/lib/catalogue-api";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "CUSTOMER")
    return NextResponse.json(
      { error: "Customer account required" },
      { status: 403 },
    );
  try {
    requireOrdinaryIdentity(session.user.id, session.user.email);
    const key = req.headers.get("Idempotency-Key");
    if (!key || !/^[a-zA-Z0-9_-]{8,100}$/.test(key))
      return NextResponse.json(
        { error: "Valid Idempotency-Key required" },
        { status: 400 },
      );
    if (stripeTestRequested()) {
      requireStripeTestOrigin(req);
      await verifyStripeTestDatabase();
      const quote = await quoteCheckout(await req.json(), session.user.id);
      return NextResponse.json(await createStripeTestCheckout(quote, session.user.id, key), { headers: { "Cache-Control": "private, no-store" } });
    }
    const quote = await quoteCheckout(await req.json(), session.user.id);
    const requestHash = createHash("sha256")
      .update(JSON.stringify(quote))
      .digest("hex");
    const attempt = await prisma.paymentAttempt.upsert({
      where: {
        userId_idempotencyKey: { userId: session.user.id, idempotencyKey: key },
      },
      update: {},
      create: {
        userId: session.user.id,
        idempotencyKey: key,
        requestHash,
        amount: quote.total,
        provider: "AMBANK",
        status: "UNSUPPORTED",
        failureCode: "AMBANK_NOT_CONFIGURED",
      },
    });
    if (attempt.requestHash !== requestHash)
      return NextResponse.json(
        {
          error:
            "This checkout key was used for different details. Start a new checkout.",
        },
        { status: 409 },
      );
    // No payment or order is created until AmBank's verified protocol is implemented.
    const error = new PaymentUnavailableError();
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        attemptId: attempt.id,
        status: attempt.status,
      },
      { status: 503 },
    );
  } catch (error) {
    if (error instanceof FixtureDenied) return NextResponse.json({ error: "Fixture checkout forbidden" }, { status: 403 });
    return catalogueError(error);
  }
}

export async function GET() {
  let mode = "UNAVAILABLE";
  if (stripeTestRequested()) { try { requireStripeTestConfiguration(); mode = "STRIPE_TEST"; } catch { /* fail closed */ } }
  return NextResponse.json({ mode }, { headers: { "Cache-Control": "no-store" } });
}
