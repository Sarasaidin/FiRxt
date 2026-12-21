export function PaymentReference({
  order,
}: {
  order: {
    paymentProvider?: string | null;
    providerTransactionId?: string | null;
    stripePaymentIntentId?: string | null;
    stripeSessionId?: string | null;
    paymentStatus?: string;
  };
}) {
  const provider =
    order.paymentProvider ??
    (order.stripeSessionId || order.stripePaymentIntentId
      ? "STRIPE (historical)"
      : "Not recorded");
  const reference =
    order.providerTransactionId ??
    order.stripePaymentIntentId ??
    order.stripeSessionId;
  return (
    <div className="my-4 rounded-lg border bg-white p-4 text-sm">
      <p>Payment provider: {provider}</p>
      <p>Payment status: {order.paymentStatus}</p>
      {reference && (
        <p className="break-all">Transaction reference: {reference}</p>
      )}
    </div>
  );
}
