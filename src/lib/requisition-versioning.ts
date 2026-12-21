import { z } from "zod";
import { readRequisitionDraftData, requisitionClinicalSchema } from "./laboratory-requisition-draft-data";

type Clinical = z.infer<typeof requisitionClinicalSchema>;
export function appendDraftVersion(existing: NonNullable<ReturnType<typeof readRequisitionDraftData>>,
  patch: Clinical, current: { revision: number; updatedAt: Date; updatedById: string }, actorId: string, now = new Date()) {
  const prior = existing.versions;
  if (prior && (prior.at(-1)?.revision !== current.revision || JSON.stringify(prior.at(-1)?.clinical) !== JSON.stringify(existing.clinical))) throw new Error("Invalid version chain");
  if ((prior?.length ?? 1) >= 1000) throw new Error("Version capacity reached");
  const clinical: Clinical = { ...existing.clinical, ...patch,
    ...(existing.clinical.fields || patch.fields ? { fields: { ...existing.clinical.fields, ...patch.fields } } : {}) };
  // The two previously supported controls and the full form share one value.
  if (patch.fields && Object.hasOwn(patch.fields, "reference")) clinical.yourReference = patch.fields.reference || null;
  if (patch.fields && Object.hasOwn(patch.fields, "box002")) clinical.urgent = patch.fields.box002 === "X" ? true : null;
  if (Object.hasOwn(patch, "yourReference") && clinical.fields) clinical.fields.reference = patch.yourReference ?? "";
  if (Object.hasOwn(patch, "urgent") && clinical.fields) clinical.fields.box002 = patch.urgent === true ? "X" : "";
  requisitionClinicalSchema.parse(clinical);
  const versions = prior ?? [{ revision: current.revision, recordedAt: current.updatedAt.toISOString(), actorId: current.updatedById, kind: "baseline" as const, clinical: existing.clinical }];
  const result = { formDataVersion: 1 as const, purchase: existing.purchase, clinical, versions: [...versions,
    { revision: current.revision + 1, recordedAt: now.toISOString(), actorId, kind: "edit" as const, clinical }] };
  // Never prune history to make a save fit. Large histories require explicit archival design.
  if (new TextEncoder().encode(JSON.stringify(result)).length > 2_000_000) throw new Error("Version capacity reached");
  return result;
}
