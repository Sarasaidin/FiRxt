import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export default async function PaymentResult({
  searchParams,
}: {
  searchParams: Promise<{ attempt?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const { attempt } = await searchParams;
  if (!attempt) notFound();
  const payment = await prisma.paymentAttempt.findFirst({
    where: { id: attempt, userId: session.user.id },
    include: { order: true },
  });
  if (!payment) notFound();
  const paid =
    payment.status === "PAID" && payment.order?.paymentStatus === "PAID";
  const message = paid
    ? "Payment confirmed"
    : payment.status === "UNSUPPORTED"
      ? "Payment unavailable — no payment was taken"
      : payment.status === "FAILED"
        ? "Payment failed"
        : payment.status === "CANCELLED"
          ? "Payment cancelled"
          : payment.status === "REFUNDED"
            ? "Payment refunded"
            : "Payment is pending verification";
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-16">
      <h1 className="text-2xl font-bold text-brand-navy">{message}</h1>
      <p>Payment provider: AmBank</p>
      {payment.providerTransactionId && (
        <p>Transaction reference: {payment.providerTransactionId}</p>
      )}
      {payment.orderId && (
        <Link
          className="block text-brand-green"
          href={`/orders/${payment.orderId}`}
        >
          View order
        </Link>
      )}
      <Link href="/blood-tests" className="block text-brand-green">
        Return to blood test packages
      </Link>
      <Link href="/cart" className="block text-brand-green">
        Return to cart
      </Link>
      <p className="text-sm text-gray-500">
        Payment status comes from your saved server record, not the return URL.
      </p>
    </div>
  );
}
