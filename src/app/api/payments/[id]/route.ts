import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const attempt = await prisma.paymentAttempt.findFirst({
    where: { id: (await params).id, userId: session.user.id },
    select: {
      id: true,
      status: true,
      provider: true,
      amount: true,
      currency: true,
      orderId: true,
      providerTransactionId: true,
    },
  });
  if (!attempt)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ attempt }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
