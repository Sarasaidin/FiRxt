import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { authOptions } from "./auth";
import { getPartnerContext } from "./active-partner";
import { prisma } from "./prisma";
import { CatalogueError, eligibleClinic } from "./blood-test-catalogue";

export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "ADMIN")
    throw new CatalogueError("Forbidden", 403);
  return session.user;
}
export async function requireClinic() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    throw new CatalogueError("Authentication required", 401);
  if (session.user.role !== "PARTNER")
    throw new CatalogueError("Partner account required", 403);
  const context = await getPartnerContext();
  const clinic =
    context?.activePartner &&
    (await prisma.partner.findFirst({
      where: {
        id: context.activePartner.id,
        userId: session.user.id,
        ...eligibleClinic,
      },
    }));
  if (!clinic) throw new CatalogueError("Select an approved clinic", 403);
  return { ...clinic, authenticatedUserId: session.user.id };
}
export function catalogueError(error: unknown) {
  if (error instanceof CatalogueError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  if (error instanceof ZodError || error instanceof SyntaxError)
    return NextResponse.json(
      {
        error: "Invalid details",
        ...(error instanceof ZodError ? { details: error.issues } : {}),
      },
      { status: 400 },
    );
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ["P2002", "P2034"].includes(error.code)
  )
    return NextResponse.json(
      {
        error:
          "This catalogue slot is occupied or was modified concurrently. Refresh and try again.",
      },
      { status: 409 },
    );
  console.error("Catalogue operation failed", error);
  return NextResponse.json(
    { error: "Unable to complete catalogue operation" },
    { status: 500 },
  );
}
