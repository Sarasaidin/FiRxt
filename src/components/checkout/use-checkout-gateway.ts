"use client";
import { useEffect, useState } from "react";
export function useCheckoutGateway() {
  const [testMode, setTestMode] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/checkout/session", { cache: "no-store", signal: controller.signal })
      .then(async response => { if (response.ok) setTestMode((await response.json()).mode === "STRIPE_TEST"); })
      .catch(() => { /* default unavailable */ });
    return () => controller.abort();
  }, []);
  return { testMode, message: testMode
    ? "Stripe test mode ? use test payment details only. No real money is charged. Test checkout supports undiscounted pickup and clinic visits."
    : "Payments are currently unavailable. No payment or booking will be confirmed." };
}
