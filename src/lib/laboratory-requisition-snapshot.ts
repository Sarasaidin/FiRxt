import { z } from "zod";

// Historical Stripe writer: array of test objects. The name-only fixture in
// check-redesign-local.ts is also supported. No catalogue or code translation.
const historicalTest = z.object({
  name: z.string().refine(value => value.trim().length > 0),
  labTestId: z.string().refine(value => value.trim().length > 0).optional(),
  code: z.string().optional(),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  sortOrder: z.number().int().min(-2147483648).max(2147483647).optional(),
}).strict();

export type HistoricalTest = z.infer<typeof historicalTest>;
export type SnapshotValidation = {
  status: "VALID" | "MISSING" | "EMPTY" | "MALFORMED";
  tests: HistoricalTest[];
  blockers: { code: string; message: string }[];
};

export function validateHistoricalTests(snapshot: unknown): SnapshotValidation {
  const blocked = (status: Exclude<SnapshotValidation["status"], "VALID">, message: string): SnapshotValidation => ({
    status, tests: [], blockers: [{ code: `TEST_SNAPSHOT_${status}`, message }],
  });
  if (snapshot === null || snapshot === undefined)
    return blocked("MISSING", "Historical included tests are missing.");
  if (!Array.isArray(snapshot))
    return blocked("MALFORMED", "Historical included tests must be an array of test objects.");
  if (snapshot.length === 0)
    return blocked("EMPTY", "Historical included tests are empty.");
  const result = z.array(historicalTest).safeParse(snapshot);
  if (!result.success)
    return blocked("MALFORMED", "Historical included tests contain an invalid entry or unsupported field.");
  // Preserve strings and array order exactly; code is historical, not verified
  // as a Gnosis code. Never partially return an invalid array.
  return { status: "VALID", tests: result.data, blockers: [] };
}
