import { NextResponse } from "next/server";
import { setParticipation } from "@/lib/blood-test-catalogue";
import { requireClinic, catalogueError } from "@/lib/catalogue-api";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, { params }: Context) {
  try {
    const clinic = await requireClinic();
    return NextResponse.json({
      offer: await setParticipation(
        clinic.id,
        (await params).id,
        await req.json(),
        { userId: clinic.authenticatedUserId, role: "PARTNER" },
      ),
    });
  } catch (error) {
    return catalogueError(error);
  }
}
export async function DELETE(_req: Request, _context: Context) {
  return NextResponse.json(
    {
      error:
        "Clinics cannot delete package definitions. Disable your participation instead.",
    },
    { status: 403 },
  );
}
