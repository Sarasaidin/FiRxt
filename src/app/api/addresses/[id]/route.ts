import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateCustomerAddress } from "@/lib/customer-addresses";
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "CUSTOMER") return NextResponse.json({ error: "Customer account required" }, { status: 403 });
  try {
    const body = await req.json();
    const { id } = await params;
    const address = await prisma.$transaction(tx => updateCustomerAddress(tx, session.user.id, id, body));
    if (!address) return NextResponse.json({ error: "Address not found" }, { status: 404 });
    return NextResponse.json({ address }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return NextResponse.json({ error: "Enter all required address fields, including State. Only address fields or isDefault: true are accepted." }, { status: 400 });
    return NextResponse.json({ error: "Unable to update address. Please reload and try again." }, { status: 500 });
  }
}
