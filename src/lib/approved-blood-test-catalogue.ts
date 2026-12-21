// Source: WellAI - Gnosis - Blood Test Package.xlsx, Suggest; approval 2026-12-03.
// Resolve only by reviewed source change, never by a request or environment flag.
export type AboDecision = { status: 'EXCLUDED'; include: false; date: '2026-12-03'; reference: string };
export const ABO_DECISION: Readonly<AboDecision> | null = Object.freeze({
  status: 'EXCLUDED', include: false, date: '2026-12-03',
  reference: 'Client confirmation, 2026-12-03, relayed in FiRxt Phase A.1 implementation request',
});
export const ABO_BLOCK_MESSAGE = 'Catalogue configuration blocked: missing or invalid reviewed ABO exclusion decision.';
export const RETIRED_TEST_PACKAGE_ID = 'cmx5ppw7m0001mz2880xkvigk';
export const WORKBOOK_TESTS: Record<number, string> = {
  4: 'Full Blood Count', 5: 'Blood Group (ABO & Rh)',
  8: 'Bilirubins', 9: 'Total Protein', 10: 'Albumin', 11: 'Globulin',
  12: 'ALP', 13: 'AST (SGOT)', 14: 'ALT (SGPT)', 15: 'g-GT',
  18: 'Urea', 19: 'Creatinine', 20: 'Uric Acid', 21: 'Calcium',
  22: 'Phosphate', 23: 'Magnesium', 24: 'Electrolytes', 25: 'MicroAlb /Cre',
  28: 'Glucose', 29: 'HbA1c', 31: 'Total Chol.', 32: 'HDL-Cholesterol',
  33: 'LDL-Chol.', 34: 'Triglycerides', 35: 'Total/HDL-Chol', 36: 'hs-CRP',
  38: 'Apo-B & Apo-A1', 39: 'Homocysteine', 59: 'Urine FEME',
};
export const APPROVED_PACKAGES = [
  { slot: 1, name: 'The "Heart and Stroke" Silent Killer', price: 8000, rows: [4,31,32,33,34,35,36,38,39,59] },
  { slot: 2, name: 'Essentials', price: 6000, rows: [4,8,9,10,11,12,13,14,15,18,19,20,21,22,23,24,28,31,32,33,34,35,36,59] },
  { slot: 3, name: 'The "Sweet Control"', price: 4800, rows: [4,25,28,29,59] },
  { slot: 4, name: 'Bundle: Total Package', price: 12800, rows: [4,8,9,10,11,12,13,14,15,18,19,20,21,22,23,24,25,28,29,31,32,33,34,35,36,38,39,59] },
] as const;
// Pure validation for missing/malformed source decisions; operational callers cannot supply overrides.
export function validateAboDecision(value: unknown): asserts value is Readonly<AboDecision> {
  const d = value as Partial<AboDecision> | null;
  if (!d || d.status !== 'EXCLUDED' || d.include !== false || d.date !== '2026-12-03' ||
      typeof d.reference !== 'string' || !d.reference.trim()) throw new Error(ABO_BLOCK_MESSAGE);
}
export function requireAboDecision() {
  validateAboDecision(ABO_DECISION);
  return ABO_DECISION;
}
export function approvedDefinition(slot: number) {
  requireAboDecision();
  const definition = APPROVED_PACKAGES.find(p => p.slot === slot);
  if (!definition) throw new Error('Invalid official slot');
  const labels = definition.rows.map(r => WORKBOOK_TESTS[r]);
  if (definition.rows.some(r => Number(r) === 5) || labels.includes(WORKBOOK_TESTS[5]))
    throw new Error('Excluded ABO test cannot re-enter an official package');
  return { ...definition, labels };
}
export function assertApprovedDefinition(slot: number, name: string, price: number, labels: string[]) {
  const expected = approvedDefinition(slot);
  if (name !== expected.name || price !== expected.price ||
      JSON.stringify([...labels].sort()) !== JSON.stringify([...expected.labels].sort()))
    throw new Error('Official name, price and tests must match the approved workbook');
}
