import Link from "next/link";
import { requireAdmin } from "@/lib/catalogue-api";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
export const dynamic = "force-dynamic";
export default async function AdminPayments() {
  await requireAdmin();
  const attempts = await prisma.paymentAttempt.findMany({
    take: 100,
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, email: true } } },
  });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Payment attempts</h1>
      <p>Latest 100 attempts. An attempt is not proof of payment.</p>
      <Link className="text-brand-green" href="/admin/orders">
        View orders and historical Stripe transactions
      </Link>
      {!attempts.length && <p>No payment attempts recorded.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {[
                "Date",
                "Customer",
                "Provider",
                "Amount",
                "Status",
                "Reference",
              ].map((label) => (
                <th className="p-3" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {attempts.map((a) => (
              <tr key={a.id} className="border-t">
                <td className="p-3">{a.createdAt.toISOString()}</td>
                <td className="p-3">
                  {a.user.name}
                  <br />
                  {a.user.email}
                </td>
                <td className="p-3">{a.provider}</td>
                <td className="p-3">{formatCurrency(a.amount)}</td>
                <td className="p-3">
                  {a.status}
                  <br />
                  {a.failureCode}
                </td>
                <td className="p-3">
                  {a.providerTransactionId ?? "No transaction"}
                  {a.orderId && (
                    <Link
                      className="block text-brand-green"
                      href={`/admin/orders/${a.orderId}`}
                    >
                      Order
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
