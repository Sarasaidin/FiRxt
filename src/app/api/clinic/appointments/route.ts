import { HEALTH_FIXTURE as F } from "@/lib/local-health-fixture";
import { clinicHealthScope, validateFixtureHealth, fixtureAppointmentDisplay } from "@/lib/local-health-fixture-clinic.server";
import { requireClinic } from "@/lib/catalogue-api";
import { prisma } from "@/lib/prisma";
import { appointmentError, appointmentScope, appointmentSelect, privateJson } from "@/lib/clinic-appointments";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const clinic = await requireClinic();
    const raw = new URL(request.url).searchParams.get("page") ?? "1";
    if (!/^[1-9]\d{0,4}$/.test(raw)) return privateJson({ error: "Invalid page" }, 400);
    const page = Number(raw);
    return await clinicHealthScope(async () => {
    const records = await prisma.clinicVisit.findMany({
      where: appointmentScope(clinic.id), select: appointmentSelect,
      orderBy: [{ order: { visitAt: { sort: "asc", nulls: "last" } } }, { id: "asc" }],
      skip: (page - 1) * 20, take: 21,
    });
    if (records.some(r => r.id === F.visit)) await validateFixtureHealth(prisma, clinic.authenticatedUserId);
    return privateJson({ appointments: records.slice(0, 20).map(fixtureAppointmentDisplay), hasMore: records.length > 20 });
    });
  } catch (error) { return appointmentError(error); }
}
