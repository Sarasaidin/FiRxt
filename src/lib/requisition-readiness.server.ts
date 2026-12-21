// Server-owned project policy, not patient eligibility or authorization.
// Do not import into client components or populate this policy from request data.
export type ReadinessStage = "draft" | "review" | "finalization" | "printing";
export type ReadinessBlocker = { id: string; category: "decision" | "technical" | "input"; message: string };
const decisionIds = Array.from({ length: 20 }, (_, index) => `BR${String(index + 1).padStart(2, "0")}`);
const technical = [
  ["TECH_REVIEW_PROOF_CONTRACT", "Approve the token or persisted-review proof contract."],
  ["TECH_SIGNING_KEY_CONTRACT", "The token option requires an approved signing-key provisioning contract."],
  ["TECH_KEY_ROTATION", "The token option requires key identifiers, rotation and retirement rules."],
  ["TECH_KEY_STORAGE", "The token option requires an approved server-only key storage boundary."],
  ["TECH_EXPIRY_POLICY", "Approve proof expiry and clock-skew rules."],
  ["TECH_SESSION_BINDING", "Approve server-verifiable per-login session binding."],
  ["TECH_REVOCATION", "Approve logout and revocation behavior."],
  ["TECH_REPLAY_POLICY", "Approve replay, context binding and duplicate-operation behavior."],
  ["TECH_KEY_RECOVERY", "The token option requires fail-closed key-unavailability recovery."],
  ["TECH_FINAL_SNAPSHOT_CONTRACT", "Approve the final two-page snapshot contract and retained versions."],
  ["TECH_CONCURRENCY_VALIDATION", "Approve writer coordination and validate actual transaction races in an authorized environment."],
  ["TECH_AUDIT_RETENTION", "Approve and implement the required audit and retention contract."],
  ["TECH_FINALIZATION_UNIMPLEMENTED", "Finalization is not implemented or enabled."],
] as const;
const stages: ReadinessStage[] = ["draft", "review", "finalization", "printing"];

// No request, approval, fingerprint, snapshot or browser readiness input exists.
// Runtime extra arguments fail closed rather than silently ignoring forged claims.
// Future approvals require evidence review and a deliberate versioned policy edit.
export function evaluateRequisitionReadiness(...untrustedArguments: unknown[]) {
  const decisions: ReadinessBlocker[] = decisionIds.map(id => ({ id, category: "decision", message: `${id}: required decision or explicit applicability exclusion remains unresolved.` }));
  const prerequisites: ReadinessBlocker[] = technical.map(([id, message]) => ({ id, category: "technical", message }));
  const invalid: ReadinessBlocker[] = untrustedArguments.length ? [{ id: "READINESS_INPUT_NOT_ACCEPTED", category: "input", message: "Readiness is server-owned; caller claims are not accepted." }] : [];
  const result = {} as Record<ReadinessStage, { projectReady: boolean; executionAuthorized: false; blockers: ReadinessBlocker[] }>;
  for (const stage of stages) {
    const blockers = [...invalid];
    if (stage === "finalization" || stage === "printing") blockers.push(...decisions, ...prerequisites);
    if (stage === "printing") blockers.push({ id: "TECH_PRINTING_UNIMPLEMENTED", category: "technical", message: "Printing, retained artifacts and authorized reprint handling are not implemented or enabled." });
    result[stage] = { projectReady: blockers.length === 0, executionAuthorized: false, blockers };
  }
  return { policyVersion: "firxt-readiness-v1" as const, stages: result };
}

export class ReadinessGateError extends Error {
  constructor(public readonly blockerIds: string[]) {
    super("Requested workflow stage is not ready.");
    this.name = "ReadinessGateError";
  }
}

// Future consumers must call this in addition to their own fresh authorization,
// scope, eligibility and concurrency checks. This is not a mutation endpoint.
export function requireRequisitionStageReady(stage: unknown): void {
  if (!stages.includes(stage as ReadinessStage)) throw new ReadinessGateError(["READINESS_STAGE_UNSUPPORTED"]);
  const outcome = evaluateRequisitionReadiness().stages[stage as ReadinessStage];
  if (!outcome.projectReady) throw new ReadinessGateError(outcome.blockers.map(blocker => blocker.id));
}
