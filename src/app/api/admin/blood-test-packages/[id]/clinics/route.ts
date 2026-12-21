import { NextResponse } from "next/server";
import { z } from "zod";
import { setParticipation } from "@/lib/blood-test-catalogue";
import { requireAdmin, catalogueError } from "@/lib/catalogue-api";
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdmin();
    const { clinicId, ...details } = z
      .object({
        clinicId: z.string().min(1),
        isAvailable: z.boolean(),
      })
      .strict()
      .parse(await req.json());
    return NextResponse.json({
      offer: await setParticipation(clinicId, (await params).id, details, { userId: admin.id, role: "ADMIN" }),
    });
  } catch (error) {
    return catalogueError(error);
  }
}
