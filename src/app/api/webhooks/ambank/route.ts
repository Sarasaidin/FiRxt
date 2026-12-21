import { NextResponse } from "next/server";
import { activePaymentProvider } from "@/lib/payments/ambank";
export async function POST(req: Request) {
  try {
    await activePaymentProvider.verifyNotification(
      await req.text(),
      req.headers,
    );
  } catch {
    // Without a verified signature contract, no notification is trusted.
    return NextResponse.json(
      { error: "AmBank notification verification is not configured" },
      { status: 503 },
    );
  }
  return NextResponse.json(
    { error: "AmBank settlement is not implemented" },
    { status: 503 },
  );
}
