import { expect, it } from "vitest";
import { validateHistoricalTests } from "./laboratory-requisition-snapshot";

it("preserves historical strings, optional fields and array order without code translation", () => {
  const tests = [
    { labTestId: "lab-1", name: " Original name ", code: "LOCAL-CODE", description: null, category: "Historical", notes: null, sortOrder: 9 },
    { name: "Earlier sort number", sortOrder: 1 },
  ];
  expect(validateHistoricalTests(tests)).toEqual({ status: "VALID", tests, blockers: [] });
});
it.each([null, undefined])("distinguishes missing snapshot %s", value => {
  expect(validateHistoricalTests(value)).toMatchObject({ status: "MISSING", tests: [], blockers: [{ code: "TEST_SNAPSHOT_MISSING" }] });
});
it("distinguishes empty snapshots", () => {
  expect(validateHistoricalTests([])).toMatchObject({ status: "EMPTY", tests: [] });
});
it.each([
  {}, "test", 3, ["label"], [null], [[]], [{}], [{ name: "" }], [{ name: "   " }],
  [{ name: 12 }], [{ name: "Test", code: 3 }], [{ name: "Test", labTestId: null }],
  [{ name: "Test", description: 3 }], [{ name: "Test", category: [] }],
  [{ name: "Test", notes: {} }], [{ name: "Test", sortOrder: 1.5 }],
  [{ name: "Test", definitionTestLabels: ["Current label"] }],
])("rejects malformed or unsupported snapshots %#", value => {
  expect(validateHistoricalTests(value)).toMatchObject({ status: "MALFORMED", tests: [], blockers: [{ code: "TEST_SNAPSHOT_MALFORMED" }] });
});
it("never returns partial tests or sensitive values in validation errors", () => {
  const result = validateHistoricalTests([{ name: "Valid" }, { name: "Sensitive patient", notes: { secret: "NRIC" } }]);
  expect(result.tests).toEqual([]);
  expect(JSON.stringify(result)).not.toMatch(/Sensitive patient|NRIC/);
});
it("supports the existing name-only fixture without fabricating fields", () => {
  expect(validateHistoricalTests([{ name: "Historical test" }]).tests).toEqual([{ name: "Historical test" }]);
});
