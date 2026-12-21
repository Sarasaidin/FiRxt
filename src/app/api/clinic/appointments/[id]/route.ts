import { requireLocalFixture } from "@/lib/local-health-fixture-runtime.server";
import { HEALTH_FIXTURE as F } from "@/lib/local-health-fixture";
import { clinicHealthScope, validateFixtureHealth, fixtureAppointmentDisplay } from "@/lib/local-health-fixture-clinic.server";
import { requireClinic } from "@/lib/catalogue-api";
import { prisma } from "@/lib/prisma";
import { healthPatchSchema, healthSchema, nextHealthTimestamp } from "@/lib/appointment-health";
import { appointmentError, appointmentScope, appointmentSelect, healthResponse, privateJson } from "@/lib/clinic-appointments";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    if (id === F.visit) requireLocalFixture();
    const clinic = await requireClinic();
    return await clinicHealthScope(async () => {
    if (id === F.visit) await validateFixtureHealth(prisma, clinic.authenticatedUserId);
    const appointment = await prisma.clinicVisit.findFirst({ where: { id, ...appointmentScope(clinic.id) }, select: { ...appointmentSelect, healthRecord: true } });
    if (!appointment) return privateJson({ error: "Appointment not found" }, 404);
    const { healthRecord, ...details } = appointment;
    return privateJson({ appointment: fixtureAppointmentDisplay(details), ...healthResponse(healthRecord?.data), healthRevision: healthRecord?.updatedAt.toISOString() ?? null });
    });
  } catch (error) { return appointmentError(error); }
}
export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    if (id === F.visit) requireLocalFixture();
    const clinic = await requireClinic();
    const patch = healthPatchSchema.parse(await request.json());
    return await clinicHealthScope(() => prisma.$transaction(async tx => {
      // Lock the existing parent, including when there is no health row yet.
      // All health writers/fixture deletions must follow this protocol.
      await tx.$queryRaw`SELECT "id" FROM "clinic_visits" WHERE "id" = ${id} FOR UPDATE`;
      if (id === F.visit) await validateFixtureHealth(tx, clinic.authenticatedUserId);
      // Recheck current ownership/approval in the same transaction as persistence.
      const approved = await tx.partner.findFirst({ where: { id: clinic.id, userId: clinic.userId, type: "CLINIC", status: "APPROVED" } });
      if (!approved) return privateJson({ error: "Select an approved clinic" }, 403);
      const visit = await tx.clinicVisit.findFirst({ where: { id, ...appointmentScope(clinic.id) }, select: { healthRecord: true } });
      if (!visit) return privateJson({ error: "Appointment not found" }, 404);
      const current = visit.healthRecord;
      if ((current?.updatedAt.toISOString() ?? null) !== patch.expectedRevision)
        return privateJson({ error: "Health information changed. Reload and review before saving." }, 409);
      const data = healthSchema.parse({ ...healthSchema.parse(current?.data ?? {}), ...patch.data });
      // Explicitly monotonic even for same-millisecond saves or clock rollback.
      const updatedAt = nextHealthTimestamp(current?.updatedAt);
      if (current) {
        const result = await tx.clinicVisitHealthRecord.updateMany({
          where: { visitId: id, updatedAt: current.updatedAt }, data: { data, updatedAt },
        });
        if (result.count !== 1) return privateJson({ error: "Health information changed. Reload and review before saving." }, 409);
      } else {
        await tx.clinicVisitHealthRecord.create({ data: { visitId: id, data, updatedAt } });
      }
      return privateJson({ ...healthResponse(data), healthRevision: updatedAt.toISOString() });
    }, { isolationLevel: "Serializable" }));
  } catch (error) { return appointmentError(error); }
}
