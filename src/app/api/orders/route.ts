import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPartnerContext } from "@/lib/active-partner";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get("page") ?? "1");
  const limit = Number(searchParams.get("limit") ?? "10");
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger((page - 1) * limit)) {
    return NextResponse.json({ error: "Invalid pagination: page must be positive and limit must be between 1 and 100." }, { status: 400 });
  }

  let where: any = {};

  if (session.user.role === "ADMIN") {
    // Admin sees all orders.
  } else if (session.user.role === "PARTNER") {
    const partnerContext = await getPartnerContext();
    const activePartner = partnerContext?.activePartner;

    if (!activePartner || activePartner.status !== "APPROVED") {
      return NextResponse.json(
        { error: "No approved active business selected." },
        { status: 403 }
      );
    }

    where.partnerId = activePartner.id;
  } else {
    where.userId = session.user.id;
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        items: {
          include: {
            product: { select: { name: true, images: true } },
            service: { select: { name: true } },
            bloodTestPackage: { select: { name: true } },
          },
        },
        partner: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  return NextResponse.json({ orders, total, page, limit });
}
