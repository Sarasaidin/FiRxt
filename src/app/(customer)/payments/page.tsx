import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
export const dynamic = "force-dynamic";
export default async function PaymentHistory() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const attempts = await prisma.paymentAttempt.findMany({
    where: { userId: session.user.id },
    take: 100,
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <h1 className="text-2xl font-bold">Payment history</h1>
      <Link className="text-brand-green" href="/orders">
        Orders and historical payments
      </Link>
      <p className="text-sm text-gray-500">
        Latest 100 payment attempts. Pending or unavailable attempts are not
        completed payments.
      </p>
      {!attempts.length && <p>No payment attempts yet.</p>}
      {attempts.map((a) => (
        <div key={a.id} className="rounded-xl border bg-white p-5">
          <p>
            {a.provider} · {formatCurrency(a.amount)} · {a.status}
          </p>
          <p className="my-2 text-sm text-gray-500">
            {a.createdAt.toISOString()}
          </p>
          <Link
            className="text-brand-green"
            href={`/checkout/result?attempt=${a.id}`}
          >
            View status
          </Link>
        </div>
      ))}
    </div>
  );
}
