"use client";
import { gnosisInventory, restrictedGnosisFields, fieldError, emptyGnosisValues, GnosisValues } from "@/lib/gnosis-draft-fields";
import type { Clinical } from "./requisition-draft-state";

export function clinicalValues(clinical: Clinical): GnosisValues {
  return { ...emptyGnosisValues(), ...clinical.fields, reference: clinical.yourReference ?? "", box002: clinical.urgent === true ? "X" : "" };
}
export function GnosisDraftEditor({ values, change, disabled = false, prefix, omitLegacy = false }: {
  values: GnosisValues; change: (id: string, value: string) => void; disabled?: boolean; prefix: string; omitLegacy?: boolean;
}) {
  return <div className="space-y-5">
    <p>FR-PE04 Rev.05 draft transcription. Blank means unspecified. Printed options and codes do not establish purchased entitlement. Enter only verified information; no values are inferred from the package or Page 1. Saving is not signing, submission or laboratory acceptance.</p>
    <p>Barcode, practitioner signature/stamp and Lab Office Use remain blank and disabled pending authorized source and signing policies. All other entries are optional while mandatory and conditional rules remain unresolved.</p>
    <a className="underline" href="/templates/gnosis/FR-PE04-Rev05.pdf" target="_blank" rel="noreferrer">Official blank source, including instructions and references</a>
    {gnosisInventory.sections.map(section => <fieldset disabled={disabled} key={section.id} className="rounded border p-4">
      <legend className="font-semibold">{section.label}</legend>
      <p className="mb-3 text-sm">Pending decisions: {section.br.join(", ")}; BR15 requiredness.</p>
      {section.id === "specimen" && <p>Specimen Note: √ Tick or specify number at □ box, Specify type and origin at ______________</p>}
      {section.id === "general" && <p>TEST REQUESTED – √ Tick at the □ box and/or Circle on the Code or Write the Code &amp; Test Name clearly in column</p>}
      {section.id === "tag" && <p>Printed restrictions: for GQY5/8 — FT3, HPYG, A1C, APOP, HCY. for GQY/H8 — 153, 199, EBVA. These are not verified purchase mappings.</p>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{gnosisInventory.fields.filter(f => f.section === section.id && (!omitLegacy || !["reference", "box002"].includes(f.id))).map(f => {
        const id = `${prefix}-${f.id}`; const value = values[f.id] ?? ""; const error = fieldError(f.id, value); const restricted = restrictedGnosisFields.has(f.id);
        const common = { id, disabled: restricted, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined };
        return <div className={f.kind === "area" ? "md:col-span-2" : ""} data-gnosis-field={f.id} key={f.id}>
          <label className="block text-sm font-medium" htmlFor={id}>{f.label}</label>
          {["mark", "circle"].includes(f.kind) ? <input {...common} className="h-5 w-5" type="checkbox" checked={value === "X"} onChange={e => change(f.id, e.target.checked ? "X" : "")} /> :
            f.kind === "area" ? <textarea {...common} className="w-full rounded border p-2" rows={3} maxLength={1000} value={value} onChange={e => change(f.id, e.target.value)} /> :
            <input {...common} className="w-full rounded border p-2" type={f.kind === "date" ? "date" : "text"} inputMode={["integer", "amount"].includes(f.kind) ? "decimal" : "text"} maxLength={1000} value={value} placeholder={f.kind === "time" ? "hh:mm (12-hour)" : f.kind === "specimen" ? "X or count" : "Unspecified"} onChange={e => change(f.id, e.target.value)} />}
          {restricted && <p className="text-sm">Unavailable: authorized source/signing policy required.</p>}
          {error && <p id={`${id}-error`} role="alert" className="text-red-700">{error}</p>}
        </div>;
      })}</div>
    </fieldset>)}
    <p className="text-sm">While copy: Lab’s copy · Pink Copy: Client’s copy · FR-PE04 Rev 05 Effective: Jan 2025</p>
  </div>;
}
