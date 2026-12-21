import source from "./gnosis-page2-inventory.json";

// Isolated UI contract only. Never use as LaboratoryRequisition.data or a clinical schema.
export const previewInventory = source;
export type PreviewField = typeof source.fields[number];
export type PreviewDraft = Record<string, string>;
export const PREVIEW_WARNING = "NOT FOR CLINICAL USE - SYNTHETIC PREVIEW ONLY";
export const pendingBusinessRules = Array.from({ length: 20 }, (_, n) => `BR${String(n + 1).padStart(2, "0")}`);
export const blankPreview = (): PreviewDraft => Object.fromEntries(source.fields.map(f => [f.id, ""]));
export function samplePreview(): PreviewDraft {
  return { ...blankPreview(), patientName: "SYNTHETIC PREVIEW PATIENT", reference: "TEST ONLY", history: "Synthetic software test. Not clinical history.", doctorNotation: "TEST AREA ONLY - no signature or authority", officeRemarks: "TEST ONLY - no laboratory processing" };
}
export function validatePreview(value: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) return { _root: "Invalid preview object." };
  const draft = value as Record<string, unknown>;
  if (Object.keys(draft).some(k => !source.fields.some(f => f.id === k))) errors._root = "Unknown preview field.";
  for (const f of source.fields) {
    const v = draft[f.id];
    if (typeof v !== "string" || v.length > 1000 || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(v)) { errors[f.id] = "Use text of at most 1,000 characters without control characters."; continue; }
    if (!v) continue; // Requiredness is unresolved, never invented here.
    if (["mark", "circle"].includes(f.kind) && v !== "X") errors[f.id] = "Use the printed selection or leave unspecified.";
    if (f.kind === "specimen" && v !== "X" && !/^\d+$/.test(v)) errors[f.id] = "Use a tick or whole-number count.";
    if (f.kind === "integer" && !/^\d+$/.test(v)) errors[f.id] = "Use a whole number or leave unspecified.";
    if (f.kind === "amount" && !/^\d+(?:\.\d{1,2})?$/.test(v)) errors[f.id] = "Use an unsigned amount with up to two decimal places.";
    if (f.kind === "date") {
      const time = Date.parse(`${v}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== v) errors[f.id] = "Use a real calendar date (YYYY-MM-DD).";
    }
    if (f.kind === "time" && !/^(?:0?[1-9]|1[0-2]):[0-5]\d$/.test(v)) errors[f.id] = "Use the printed 12-hour format (hh:mm); am/pm is a separate selection.";
  }
  return errors;
}
export function printedValue(f: PreviewField, value: string) {
  return f.kind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("/") : value;
}
/** Measured wrapping: never shrink, truncate or silently add a third page. */
export function layoutPreview(draft: PreviewDraft, measure: (s: string) => number) {
  const errors = validatePreview(draft);
  const lines: Record<string, string[]> = {};
  for (const f of source.fields) {
    if (errors[f.id] || !draft[f.id] || f.kind === "circle" || f.kind === "mark") continue;
    const width = f.rect[2] - 2;
    const result: string[] = [];
    for (const paragraph of printedValue(f, draft[f.id]).split("\n")) {
      let line = "";
      for (const char of paragraph) {
        if (measure(char) > width) { errors[f.id] = "Character does not fit the source area."; break; }
        if (measure(line + char) > width) { result.push(line); line = ""; }
        line += char;
      }
      result.push(line);
    }
    if (result.length * 8 > f.rect[3]) errors[f.id] = "Text exceeds the fixed source area. Shorten synthetic text before preview; it will not be clipped.";
    lines[f.id] = result;
  }
  return { errors, lines };
}
