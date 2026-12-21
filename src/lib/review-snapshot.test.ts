import { expect, it } from "vitest";
import { canonicalReviewJson, reviewFingerprint } from "./review-canonical.server";
import { validateReviewSnapshot, type ReviewSourceContext } from "./review-snapshot.server";
import { GNOSIS_TEMPLATE } from "./laboratory-requisition-template";
import { evaluateRequisitionReadiness } from "./requisition-readiness.server";

const ids = { userId: "owner", clinicId: "clinic", appointmentId: "visit", orderId: "order", orderItemId: "item", requisitionId: "req" };
const timestamp = "2026-12-15T00:00:00.000Z";
const context: ReviewSourceContext = { ...ids, healthRevision: timestamp, requisitionRevision: 1 };
const purchase = () => ({ packageName: "Historical synthetic package", quantity: 1, unitPrice: 100, totalPrice: 100, preparationInstructions: null,
  includedTests: [{ name: "First", code: "Internal-only", notes: null, description: "", sortOrder: 0 }, { name: "Second" }] });
function fixture() {
  return {
    schemaVersion: 1, purpose: "CURRENT_FIELD_REVIEW", associations: { ...ids },
    patient: { source: "Order.user", orderId: "order", name: "Synthetic Patient" },
    clinic: { id: "clinic", ownerId: "owner", type: "CLINIC", status: "APPROVED" },
    appointment: { id: "visit", orderId: "order" }, order: { id: "order", partnerId: "clinic" },
    health: { source: "ClinicVisitHealthRecord", visitId: "visit", present: true, revision: timestamp, data: { weight: 60, height: 170 }, bmi: 20.76, calculationVersion: "firxt-bmi-v1" },
    purchase: { source: "OrderItem.historical", orderId: "order", orderItemId: "item", data: purchase() },
    requisition: { source: "LaboratoryRequisition", id: "req", orderItemId: "item", status: "DRAFT", revision: 1, purchase: purchase(), clinical: {} },
    template: { ...GNOSIS_TEMPLATE },
  };
}
function combined(value: unknown, expected: ReviewSourceContext = context) {
  const result = validateReviewSnapshot(value, expected); expect(result.valid).toBe(true);
  if (!result.valid) throw new Error("Invalid test fixture");
  return result.fingerprints.combined;
}
it("canonicalizes object key ordering deterministically without reordering arrays", () => {
  expect(canonicalReviewJson({ b: 2, a: { y: 2, x: 1 } })).toBe(canonicalReviewJson({ a: { x: 1, y: 2 }, b: 2 }));
  expect(reviewFingerprint("tests", ["A", "B"])).not.toBe(reviewFingerprint("tests", ["B", "A"]));
  expect(reviewFingerprint("patient", {})).not.toBe(reviewFingerprint("health", {}));
});
it("distinguishes absent, null, empty and false", () => {
  const values = [{}, { value: null }, { value: "" }, { value: [] }, { value: {} }, { value: false }];
  expect(new Set(values.map(value => canonicalReviewJson(value))).size).toBe(values.length);
});
it.each([undefined, NaN, Infinity, -0, { value: undefined }, new Date(), new Array(1), BigInt(1)])("rejects non-JSON or ambiguous value %#", value => {
  expect(() => canonicalReviewJson(value)).toThrow();
});
it("rejects cycles, getters and symbol properties without executing getters", () => {
  const cycle: { self?: unknown } = {}; cycle.self = cycle;
  expect(() => canonicalReviewJson(cycle)).toThrow();
  let called = false; const getter = { get value() { called = true; return 1; } };
  expect(() => canonicalReviewJson(getter)).toThrow(); expect(called).toBe(false);
  expect(() => canonicalReviewJson({ [Symbol("hidden")]: 1 })).toThrow();
});
it("validates current fields while leaving every business decision pending", () => {
  const value = fixture(); const result = validateReviewSnapshot(value, context);
  expect(result.valid).toBe(true);
  if (result.valid) {
    expect(result.clinicalReadiness.status).toBe("UNRESOLVED"); expect(result.clinicalReadiness.pendingDecisions).toHaveLength(20);
    expect(result.snapshot.purchase.data).toEqual(value.purchase.data);
    expect(result.fingerprints.combined).toMatch(/^[a-f0-9]{64}$/);
    const readiness = evaluateRequisitionReadiness();
    expect(readiness.stages.finalization.projectReady).toBe(false);
    expect(readiness.stages.finalization.executionAuthorized).toBe(false);
  }
});
it("distinguishes missing health from a saved empty record", () => {
  const missing = fixture(); Object.assign(missing.health, { present: false, revision: null, data: null, bmi: null });
  const empty = fixture(); Object.assign(empty.health, { data: {}, bmi: null });
  const missingResult = validateReviewSnapshot(missing, { ...context, healthRevision: null });
  expect(missingResult.valid).toBe(true);
  if (missingResult.valid) expect(missingResult.clinicalReadiness.unavailable).toContain("HEALTH_RECORD_ABSENT");
  expect(combined(missing, { ...context, healthRevision: null })).not.toBe(combined(empty));
});
it("patient change and health change alter the source fingerprints", () => {
  const baseline = combined(fixture()); const patient = fixture(); patient.patient.name = "Changed synthetic patient";
  expect(combined(patient)).not.toBe(baseline);
  const health = fixture(); Object.assign(health.health, { data: { weight: 61, height: 170 }, bmi: 21.11 });
  expect(combined(health)).not.toBe(baseline);
});
it("purchase divergence is rejected, while consistent ordering and metadata changes affect fingerprints", () => {
  const value = fixture(); value.purchase.data.includedTests.reverse(); expect(validateReviewSnapshot(value, context).valid).toBe(false);
  value.requisition.purchase.includedTests.reverse(); expect(combined(value)).not.toBe(combined(fixture()));
  const metadata = fixture(); metadata.purchase.data.includedTests[0].description = "Changed metadata";
  metadata.requisition.purchase = structuredClone(metadata.purchase.data); expect(combined(metadata)).not.toBe(combined(fixture()));
});
it("null, absent and empty request values remain distinct", () => {
  const base = fixture(); const cleared = fixture(); cleared.requisition.clinical = { yourReference: null };
  const empty = fixture(); empty.requisition.clinical = { yourReference: "" };
  expect(new Set([base, cleared, empty].map(value => combined(value))).size).toBe(3);
});
it("revision changes must match fresh server context and affect fingerprints", () => {
  const value = fixture(); value.requisition.revision = 2;
  expect(validateReviewSnapshot(value, context).valid).toBe(false);
  expect(combined(value, { ...context, requisitionRevision: 2 })).not.toBe(combined(fixture()));
});
it.each(["userId", "clinicId", "appointmentId", "orderId", "orderItemId", "requisitionId"] as const)("rejects wrong trusted context %s", key => {
  expect(validateReviewSnapshot(fixture(), { ...context, [key]: "other" }).valid).toBe(false);
});
it.each(["patient", "appointment", "order", "health", "purchase", "requisition", "clinic"] as const)("rejects broken provenance or association in %s", key => {
  const value = fixture(); Object.assign(value[key], { source: "forged" }); expect(validateReviewSnapshot(value, context).valid).toBe(false);
});
it.each(["formCode", "formRevision", "templateHash"] as const)("rejects changed template %s", key => {
  const value = fixture(); Object.assign(value.template, { [key]: "other" }); expect(validateReviewSnapshot(value, context).valid).toBe(false);
});
it("rejects unsupported versions, protected fields, invalid health and silently trimmed source", () => {
  expect(validateReviewSnapshot({ ...fixture(), schemaVersion: 2 }, context).valid).toBe(false);
  expect(validateReviewSnapshot({ ...fixture(), submittedAt: "now" }, context).valid).toBe(false);
  const identity = fixture(); Object.assign(identity.patient, { nric: "not-permitted" }); expect(validateReviewSnapshot(identity, context).valid).toBe(false);
  const health = fixture(); Object.assign(health.health.data, { healthConditions: " padded " }); expect(validateReviewSnapshot(health, context).valid).toBe(false);
  health.health.data.weight = -1; expect(validateReviewSnapshot(health, context).valid).toBe(false);
});
it("rejects unsupported purchase fields and incorrect BMI without leaking input", () => {
  const value = fixture(); value.health.bmi = 99; expect(validateReviewSnapshot(value, context)).toEqual({ valid: false, error: "INVALID_REVIEW_SNAPSHOT" });
  const purchase = fixture(); Object.assign(purchase.purchase.data, { arbitrary: "private" }); expect(validateReviewSnapshot(purchase, context).valid).toBe(false);
});
it.each([
  ["patient", "orderId"], ["clinic", "ownerId"], ["appointment", "orderId"],
  ["order", "partnerId"], ["health", "visitId"], ["purchase", "orderItemId"],
  ["requisition", "orderItemId"],
] as const)("rejects cross-section mismatch %s.%s", (section, key) => {
  const value = fixture(); Object.assign(value[section], { [key]: "other" });
  expect(validateReviewSnapshot(value, context).valid).toBe(false);
});
it("rejects inconsistent health presence, stale or invalid revisions and calculation versions", () => {
  for (const change of [
    { present: false }, { revision: null }, { revision: "invalid" },
    { revision: "2026-12-15T00:00:00.001Z" }, { calculationVersion: "unknown" },
  ]) {
    const value = fixture(); Object.assign(value.health, change);
    expect(validateReviewSnapshot(value, context).valid).toBe(false);
  }
});
it("rejects missing, malformed and unknown historical test content", () => {
  for (const tests of [null, [], [{ name: "" }], [{ name: "Test", unapproved: true }]]) {
    const value = fixture(); Object.assign(value.purchase.data, { includedTests: tests });
    Object.assign(value.requisition.purchase, { includedTests: tests });
    expect(validateReviewSnapshot(value, context).valid).toBe(false);
  }
});

