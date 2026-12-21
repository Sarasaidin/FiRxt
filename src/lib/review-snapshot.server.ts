import { z } from "zod";
import { calculateBmi, healthRevisionSchema, healthSchema } from "./appointment-health";
import { readRequisitionDraftData, requisitionClinicalSchema } from "./laboratory-requisition-draft-data";
import { GNOSIS_TEMPLATE } from "./laboratory-requisition-template";
import { canonicalReviewJson, reviewFingerprint } from "./review-canonical.server";

// Technical current-field review contract only. Not a submittedSnapshot schema.
const id = z.string().min(1).max(128).refine(value => value.trim() === value);
const revision = z.number().int().min(1).max(2147483647);
const associations = z.object({
  userId: id, clinicId: id, appointmentId: id, orderId: id, orderItemId: id, requisitionId: id,
}).strict();
const snapshotSchema = z.object({
  schemaVersion: z.literal(1), purpose: z.literal("CURRENT_FIELD_REVIEW"),
  associations,
  patient: z.object({ source: z.literal("Order.user"), orderId: id, name: z.string().nullable() }).strict(),
  clinic: z.object({ id, ownerId: id, type: z.literal("CLINIC"), status: z.literal("APPROVED") }).strict(),
  appointment: z.object({ id, orderId: id }).strict(),
  order: z.object({ id, partnerId: id }).strict(),
  health: z.discriminatedUnion("present", [
    z.object({ source: z.literal("ClinicVisitHealthRecord"), visitId: id, present: z.literal(false), revision: z.null(), data: z.null(), bmi: z.null(), calculationVersion: z.literal("firxt-bmi-v1") }).strict(),
    z.object({ source: z.literal("ClinicVisitHealthRecord"), visitId: id, present: z.literal(true), revision: healthRevisionSchema.refine(value => value !== null), data: healthSchema, bmi: z.number().finite().nullable(), calculationVersion: z.literal("firxt-bmi-v1") }).strict(),
  ]),
  purchase: z.object({ source: z.literal("OrderItem.historical"), orderId: id, orderItemId: id, data: z.unknown() }).strict(),
  requisition: z.object({ source: z.literal("LaboratoryRequisition"), id, orderItemId: id, status: z.literal("DRAFT"), revision, purchase: z.unknown(), clinical: requisitionClinicalSchema }).strict(),
  template: z.object({ formCode: z.literal(GNOSIS_TEMPLATE.formCode), formRevision: z.literal(GNOSIS_TEMPLATE.formRevision), templateHash: z.literal(GNOSIS_TEMPLATE.templateHash) }).strict(),
}).strict();
const expectedSchema = associations.extend({ healthRevision: healthRevisionSchema, requisitionRevision: revision }).strict();
export type ReviewSourceContext = z.infer<typeof expectedSchema>;

// expected MUST come from fresh, authorized server relationship reads, never a body.
// Source labels validate a contract; by themselves they do not prove provenance.
export function validateReviewSnapshot(input: unknown, expected: ReviewSourceContext) {
  try {
    const canonical = canonicalReviewJson(input);
    const snapshot = snapshotSchema.parse(input);
    const context = expectedSchema.parse(expected);
    // Existing health validation trims narrative input. Review must reject such
    // source changes, not fingerprint silently normalized values.
    if (canonicalReviewJson(snapshot) !== canonical) throw new Error("normalization");
    const a = snapshot.associations;
    for (const key of Object.keys(a) as (keyof typeof a)[]) if (a[key] !== context[key]) throw new Error("context");
    if (snapshot.clinic.id !== a.clinicId || snapshot.clinic.ownerId !== a.userId ||
        snapshot.appointment.id !== a.appointmentId || snapshot.appointment.orderId !== a.orderId ||
        snapshot.order.id !== a.orderId || snapshot.order.partnerId !== a.clinicId ||
        snapshot.patient.orderId !== a.orderId || snapshot.health.visitId !== a.appointmentId ||
        snapshot.purchase.orderId !== a.orderId || snapshot.purchase.orderItemId !== a.orderItemId ||
        snapshot.requisition.id !== a.requisitionId || snapshot.requisition.orderItemId !== a.orderItemId ||
        snapshot.requisition.revision !== context.requisitionRevision || snapshot.health.revision !== context.healthRevision)
      throw new Error("association");
    const historical = readRequisitionDraftData({ purchase: snapshot.purchase.data, clinical: {} });
    const draft = readRequisitionDraftData({ purchase: snapshot.requisition.purchase, clinical: snapshot.requisition.clinical });
    if (!historical || !draft || canonicalReviewJson(historical.purchase) !== canonicalReviewJson(snapshot.purchase.data) ||
        canonicalReviewJson(draft.purchase) !== canonicalReviewJson(snapshot.requisition.purchase) ||
        canonicalReviewJson(historical.purchase) !== canonicalReviewJson(draft.purchase)) throw new Error("purchase");
    const bmi = snapshot.health.present ? calculateBmi(snapshot.health.data.weight, snapshot.health.data.height) : null;
    if (snapshot.health.bmi !== bmi) throw new Error("bmi");
    const validated = { ...snapshot, purchase: { ...snapshot.purchase, data: historical.purchase }, requisition: { ...snapshot.requisition, purchase: draft.purchase } };
    const fingerprints = Object.fromEntries(Object.entries(validated).map(([section, value]) => [section, reviewFingerprint(section, value)]));
    return {
      valid: true as const, snapshot: validated,
      fingerprints: { ...fingerprints, combined: reviewFingerprint("combined", validated) },
      clinicalReadiness: {
        status: "UNRESOLVED" as const,
        pendingDecisions: Array.from({ length: 20 }, (_, i) => `BR${String(i + 1).padStart(2, "0")}`),
        unavailable: [
          ...(!snapshot.health.present ? ["HEALTH_RECORD_ABSENT"] : []),
          ...(!snapshot.patient.name ? ["PATIENT_NAME_UNAVAILABLE"] : []),
          "CLINICAL_REQUIREMENTS_NOT_APPROVED",
        ],
      },
    };
  } catch {
    // No raw patient values, Zod issues or database details in validation errors.
    return { valid: false as const, error: "INVALID_REVIEW_SNAPSHOT" as const };
  }
}
