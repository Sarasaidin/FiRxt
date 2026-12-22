"use client";
import { useEffect, useState } from "react";
export function useCheckoutGateway() {
  const [mode, setMode] = useState("UNAVAILABLE");
  const testMode = mode === "STRIPE_TEST" || mode === "STRIPE_HOSTED_TEST";
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/checkout/session", { cache: "no-store", signal: controller.signal })
      .then(async response => { if (response.ok) setMode((await response.json()).mode); })
      .catch(() => { /* default unavailable */ });
    return () => controller.abort();
  }, []);
  return { testMode, message: mode === "STRIPE_HOSTED_TEST"
    ? "Stripe test mode - use synthetic test details only. No real money is charged. Test orders are not real purchases."
    : testMode
    ? "Stripe test mode ? use test payment details only. No real money is charged. Test checkout supports undiscounted pickup and clinic visits."
    : mode === "STRIPE" ? "Secure payment through Stripe. Your order is confirmed after payment verification."
    : "Payments are currently unavailable. No payment or booking will be confirmed." };
}
