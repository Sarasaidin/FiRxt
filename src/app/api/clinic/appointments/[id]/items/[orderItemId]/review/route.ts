import { requireOrdinaryIdentity, FixtureDenied } from "@/lib/local-health-fixture";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import { requireClinic } from "@/lib/catalogue-api";
import { CatalogueError } from "@/lib/blood-test-catalogue";
import { prisma } from "@/lib/prisma";
import { appointmentScope, privateJson } from "@/lib/clinic-appointments";
import { healthRevisionSchema, healthSchema, calculateBmi } from "@/lib/appointment-health";
import { readRequisitionDraftData } from "@/lib/laboratory-requisition-draft-data";
import { verifiedGnosisTemplate } from "@/lib/laboratory-requisition-template";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const idSchema = z.string().min(1).max(128).refine(v => v.trim() === v);
export async function GET(request: Request, context: { params: Promise<{ id: string; orderItemId: string }> }) {
  try {
    const clinic = await requireClinic();
    const { id, orderItemId } = z.object({ id: idSchema, orderItemId: idSchema }).parse(await context.params);
    requireOrdinaryIdentity(id); requireOrdinaryIdentity(orderItemId);
    const query = new URL(request.url).searchParams;
    if ([...query.keys()].some(k => !["healthRevision", "requisitionRevision"].includes(k)) || query.getAll("healthRevision").length !== 1 || query.getAll("requisitionRevision").length !== 1)
      return privateJson({ error: "Expected review revisions required" }, 400);
    const healthRevision = healthRevisionSchema.parse(query.get("healthRevision") === "absent" ? null : query.get("healthRevision"));
    const revision = z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.number().int().max(2147483647)).parse(query.get("requisitionRevision"));
    const template = await verifiedGnosisTemplate();
    return await prisma.$transaction(async tx => {
      const approved = await tx.partner.findFirst({ where: { id: clinic.id, userId: clinic.authenticatedUserId, type: "CLINIC", status: "APPROVED" }, select: { id: true } });
      if (!approved) return privateJson({ error: "Select an approved clinic" }, 403);
      const visit = await tx.clinicVisit.findFirst({ where: { id, ...appointmentScope(clinic.id) }, select: {
        healthRecord: { select: { data: true, updatedAt: true } },
        order: { select: { status: true, paymentStatus: true, user: { select: { name: true } }, items: {
          where: { id: orderItemId, itemType: "BLOOD_TEST_PACKAGE", bloodTestPackageId: { not: null } }, select: {
            id: true, packageNameSnapshot: true, includedTestsSnapshot: true, preparationInstructionsSnapshot: true,
            quantity: true, unitPrice: true, totalPrice: true,
            laboratoryRequisition: { select: { orderItemId: true, status: true, revision: true, data: true, formCode: true, formRevision: true, templateHash: true } },
          },
        } } },
      } });
      const item = visit?.order.items[0];
      if (!visit || !item || item.id !== orderItemId) return privateJson({ error: "Appointment or item not found" }, 404);
      const req = item.laboratoryRequisition;
      if (!req) return privateJson({ error: "No requisition draft exists. Review never creates one." }, 409);
      if (req.orderItemId !== item.id || req.status !== "DRAFT") return privateJson({ error: "Only an associated draft can be reviewed here." }, 409);
      if (req.revision !== revision || (visit.healthRecord?.updatedAt.toISOString() ?? null) !== healthRevision)
        return privateJson({ error: "Saved information changed. Reload and review both pages." }, 409);
      const draft = readRequisitionDraftData(req.data);
      const historical = readRequisitionDraftData({ purchase: {
        packageName: item.packageNameSnapshot, includedTests: item.includedTestsSnapshot,
        preparationInstructions: item.preparationInstructionsSnapshot, quantity: item.quantity, unitPrice: item.unitPrice, totalPrice: item.totalPrice,
      }, clinical: {} });
      if (!draft || !historical || !isDeepStrictEqual(draft.purchase, historical.purchase))
        return privateJson({ error: "Historical purchase or requisition data is invalid or has diverged." }, 409);
      if (req.formCode !== template.formCode || req.formRevision !== template.formRevision || req.templateHash !== template.templateHash)
        return privateJson({ error: "Pinned template identity does not match." }, 409);
      // Absence is distinct from a present row containing malformed data. Review
      // must not silently normalize persisted text that the clinician is reviewing.
      const healthSource = visit.healthRecord ? visit.healthRecord.data : {};
      const health = healthSchema.safeParse(healthSource);
      if (!health.success || !isDeepStrictEqual(health.data, healthSource)) return privateJson({ error: "Saved health information is invalid." }, 409);
      const unavailable = ["Clinical acceptance, finalization and printing remain unavailable in this phase."];
      if (!visit.healthRecord) unavailable.push("No health record has been saved. Missing observations are not negative findings.");
      if (!visit.order.user.name) unavailable.push("Patient name is unavailable.");
      if (visit.order.paymentStatus !== "PAID" || ["PENDING_PAYMENT", "CANCELLED", "REFUNDED"].includes(visit.order.status)) unavailable.push("Current order eligibility does not permit draft changes.");
      return privateJson({ appointmentId: id, orderItemId, healthRevision, requisitionRevision: req.revision,
        patient: { name: visit.order.user.name }, health: { present: !!visit.healthRecord, data: health.data, bmi: calculateBmi(health.data.weight, health.data.height) },
        purchase: { packageName: draft.purchase.packageName, includedTests: draft.purchase.includedTests.map(test => ({ name: test.name })), quantity: draft.purchase.quantity, preparationInstructions: draft.purchase.preparationInstructions },
        clinical: draft.clinical, template, unavailable,
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof FixtureDenied) return privateJson({ error: "Non-booking health fixture has no laboratory entitlement." }, 403);
  if (error instanceof CatalogueError) return privateJson({ error: error.message }, error.status);
    if (error instanceof z.ZodError) return privateJson({ error: "Invalid review request" }, 400);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return privateJson({ error: "Information changed. Request a fresh review." }, 409);
    return privateJson({ error: "Review unavailable. Check access and the approved template." }, 500);
  }
}
