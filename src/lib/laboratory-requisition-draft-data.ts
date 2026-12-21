import { z } from "zod";
import { validateHistoricalTests } from "./laboratory-requisition-snapshot";
import { gnosisFieldsSchema } from "./gnosis-draft-fields";

// FR-PE04 Rev 05: requester 'Your Reference' and 'URGENT' checkbox.
// Null explicitly clears a value to unknown; it never means urgent=false.
export const requisitionClinicalSchema = z.object({
  yourReference: z.string().max(100).refine(v => !/[\u0000-\u001f\u007f]/.test(v)).nullable().optional(),
  urgent: z.boolean().nullable().optional(),
  fields: gnosisFieldsSchema.optional(),
}).strict();
const versionSchema = z.object({
  revision: z.number().int().positive(), recordedAt: z.string().datetime(),
  actorId: z.string().min(1), kind: z.enum(["baseline", "edit"]),
  clinical: requisitionClinicalSchema,
}).strict();
export const requisitionPatchSchema = z.object({
  expectedRevision: z.number().int().min(1).max(2147483646),
  data: z.object({
    clinical: requisitionClinicalSchema.refine(v => Object.keys(v).length > 0),
  }).strict(),
}).strict();
const savedSchema = z.object({
  purchase: z.object({
    packageName: z.string().refine(v => !!v.trim()),
    quantity: z.number().int().positive(), unitPrice: z.number().int().nonnegative(),
    totalPrice: z.number().int().nonnegative(), preparationInstructions: z.string().nullable(),
    includedTests: z.unknown(),
  }).strict(),
  clinical: requisitionClinicalSchema,
  versions: z.array(versionSchema).max(1000).optional(),
  formDataVersion: z.literal(1).optional(),
}).strict();

export function readRequisitionDraftData(value: unknown) {
  const parsed = savedSchema.safeParse(value);
  if (!parsed.success) return null;
  const snapshot = validateHistoricalTests(parsed.data.purchase.includedTests);
  if (snapshot.status !== "VALID") return null;
  const versions = parsed.data.versions;
  if (versions?.some((v, i) => i > 0 && v.revision !== versions[i - 1].revision + 1)) return null;
  return { purchase: { ...parsed.data.purchase, includedTests: snapshot.tests }, clinical: parsed.data.clinical, ...(versions ? { versions } : {}), ...(parsed.data.formDataVersion ? { formDataVersion: parsed.data.formDataVersion } : {}) };
}
