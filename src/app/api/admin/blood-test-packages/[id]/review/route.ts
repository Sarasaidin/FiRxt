import { NextResponse } from "next/server";
import { requireAdmin, catalogueError } from "@/lib/catalogue-api";
export async function POST(
  _req: Request,
  _context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    return NextResponse.json(
      {
        error:
          "Clinic package submissions have been retired. Configure the official catalogue instead.",
      },
      { status: 410 },
    );
  } catch (error) {
    return catalogueError(error);
  }
}
