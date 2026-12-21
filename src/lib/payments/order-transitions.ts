// Payment and refund transitions belong exclusively to verified provider handlers.
export function canUpdateFulfillment(
  order: {
    id?: string;
    localFixtureKey?: string | null;
    status: string;
    paymentStatus: string;
    fulfillmentType: string | null;
  },
  next: string,
) {
  if (order.id === "local-frpe04-health-v1-order" || order.localFixtureKey != null) return false;
  if (order.paymentStatus !== "PAID") return false;
  const ready =
    order.fulfillmentType === "IN_STORE_VISIT"
      ? "BOOKING_CONFIRMED"
      : "READY_FOR_COLLECTION";
  return (
    (order.status === "PAID" && next === ready) ||
    (order.status === ready && next === "COMPLETED")
  );
}
