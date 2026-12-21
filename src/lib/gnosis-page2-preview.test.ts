import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { blankPreview, layoutPreview, pendingBusinessRules, previewInventory as inventory, samplePreview, validatePreview } from "./gnosis-page2-preview";

it("pins the complete one-page source and accounts for all 121 printed boxes", () => {
  expect(createHash("sha256").update(readFileSync(inventory.source)).digest("hex")).toBe(inventory.sha256);
  expect(inventory.pages).toBe(1); expect(inventory.widgets).toBe(0);
  expect(inventory.printedBoxes).toBe(121);
  expect(inventory.fields.filter(f=>f.id.startsWith("box"))).toHaveLength(119);
  expect(inventory.instructionBoxes).toHaveLength(2);
  expect(inventory.fields).toHaveLength(225);
  expect(new Set(inventory.fields.map(f=>f.id)).size).toBe(225);
  expect(inventory.fields.filter(f=>f.kind==="circle")).toHaveLength(73);
  expect(inventory.sourceLines).toHaveLength(141);
  expect(inventory.fields.find(f=>f.id==="patientName")?.label).toBe("Patient’s Name (Block Letter):");
  expect(JSON.stringify(inventory)).not.toMatch(/â€™|â€“|â€œ/);
});
it("keeps all fields optional, independent and unapproved", () => {
  expect(validatePreview(blankPreview())).toEqual({}); expect(validatePreview(samplePreview())).toEqual({});
  expect(pendingBusinessRules).toHaveLength(20);
  const draft=blankPreview(); for(const f of inventory.fields) if(["mark","circle"].includes(f.kind)) draft[f.id]="X";
  expect(validatePreview(draft)).toEqual({}); // No invented exclusivity or package entitlement.
});
describe.each(inventory.fields)("source field $id ($label)", f => {
  it("has a bounded print target and accepts its editable type", () => {
    const [x,y,w,h]=f.rect; expect(x).toBeGreaterThanOrEqual(0);expect(y).toBeGreaterThanOrEqual(0);expect(w).toBeGreaterThan(0);expect(h).toBeGreaterThan(0);expect(x+w).toBeLessThanOrEqual(612);expect(y+h).toBeLessThanOrEqual(792);
    expect(inventory.sections.some(s=>s.id===f.section)).toBe(true);
    const value = ["mark","circle","specimen"].includes(f.kind)?"X":f.kind==="date"?"2000-02-29":f.kind==="time"?"10:00":f.kind==="integer"?"1":f.kind==="amount"?"1.25":"TEST";
    expect(validatePreview({...blankPreview(),[f.id]:value})).toEqual({});
  });
  it("rejects non-text/oversized/control input without altering draft", () => {
    const draft={...blankPreview(),[f.id]:"\u0000PRIVATE"};const before=structuredClone(draft);
    expect(validatePreview(draft)[f.id]).toBeDefined();expect(draft).toEqual(before);
    expect(validatePreview({...draft,[f.id]:"x".repeat(1001)})[f.id]).toBeDefined();
    expect(validatePreview({...draft,[f.id]:false})[f.id]).toBeDefined();
  });
});
it.each(["2026-02-29","2026-13-01","17/12/2026","2026-12-17T00:00:00Z"])("rejects invalid date %s", value=>expect(validatePreview({...blankPreview(),dob:value}).dob).toBeDefined());
it.each(["00:00","13:00","10:60","am"])("rejects invalid 12-hour time %s",value=>expect(validatePreview({...blankPreview(),collectionTime:value}).collectionTime).toBeDefined());
it("strictly rejects unknown fields and invalid root types",()=>{
  for(const value of [null,[],false,{...blankPreview(),submitted:true}])expect(validatePreview(value)._root).toBeDefined();
});
it("rejects invalid checkbox, specimen count, age and amount formats",()=>{
  for(const f of inventory.fields.filter(f=>["mark","circle","specimen","integer","amount"].includes(f.kind))) expect(validatePreview({...blankPreview(),[f.id]:"-bad"})[f.id]).toBeDefined();
});
it("print layout rejects overflow without clipping, mutating or shrinking",()=>{
  const draft={...samplePreview(),history:"Z".repeat(1000)};const before=structuredClone(draft);
  expect(layoutPreview(draft,s=>s.length*4).errors.history).toBeDefined();expect(draft).toEqual(before);
  expect(layoutPreview(samplePreview(),s=>s.length*3.5).errors).toEqual({});
  expect(layoutPreview({...blankPreview(),dob:"2000-02-29"},s=>s.length*3).lines.dob).toEqual(["29/02/2000"]);
});