// Phase 3D: inventory every currently supported leaf, including optional fields.
function completeFixture() {
  const value = fixture();
  Object.assign(value.health.data, { systolic: 120, diastolic: 80, healthConditions: "Synthetic history", gender: "Female", smokingStatus: "Never", alcoholConsumption: "None", maritalStatus: "Single", workingStatus: "Employed", race: "Malay" });
  Object.assign(value.purchase.data.includedTests[0], { labTestId: "synthetic-test", category: "Historical category" });
  value.requisition.purchase = structuredClone(value.purchase.data);
  value.requisition.clinical = { yourReference: "SYNTHETIC", urgent: false };
  return value;
}
function leaves(value: unknown, prefix: string[] = []): string[][] {
  if (value !== null && typeof value === "object") return Object.entries(value).flatMap(([key, child]) => leaves(child, [...prefix, key]));
  return [prefix];
}
function replaceLeaf(value: unknown, path: string[], replacement: unknown) {
  let parent = value as Record<string, unknown>;
  for (const key of path.slice(0, -1)) parent = parent[key] as Record<string, unknown>;
  parent[path[path.length - 1]] = replacement;
}
function reverseKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reverseKeys);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).reverse().map(([key, child]) => [key, reverseKeys(child)]));
  return value;
}
it("full snapshot and section fingerprints are invariant to recursive object key ordering", () => {
  const baseline = validateReviewSnapshot(completeFixture(), context);
  const reordered = validateReviewSnapshot(reverseKeys(completeFixture()), context);
  expect(baseline.valid && reordered.valid).toBe(true);
  if (baseline.valid && reordered.valid) expect(reordered.fingerprints).toEqual(baseline.fingerprints);
});
it.each(leaves(completeFixture()).map(path => [path.join("."), path] as const))("never silently ignores supported leaf %s", (_label, path) => {
  const value = completeFixture();
  replaceLeaf(value, path, "changed-synthetic-value");
  const result = validateReviewSnapshot(value, context);
  // Immutable identities/invalid types must reject; accepted values must change
  // the fingerprint. No supported leaf may disappear through normalization.
  if (result.valid) expect(result.fingerprints.combined).not.toBe(combined(completeFixture()));
  else expect(result).toEqual({ valid: false, error: "INVALID_REVIEW_SNAPSHOT" });
});
it.each([
  ["weight", 61, 21.11], ["height", 180, 18.52], ["systolic", 121, 20.76], ["diastolic", 81, 20.76],
  ["healthConditions", "Changed synthetic history", 20.76], ["gender", "Other", 20.76],
  ["smokingStatus", "Former", 20.76], ["alcoholConsumption", "Former", 20.76],
  ["maritalStatus", "Married", 20.76], ["workingStatus", "Student", 20.76], ["race", "Other", 20.76],
] as const)("accepted health change %s changes fingerprint", (field, next, bmi) => {
  const value = completeFixture(); Object.assign(value.health.data, { [field]: next }); value.health.bmi = bmi;
  expect(combined(value)).not.toBe(combined(completeFixture()));
});
it.each([
  ["packageName", "Changed package"], ["quantity", 2], ["unitPrice", 101],
  ["totalPrice", 101], ["preparationInstructions", "Historical instruction"],
] as const)("accepted purchase change %s affects fingerprint without catalogue substitution", (field, next) => {
  const value = completeFixture(); Object.assign(value.purchase.data, { [field]: next });
  value.requisition.purchase = structuredClone(value.purchase.data);
  expect(combined(value)).not.toBe(combined(completeFixture()));
});
it.each([
  ["name", "Changed test"], ["labTestId", "another-test"], ["code", "Historical code"],
  ["description", "Changed description"], ["category", "Changed category"], ["notes", "Changed notes"], ["sortOrder", 2],
] as const)("accepted historical test metadata %s changes fingerprint", (field, next) => {
  const value = completeFixture(); Object.assign(value.purchase.data.includedTests[0], { [field]: next });
  value.requisition.purchase = structuredClone(value.purchase.data);
  expect(combined(value)).not.toBe(combined(completeFixture()));
});
it.each(["yourReference", "urgent"] as const)("accepted requisition change %s changes fingerprint", field => {
  const value = completeFixture(); Object.assign(value.requisition.clinical, { [field]: field === "urgent" ? true : "OTHER" });
  expect(combined(value)).not.toBe(combined(completeFixture()));
});
it("updated health revision changes fingerprint even if observations are identical", () => {
  const value = fixture(); value.health.revision = "2026-12-15T00:00:00.001Z";
  expect(combined(value, { ...context, healthRevision: value.health.revision })).not.toBe(combined(fixture()));
});
it.each(["userId", "clinicId", "appointmentId", "orderId", "orderItemId", "requisitionId"] as const)("coherent reassociation %s has a distinct fingerprint", key => {
  const value = completeFixture(); const old = ids[key]; const next = `${old}-other`;
  // IDs are distinct in this synthetic fixture; replace all associated copies.
  const changed = JSON.parse(JSON.stringify(value), (_key, entry) => entry === old ? next : entry);
  expect(combined(changed, { ...context, [key]: next })).not.toBe(combined(value));
});
it("preserves optional historical metadata absent/null/empty distinctions", () => {
  const variants = [undefined, null, ""].map(description => {
    const value = completeFixture();
    if (description === undefined) delete value.purchase.data.includedTests[0].description;
    else value.purchase.data.includedTests[0].description = description as string;
    value.requisition.purchase = structuredClone(value.purchase.data);
    return combined(value);
  });
  expect(new Set(variants).size).toBe(3);
});
it.each([null, [], "snapshot", 42, false])("rejects malformed snapshot root %#", value => {
  expect(validateReviewSnapshot(value, context).valid).toBe(false);
});
it.each(["fingerprints", "combined", "reviewToken", "submittedSnapshot", "signature"])("rejects client authority/protected property %s", key => {
  expect(validateReviewSnapshot({ ...fixture(), [key]: "client-generated" }, context).valid).toBe(false);
  expect(validateReviewSnapshot(fixture(), Object.assign({ ...context }, { [key]: "client-generated" })).valid).toBe(false);
});
it.each(["patient", "clinic", "appointment", "order", "health", "purchase", "requisition", "template", "associations"] as const)("rejects unknown nested property in %s", section => {
  const value = fixture(); Object.assign(value[section], { fingerprint: "client-generated" });
  expect(validateReviewSnapshot(value, context).valid).toBe(false);
});
