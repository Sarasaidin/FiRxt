"use client";

import { useCheckoutGateway } from "@/components/checkout/use-checkout-gateway";
import { useCartStore } from "@/store/cart-store";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Minus,
  Plus,
  Trash2,
  ShoppingCart,
  CheckCircle2,
  XCircle,
  TicketPercent,
  Truck,
  Store,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { DeliveryAddressSelector } from "@/components/checkout/delivery-address-selector";

type FulfillmentType = "IN_STORE_PICKUP" | "HOME_DELIVERY";

export default function CartPage() {
  const gateway = useCheckoutGateway();
  const { items, removeItem, updateQuantity, subtotal, clearCart } =
    useCartStore();

  const { data: session } = useSession();
  const router = useRouter();

  const [promoCode, setPromoCode] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [promoMessage, setPromoMessage] = useState("");
  const [fulfillmentType, setFulfillmentType] =
    useState<FulfillmentType>("IN_STORE_PICKUP");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentAttempt, setPaymentAttempt] = useState("");
  const [addressSelection, setAddressSelection] = useState({ userId: "", id: "" });
  const addressId = addressSelection.userId === session?.user?.id ? addressSelection.id : "";

  const checkoutKey = useRef({ fingerprint: "", key: "" });
  const total = subtotal();
  const requiresInPersonFulfillment = items.some(
    (item) =>
      item.type === "SERVICE" ||
      item.type === "BLOOD_TEST_PACKAGE"
  );

  useEffect(() => {
    if (requiresInPersonFulfillment && fulfillmentType === "HOME_DELIVERY") {
      setFulfillmentType("IN_STORE_PICKUP");
    }
  }, [requiresInPersonFulfillment, fulfillmentType]);

  function handleApplyPromo() {
    const code = promoCode.trim().toUpperCase();

    setError("");
    setPromoMessage("");

    if (!code) {
      setError("Please enter a voucher code.");
      return;
    }

    setAppliedPromoCode(code);
    setPromoMessage(
      "Voucher applied. The final discount will be validated at checkout."
    );
  }

  function handleRemovePromo() {
    setAppliedPromoCode("");
    setPromoCode("");
    setPromoMessage("");
    setError("");
  }

  function handleFulfillmentChange(type: FulfillmentType) {
    setError("");

    if (type === "HOME_DELIVERY" && requiresInPersonFulfillment) {
      setError(
        "Home Delivery is only available for physical products. Services and blood-test packages require in-person attendance."
      );
      return;
    }

    setFulfillmentType(type);
  }

  async function handleCheckout() {
    if (!session) {
      router.push("/login?callbackUrl=/cart");
      return;
    }

    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    const partnerId = items[0]?.partnerId;

    if (!partnerId) {
      setError("Missing partner information.");
      return;
    }

    const hasDifferentPartners = items.some(
      (item) => item.partnerId !== partnerId
    );

    if (hasDifferentPartners) {
      setError("Please checkout items from one merchant at a time.");
      return;
    }

    if (fulfillmentType === "HOME_DELIVERY" && requiresInPersonFulfillment) {
      setError(
        "Home Delivery is only available for products. Please choose Reserve & Collect."
      );
      return;
    }

    try {
      setLoading(true);
      setError("");
      setPaymentAttempt("");

      if (fulfillmentType === "HOME_DELIVERY" && !addressId) {
        setError("Select or add a delivery address before continuing.");
        return;
      }
      const deliveryAddressId = fulfillmentType === "HOME_DELIVERY" ? addressId : undefined;
      const fingerprint = JSON.stringify({ items, appliedPromoCode, fulfillmentType, deliveryAddressId });
      if (checkoutKey.current.fingerprint !== fingerprint) {
        checkoutKey.current = { fingerprint, key: crypto.randomUUID() };
      }
      const res = await fetch("/api/checkout/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": checkoutKey.current.key,
        },
        body: JSON.stringify({
          fulfillmentType,
          addressId: deliveryAddressId,
          items: items.map((item) => ({
            id: item.id,
            type: item.type,
            quantity: item.quantity,
            partnerId: item.partnerId,
          })),
          promoCode: appliedPromoCode || undefined,
        }),
      });

      const raw = await res.text();

      let json: any = {};

      try {
        json = raw ? JSON.parse(raw) : {};
      } catch {
        console.error("Non-JSON checkout response:", raw);
        setError(
          "Checkout endpoint returned an invalid response. Check browser console."
        );
        return;
      }

      if (!res.ok) {
        setError(json.error ?? "Checkout failed");
        setPaymentAttempt(json.attemptId ?? "");
        return;
      }

      if (!json.url) {
        setError("Checkout session was created, but no payment URL was returned.");
        return;
      }

      window.location.href = json.url;
    } catch (err) {
      console.error("Checkout error:", err);
      setError("Unable to proceed to checkout. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <ShoppingCart className="mx-auto mb-4 h-16 w-16 text-gray-300" />

        <h1 className="mb-2 text-2xl font-bold text-gray-700">
          Your cart is empty
        </h1>

        <p className="mb-6 text-gray-500">
          Browse our partners to find health products and services.
        </p>

        <Link href="/">
          <Button>Browse Partners</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-brand-navy">
        Shopping Cart
      </h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Items */}
        <div className="space-y-3 lg:col-span-2">
          {items.map((item) => (
            <Card
              key={`${item.id}-${item.type}`}
              className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap"
            >
              {item.image ? (
                <Image
                  src={item.image}
                  alt={item.name}
                  width={72}
                  height={72}
                  className="h-16 w-16 flex-shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100 text-2xl">
                  {item.type === "SERVICE" ? "🏥" : "💊"}
                </div>
              )}

              <div className="min-w-0 flex-1 basis-[calc(100%-6rem)] sm:basis-auto">
                <p className="line-clamp-2 text-sm font-semibold text-brand-navy">
                  {item.name}
                </p>

                <p className="text-xs text-gray-500">{item.partnerName}</p>

                <p className="mt-1 font-bold text-brand-green">
                  {formatCurrency(item.price)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateQuantity(item.id, item.type, item.quantity - 1)
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-300 transition-colors hover:border-brand-green"
                >
                  <Minus className="h-3 w-3" />
                </button>

                <span className="w-6 text-center text-sm font-medium">
                  {item.quantity}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    updateQuantity(item.id, item.type, item.quantity + 1)
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-300 transition-colors hover:border-brand-green"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <p className="ml-auto w-20 text-right text-sm font-bold sm:ml-0">
                {formatCurrency(item.price * item.quantity)}
              </p>

              <button
                type="button"
                onClick={() => removeItem(item.id, item.type)}
                className="text-gray-400 transition-colors hover:text-brand-red"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          ))}

          <button
            type="button"
            onClick={clearCart}
            className="text-sm text-gray-400 transition-colors hover:text-brand-red"
          >
            Clear cart
          </button>
        </div>

        {/* Summary */}
        <div>
          <Card className="sticky top-24 p-5">
            <h2 className="mb-4 font-bold text-brand-navy">
              Order Summary
            </h2>

            {/* Fulfilment option */}
            <div className="mb-5">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Fulfilment option
              </label>

              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    handleFulfillmentChange("IN_STORE_PICKUP")
                  }
                  className={`rounded-xl border p-4 text-left transition-all ${
                    fulfillmentType === "IN_STORE_PICKUP"
                      ? "border-brand-green bg-green-50"
                      : "border-gray-200 bg-white hover:border-brand-green"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Store className="mt-0.5 h-5 w-5 text-brand-green" />

                    <div>
                      <p className="font-semibold text-brand-navy">
                        Reserve & Collect
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Reserve or pay online, then collect items or attend the
                        service in person.
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleFulfillmentChange("HOME_DELIVERY")
                  }
                  disabled={requiresInPersonFulfillment}
                  className={`rounded-xl border p-4 text-left transition-all ${
                    fulfillmentType === "HOME_DELIVERY"
                      ? "border-brand-green bg-green-50"
                      : "border-gray-200 bg-white hover:border-brand-green"
                  } ${
                    requiresInPersonFulfillment ? "cursor-not-allowed opacity-50" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Truck className="mt-0.5 h-5 w-5 text-brand-green" />

                    <div>
                      <p className="font-semibold text-brand-navy">
                        Home Delivery
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Deliver eligible products to your address.
                      </p>

                      {requiresInPersonFulfillment && (
                        <p className="mt-1 text-xs text-brand-red">
                          Not available for services.
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Voucher input */}
            {fulfillmentType === "HOME_DELIVERY" && session?.user?.id && (
              <DeliveryAddressSelector key={session.user.id} value={addressId}
                onChange={(id) => {
                  setAddressSelection({ userId: session.user.id, id });
                  setPaymentAttempt("");
                  setError("");
                }} />
            )}
            <div className="mb-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Voucher code
              </label>

              <div className="flex gap-2">
                <input
                  value={promoCode}
                  onChange={(e) =>
                    setPromoCode(e.target.value.toUpperCase())
                  }
                  placeholder="Enter code"
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-green focus:outline-none focus:ring-1 focus:ring-brand-green/20"
                />

                <Button
                  type="button"
                  onClick={handleApplyPromo}
                  variant="outline"
                >
                  Apply
                </Button>
              </div>
            </div>

            {/* Applied voucher preview */}
            {appliedPromoCode && (
              <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <div className="mt-0.5 rounded-full bg-green-100 p-1">
                      <CheckCircle2 className="h-4 w-4 text-brand-green" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-brand-navy">
                        Voucher applied
                      </p>

                      <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-brand-navy px-3 py-2 text-sm font-bold text-white">
                        <TicketPercent className="h-4 w-4" />
                        {appliedPromoCode}
                      </div>

                      {promoMessage && (
                        <p className="mt-2 text-xs text-green-700">
                          {promoMessage}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRemovePromo}
                    className="text-gray-400 transition-colors hover:text-brand-red"
                    aria-label="Remove voucher"
                  >
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-gray-100 pt-4 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(total)}</span>
              </div>

              {appliedPromoCode && (
                <div className="flex justify-between text-brand-green">
                  <span>Voucher</span>
                  <span>{appliedPromoCode}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Fulfilment</span>
                <span className="text-right text-brand-green">
                  {fulfillmentType === "IN_STORE_PICKUP"
                    ? "Reserve & Collect"
                    : "Home Delivery"}
                </span>
              </div>
            </div>

            <div className="mt-4 flex justify-between border-t border-gray-200 pt-4 font-bold text-brand-navy">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>

            {appliedPromoCode && (
              <p className="mt-2 text-xs text-gray-500">
                Final discount amount will be confirmed during checkout.
              </p>
            )}

            {error && (
              <p className="mt-2 text-xs text-brand-red">{error}</p>
            )}

            <p className="mt-3 text-sm text-amber-800">
              {gateway.message}
            </p>
            {paymentAttempt && (
              <Link className="mt-2 block text-sm text-brand-green" href={`/checkout/result?attempt=${encodeURIComponent(paymentAttempt)}`}>
                View payment status
              </Link>
            )}

            <Button
              onClick={handleCheckout}
              loading={loading}
              disabled={loading}
              className="mt-4 w-full"
              size="lg"
            >
              {loading
                ? "Redirecting..."
                : session
                ? (gateway.testMode ? "Proceed to Stripe test checkout" : "Proceed to Checkout")
                : "Sign in to Checkout"}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
