import { expect, it } from "vitest";
import { evaluateRequisitionReadiness, requireRequisitionStageReady, ReadinessGateError } from "./requisition-readiness.server";

it.each(Array.from({ length: 20 }, (_, i) => `BR${String(i + 1).padStart(2, "0")}`))("keeps %s blocking both finalization and printing", id => {
  for (const stage of ["finalization", "printing"] as const) {
    const value = evaluateRequisitionReadiness().stages[stage];
    expect(value.projectReady).toBe(false);
    expect(value.blockers).toContainEqual(expect.objectContaining({ id, category: "decision" }));
  }
});
it.each(["TECH_SIGNING_KEY_CONTRACT", "TECH_EXPIRY_POLICY", "TECH_SESSION_BINDING", "TECH_REVIEW_PROOF_CONTRACT"])("missing prerequisite %s blocks readiness", id => {
  expect(evaluateRequisitionReadiness().stages.finalization.blockers.map(b => b.id)).toContain(id);
});
it("does not disable limited draft editing or unsigned read-only review for pending future decisions", () => {
  for (const stage of ["draft", "review"] as const) {
    expect(evaluateRequisitionReadiness().stages[stage]).toEqual({ projectReady: true, executionAuthorized: false, blockers: [] });
    expect(() => requireRequisitionStageReady(stage)).not.toThrow();
  }
});
it.each([
  { ready: true }, { approved: true, decisions: { BR01: "APPROVED" } },
  { snapshot: { valid: true } }, { fingerprint: "a".repeat(64), authorized: true },
  { signingKeyContract: true, expiryPolicy: true, sessionBinding: true },
  null, undefined,
])("rejects caller authority claims %# without exposing their contents", input => {
  const result = evaluateRequisitionReadiness(input);
  for (const stage of Object.values(result.stages)) {
    expect(stage.projectReady).toBe(false); expect(stage.executionAuthorized).toBe(false);
    expect(stage.blockers[0].id).toBe("READINESS_INPUT_NOT_ACCEPTED");
  }
});
it("structural success or fingerprints cannot authorize any operation", () => {
  const result = evaluateRequisitionReadiness();
  expect(Object.values(result.stages).every(stage => stage.executionAuthorized === false)).toBe(true);
  expect(result.stages.finalization.projectReady).toBe(false);
});
it.each(["finalization", "printing"])("stage guard prevents %s", stage => {
  try { requireRequisitionStageReady(stage); throw new Error("Guard did not block"); }
  catch (error) { expect(error).toBeInstanceOf(ReadinessGateError); expect((error as ReadinessGateError).blockerIds).toContain("BR15"); }
});
it.each(["SUBMITTED", "finalize", "signing", "submission", "", null, { ready: true }])("rejects unknown stage %#", stage => {
  expect(() => requireRequisitionStageReady(stage)).toThrow(ReadinessGateError);
});
it("is deterministic, unique and unaffected by mutations to returned objects", () => {
  const original = evaluateRequisitionReadiness();
  const altered = evaluateRequisitionReadiness(); altered.stages.finalization.blockers.length = 0; altered.stages.finalization.projectReady = true;
  expect(evaluateRequisitionReadiness()).toEqual(original);
  const ids = original.stages.finalization.blockers.map(b => b.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.slice(0, 20)).toEqual(Array.from({ length: 20 }, (_, i) => `BR${String(i + 1).padStart(2, "0")}`));
});
it("does not inspect or disclose supplied patient data", () => {
  const hostile = { get patient() { throw new Error("must not inspect"); }, privateText: "SYNTHETIC_PRIVATE_VALUE" };
  expect(JSON.stringify(evaluateRequisitionReadiness(hostile))).not.toContain("SYNTHETIC_PRIVATE_VALUE");
});
