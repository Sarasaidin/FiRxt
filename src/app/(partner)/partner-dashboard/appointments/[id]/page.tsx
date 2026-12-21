import { requireLocalFixture } from "@/lib/local-health-fixture-runtime.server";
import { notFound } from "next/navigation";
import { requireClinic } from "@/lib/catalogue-api";
import { prisma } from "@/lib/prisma";
import { HEALTH_FIXTURE as F } from "@/lib/local-health-fixture";
import { clinicHealthScope, validateFixtureHealth } from "@/lib/local-health-fixture-clinic.server";
import { AppointmentContent } from "@/components/clinic/appointment-content";
export const dynamic = "force-dynamic";
export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === F.visit) {
    try {
      requireLocalFixture();
      const clinic = await requireClinic();
      await clinicHealthScope(() => validateFixtureHealth(prisma, clinic.authenticatedUserId));
    } catch { notFound(); }
    return <AppointmentContent id={id} localFixture />;
  }
  return <AppointmentContent id={id} />;
}
