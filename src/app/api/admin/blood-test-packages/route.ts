import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  packageIncludes,
} from "@/lib/blood-test-catalogue";
import { requireAdmin, catalogueError } from "@/lib/catalogue-api";
import { defaultCatalogueCards } from '@/lib/catalogue-readiness';
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await requireAdmin();
    const packages = await prisma.bloodTestPackage.findMany({
      orderBy: [{ catalogueSlot: "asc" }, { createdAt: "asc" }],
      include: {
        ...packageIncludes,
        clinicLinks: { include: { clinic: true } },
      },
    });
    return NextResponse.json({ packages, defaults: defaultCatalogueCards(packages) });
  } catch (error) {
    return catalogueError(error);
  }
}
