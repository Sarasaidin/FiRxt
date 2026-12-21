import { expect, it } from "vitest";
import { canUpdateFulfillment } from "./order-transitions";
it.each(["PENDING", "FAILED", "REFUNDED"])(
  "cannot fulfill %s payment",
  (paymentStatus) => {
    expect(
      canUpdateFulfillment(
        { status: "PAID", paymentStatus, fulfillmentType: "IN_STORE_VISIT" },
        "BOOKING_CONFIRMED",
      ),
    ).toBe(false);
  },
);
it.each(["PAID", "REFUNDED", "CANCELLED"])(
  "cannot manually set payment transition %s",
  (status) => {
    expect(
      canUpdateFulfillment(
        {
          status: "PENDING_PAYMENT",
          paymentStatus: "PENDING",
          fulfillmentType: null,
        },
        status,
      ),
    ).toBe(false);
  },
);
it("allows only forward fulfillment after payment", () => {
  expect(
    canUpdateFulfillment(
      {
        status: "PAID",
        paymentStatus: "PAID",
        fulfillmentType: "IN_STORE_VISIT",
      },
      "BOOKING_CONFIRMED",
    ),
  ).toBe(true);
  expect(
    canUpdateFulfillment(
      {
        status: "BOOKING_CONFIRMED",
        paymentStatus: "PAID",
        fulfillmentType: "IN_STORE_VISIT",
      },
      "COMPLETED",
    ),
  ).toBe(true);
});
