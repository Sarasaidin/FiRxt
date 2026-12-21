import { describe, expect, it } from "vitest";
import { emptyGnosisValues, fieldError, gnosisInventory, restrictedGnosisFields } from "./gnosis-draft-fields";
import { readRequisitionDraftData, requisitionPatchSchema } from "./laboratory-requisition-draft-data";
import { appendDraftVersion } from "./requisition-versioning";
const purchase = { packageName: "Synthetic", quantity: 1, unitPrice: 1, totalPrice: 1, preparationInstructions: null, includedTests: [{ name: "Historical" }] };
const current = { revision: 7, updatedAt: new Date("2026-12-17T00:00:00Z"), updatedById: "previous-actor" };
describe("integrated 225-entry draft contract", () => {
  it("accounts for all source fields, preserving blanks without defaults", () => {
    expect(gnosisInventory.fields).toHaveLength(225);
    expect(Object.keys(emptyGnosisValues())).toHaveLength(225);
    expect(new Set(Object.values(emptyGnosisValues()))).toEqual(new Set([""]));
  });
  it.each(gnosisInventory.fields)("validates source field $id on the server", f => {
    const value = ["mark", "circle", "specimen"].includes(f.kind) ? "X" : f.kind === "date" ? "2026-12-20" : f.kind === "time" ? "10:00" : ["integer", "amount"].includes(f.kind) ? "1" : "Test";
    expect(fieldError(f.id, "")).toBeNull();
    expect(fieldError(f.id, value) === null).toBe(!restrictedGnosisFields.has(f.id));
  });
  it.each(["2026-02-29", "2026-13-01", "20/12/2026", "2026-12-20T00:00:00Z"])("rejects invalid date %s", value => expect(fieldError("collectionDate", value)).not.toBeNull());
  it("rejects unknown fields, authority values and audit injection", () => {
    for (const clinical of [{ fields: { unknown: "x" } }, { fields: { doctorNotation: "signed" } }, { actorId: "forged" }, { versions: [] }]) expect(requisitionPatchSchema.safeParse({ expectedRevision: 7, data: { clinical } }).success).toBe(false);
  });
  it("merges fields, preserves prior versions and derives audit context", () => {
    const initial = { purchase, clinical: { yourReference: "Original", fields: { history: "First" } } };
    const before = structuredClone(initial);
    const first = appendDraftVersion(initial, { fields: { history: "Second", collectionDate: "2026-12-20" } }, current, "actor");
    const reopened = readRequisitionDraftData(JSON.parse(JSON.stringify(first)))!;
    const next = appendDraftVersion(reopened, { fields: { history: "Third" } }, { ...current, revision: 8 }, "editor");
    expect(initial).toEqual(before); expect(next.purchase).toEqual(purchase);
    expect(next.clinical.fields).toEqual({ history: "Third", collectionDate: "2026-12-20" });
    expect(next.versions.map(v => v.revision)).toEqual([7, 8, 9]);
    expect(next.versions.map(v => v.clinical.fields?.history)).toEqual(["First", "Second", "Third"]);
    expect(next.versions.map(v => v.actorId)).toEqual(["previous-actor", "actor", "editor"]);
    expect(next.versions[0].kind).toBe("baseline");
  });
  it("rejects a broken history instead of replacing it", () => {
    const data = appendDraftVersion({ purchase, clinical: {} }, { fields: { history: "one" } }, current, "actor");
    expect(() => appendDraftVersion(data, { urgent: true }, current, "actor")).toThrow();
    expect(readRequisitionDraftData({ ...data, versions: [...data.versions, { ...data.versions[1], revision: 11 }] })).toBeNull();
  });
  it("keeps legacy reference and urgency consistent with full form values", () => {
    const data = appendDraftVersion({ purchase, clinical: {} }, { fields: { reference: "A", box002: "X" } }, current, "actor");
    expect(data.clinical).toMatchObject({ yourReference: "A", urgent: true });
    const next = appendDraftVersion(data, { yourReference: null, urgent: null }, { ...current, revision: 8 }, "actor");
    expect(next.clinical.fields).toEqual({ reference: "", box002: "" });
  });
});
