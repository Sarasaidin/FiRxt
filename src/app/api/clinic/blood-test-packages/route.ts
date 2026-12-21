import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { officialCatalogue, packageIncludes } from "@/lib/blood-test-catalogue";
import { requireClinic, catalogueError } from "@/lib/catalogue-api";
export async function GET() {
  try {
    const clinic = await requireClinic();
    const packages = await prisma.bloodTestPackage.findMany({
      where: officialCatalogue,
      orderBy: { catalogueSlot: "asc" },
      include: {
        ...packageIncludes,
        clinicLinks: { where: { clinicId: clinic.id } },
      },
    });
    return NextResponse.json({ packages });
  } catch (error) {
    return catalogueError(error);
  }
}
export async function POST(_req: Request) {
  return NextResponse.json(
    {
      error:
        "Only administrators can define official packages. Clinics manage participation only.",
    },
    { status: 403 },
  );
}
