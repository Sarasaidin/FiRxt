import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const required = z.string().trim().min(1).max(200);
const schema = z
  .object({
    line1: required,
    line2: z.string().trim().max(200).optional(),
    city: required,
    state: required,
    postcode: required,
    country: required,
  })
  .strict();
const select = {
  id: true,
  line1: true,
  line2: true,
  city: true,
  state: true,
  postcode: true,
  country: true,
  isDefault: true,
};

async function customer() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  if (session.user.role !== "CUSTOMER")
    return {
      error: NextResponse.json(
        { error: "Customer account required" },
        { status: 403 },
      ),
    };
  return { id: session.user.id };
}

export async function GET() {
  const user = await customer();
  if (user.error) return user.error;
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    select,
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });
  return NextResponse.json(
    { addresses },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: Request) {
  const user = await customer();
  if (user.error) return user.error;
  try {
    const data = schema.parse(await req.json());
    const address = await prisma.address.create({
      data: { ...data, userId: user.id! },
      select,
    });
    return NextResponse.json({ address }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return NextResponse.json(
        {
          error:
            "Enter all required address fields (maximum 200 characters each).",
        },
        { status: 400 },
      );
    return NextResponse.json(
      { error: "Unable to save address." },
      { status: 500 },
    );
  }
}
