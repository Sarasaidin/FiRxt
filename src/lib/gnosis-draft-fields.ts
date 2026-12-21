import { z } from "zod";
import inventory from "./gnosis-page2-inventory.json";

export { inventory as gnosisInventory };
export type GnosisValues = Record<string, string>;
// These source areas imply authority this application cannot establish.
export const restrictedGnosisFields = new Set(["barcode", "doctorNotation", "officeDateTime", "officeRemarks", "registeredBy"]);
export const emptyGnosisValues = (): GnosisValues => Object.fromEntries(inventory.fields.map(f => [f.id, ""]));
export function fieldError(id: string, value: string): string | null {
  const f = inventory.fields.find(f => f.id === id);
  if (!f) return "Unknown form field.";
  if (value.length > 1000 || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(value)) return "Use at most 1,000 characters without control characters.";
  if (!value) return null;
  if (restrictedGnosisFields.has(id)) return "Signing, barcode and laboratory office entry are unavailable.";
  if (["mark", "circle"].includes(f.kind) && value !== "X") return "Select the printed option or leave blank.";
  if (f.kind === "specimen" && value !== "X" && !/^\d+$/.test(value)) return "Enter X or a whole-number count.";
  if (f.kind === "integer" && !/^\d+$/.test(value)) return "Enter a whole number.";
  if (f.kind === "amount" && !/^\d+(?:\.\d{1,2})?$/.test(value)) return "Enter an unsigned amount with at most two decimal places.";
  if (f.kind === "date") {
    const time = Date.parse(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) return "Enter a real date as YYYY-MM-DD.";
  }
  if (f.kind === "time" && !/^(?:0?[1-9]|1[0-2]):[0-5]\d$/.test(value)) return "Enter hh:mm in the printed 12-hour format.";
  if (id === "reference" && (value.length > 100 || /[\r\n\t]/.test(value))) return "Use at most 100 characters on one line.";
  return null;
}
export const gnosisFieldsSchema = z.record(z.string(), z.string()).superRefine((values, ctx) => {
  for (const [id, value] of Object.entries(values)) {
    const error = fieldError(id, value);
    if (error) ctx.addIssue({ code: "custom", path: [id], message: error });
  }
});
