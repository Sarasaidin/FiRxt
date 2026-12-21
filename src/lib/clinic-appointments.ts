import { FixtureDenied } from "./local-health-fixture";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { CatalogueError } from "./blood-test-catalogue";
import { calculateBmi, healthSchema } from "./appointment-health";

export function appointmentScope(partnerId: string): Prisma.ClinicVisitWhereInput {
  return { order: { partnerId, fulfillmentType: "IN_STORE_VISIT", items: { some: { itemType: "BLOOD_TEST_PACKAGE", bloodTestPackageId: { not: null } } } } };
}
export const appointmentSelect = {
  id: true, visitNumber: true, status: true,
  order: { select: {
    localFixtureKey: true, visitAt: true, paymentStatus: true,
    user: { select: { name: true, nric: true } },
    items: { where: { itemType: "BLOOD_TEST_PACKAGE" as const }, select: { packageNameSnapshot: true, bloodTestPackage: { select: { name: true } } } },
  } },
} satisfies Prisma.ClinicVisitSelect;
export function healthResponse(data: unknown) {
  const health = healthSchema.parse(data ?? {});
  return { health, bmi: calculateBmi(health.weight, health.height) };
}
export function privateJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
export function appointmentError(error: unknown) {
  if (error instanceof FixtureDenied) return privateJson({ error: "Local health fixture unavailable" }, 403);
  if (error instanceof CatalogueError) return privateJson({ error: error.message }, error.status);
  if (error instanceof ZodError || error instanceof SyntaxError) return privateJson({ error: "Invalid health information. Check positive measurements and listed options; identity and BMI cannot be submitted." }, 400);
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2002"].includes(error.code)) return privateJson({ error: "Record changed concurrently. Reload and try again." }, 409);
  // Do not log sensitive health payloads or database errors.
  return privateJson({ error: "Unable to load or save appointment information." }, 500);
}
