"use client";
import { useCheckoutGateway } from "@/components/checkout/use-checkout-gateway";
import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export function BookingPaymentButton({
  packageId,
  clinicId,
}: {
  packageId: string;
  clinicId: string;
}) {
  const gateway = useCheckoutGateway();
  const key = useRef({ selection: "", value: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState("");
  async function pay() {
    const selection = JSON.stringify([packageId, clinicId]);
    if (key.current.selection !== selection) {
      key.current = { selection, value: crypto.randomUUID() };
    }
    setBusy(true);
    setError("");
    setAttempt("");
    try {
      const res = await fetch("/api/checkout/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key.current.value,
        },
        body: JSON.stringify({
          items: [
            {
              id: packageId,
              partnerId: clinicId,
              type: "BLOOD_TEST_PACKAGE",
              quantity: 1,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to start payment. Please try again.");
        setAttempt(data.attemptId ?? "");
        return;
      }
      if (data.url) window.location.assign(data.url);
      else setError("Payment is unavailable. Your booking has not been confirmed.");
    } catch {
      setError("Unable to start payment. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3">
      <p role="status" className="rounded border border-amber-200 bg-amber-50 p-3 text-sm">
        {gateway.message}
      </p>
      <p className="text-sm text-gray-600">
        Your booking is confirmed only after payment is verified. Appointment
        arrangements follow the clinic information above.
      </p>
      <Button onClick={pay} loading={busy}>
        {gateway.testMode ? "Continue to Stripe test payment" : "Continue to payment"}
      </Button>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {attempt && (
        <Link
          href={`/checkout/result?attempt=${attempt}`}
          className="block text-brand-green"
        >
          View payment status
        </Link>
      )}
    </div>
  );
}
