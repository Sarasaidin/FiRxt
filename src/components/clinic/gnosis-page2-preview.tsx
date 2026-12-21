"use client";
/* eslint-disable @next/next/no-img-element -- Isolated Vite preview; no Next image service or external requests. */
import { useRef, useState } from "react";
import { syntheticDrafts } from "@/lib/gnosis-preview-drafts";
import { healthLabels, calculateBmi } from "@/lib/appointment-health";
import { blankPreview, samplePreview, validatePreview, layoutPreview, previewInventory as inventory, pendingBusinessRules, PREVIEW_WARNING, PreviewDraft } from "@/lib/gnosis-page2-preview";
import "./gnosis-page2-preview.css";

// No fetch, production form import, appointment IDs or route integration.
export function GnosisPage2Preview({ templateImage }: { templateImage: string }) {
  const [draft, setDraft] = useState<PreviewDraft>(blankPreview);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const [storageBusy, setStorageBusy] = useState(false);
  const storageLock = useRef(false);
  async function persist(save: boolean) {
    if (storageLock.current) return;
    if (!save && !window.confirm("Replace current edits with the latest saved synthetic draft?")) return;
    storageLock.current = true; setStorageBusy(true);
    try {
      if (save) { const invalid = validatePreview(draft); setErrors(invalid); if (Object.keys(invalid).length) { setMessage("Correct preview format errors before saving."); return; } }
      const history = await syntheticDrafts(save ? { expected: revision, values: draft } : undefined);
      const latest = history.at(-1);
      if (!latest) { setMessage("No saved synthetic draft. Current edits retained."); return; }
      setRevision(latest.revision);
      if (!save) { setDraft(latest.values); setErrors({}); setPrint(null); }
      setMessage(`Synthetic draft revision ${latest.revision} ${save ? "saved" : "reopened"}. Earlier revisions retained locally. No requisition created.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Synthetic storage unavailable. Edits retained."); }
    finally { storageLock.current = false; setStorageBusy(false); }
  }
  const [print, setPrint] = useState<ReturnType<typeof layoutPreview> | null>(null);
  const change = (id: string, value: string) => { setDraft(d => ({ ...d, [id]: value })); setPrint(null); setMessage(""); setErrors(e => { const next = { ...e }; delete next[id]; return next; }); };
  function preview() {
    const canvas = document.createElement("canvas"); const context = canvas.getContext("2d");
    if (!context) { setErrors({ _root: "Text measurement unavailable; print preview blocked." }); return; }
    context.font = "7px Arial";
    const result = layoutPreview(draft, text => context.measureText(text).width);
    setErrors(result.errors); setPrint(Object.keys(result.errors).length ? null : result);
    setMessage(Object.keys(result.errors).length ? "Correct the highlighted fields before preparing the two-page preview." : "Two-page synthetic layout ready. Nothing was saved or submitted.");
  }
  return <main className="gnosis-preview">
    <div className="editor">
      <header><p className="eyebrow">FiRxt / isolated form development</p><h1>Gnosis FR-PE04 Rev 05</h1><h2>TEST REQUISITION FORM (General)</h2>
        <p className="warning">{PREVIEW_WARNING}</p>
        <p>Editable source transcription. Use synthetic data only. Unsaved edits disappear on reload. Explicitly saved drafts remain in this browser&apos;s isolated preview storage. Never enter real patient information. No appointment, payment, requisition or health record is created.</p>
        <p>Blank and unchecked mean unspecified, never a negative clinical finding. Printed codes are source labels, not package mappings or entitlement. Options remain independent while clinical selection rules are unresolved.</p>
        <p>Practitioner, signature/stamp, barcode and Lab Office Use areas accept synthetic notation only. No signature, barcode, consent or authority is generated.</p>
        <details><summary>Unresolved decisions and source reference</summary><p>{pendingBusinessRules.join(", ")} remain unresolved. Field-level dependencies appear below. Requiredness, mappings, dependencies, identity verification, consent/signing, billing, correction and layout acceptance are not supplied by this preview.</p><p>{inventory.declarations}</p><p>Official source: {inventory.source} · 1 page · FR-PE04 Rev 05 · Effective: Jan 2025</p></details>
      </header>
      <fieldset className="toolbar" disabled={storageBusy}><button type="button" onClick={() => { setDraft(samplePreview()); setPrint(null); setErrors({}); setMessage("Named synthetic sample loaded in memory only."); }}>Load synthetic sample</button><button type="button" onClick={() => { if (window.confirm("Discard all preview edits?")) { setDraft(blankPreview()); setPrint(null); setErrors({}); setMessage(""); } }}>Clear preview edits</button><button type="button" onClick={preview}>Preview combined two-page layout</button></fieldset>
      <section aria-label="Synthetic draft storage"><p>Browser-local synthetic workspace. Current revision: {revision}. Saves append a revision; stale saves cannot overwrite another tab. Clearing browser site data removes this test history.</p><button type="button" disabled={storageBusy} onClick={() => void persist(true)}>Save synthetic draft revision</button><button type="button" disabled={storageBusy} onClick={() => void persist(false)}>Reopen latest synthetic draft</button></section>
      <form onSubmit={e => { e.preventDefault(); const result = validatePreview(draft); setErrors(result); setMessage(Object.keys(result).length ? "Correct preview format errors." : "Synthetic draft checked in memory only. Clinical completeness remains unresolved."); }}>
        {inventory.sections.map(section => <fieldset key={section.id} disabled={storageBusy}><legend>{section.label}</legend><p className="dependencies">Pending: {section.br.join(", ")} · BR15 requiredness</p>
          {section.id === "header" && <div className="source-header"><strong>Gnosis Laboratories Malaysia</strong><p>HQ 1-1 &amp; 1-2, Jalan USJ 21/11, 47630 Subang Jaya, Selangor, Malaysia.</p><p>Tel: 03-5885 8501 /8502 /8503 · Fax: 03-5885 8510 · www.gnosis-healthcare.com</p><p>Penang: 04-6428 771 · Kulim: 04-4902 315 · Ipoh: 05-5475 663 · Klang: 03-3311 5817 · S’ban: 06-6316788 · Melaka: 06-2811 288 · JB: 07-2445 177 · Kuantan: 011-1653 7500 · KK: 088-212 525 · Bintulu: 086-317 400 · Sibu: 084-332 600 · Kuching: 082-245 996 · Miri: 085-439 068</p></div>}
          {section.id === "specimen" && <p>Specimen Note: √ Tick or specify number at □ box, Specify type and origin at ______________</p>}
          {section.id === "general" && <p>TEST REQUESTED – √ Tick at the □ box and/or Circle on the Code or Write the Code &amp; Test Name clearly in column</p>}
          {section.id === "tag" && <p>Printed restrictions: for GQY5/8 — FT3, HPYG, A1C, APOP, HCY. for GQY/H8 — 153, 199, EBVA. Not an approved entitlement rule.</p>}
          <div className="field-grid">{inventory.fields.filter(f => f.section === section.id).map(f => <div key={f.id} className={`field ${f.kind === "area" ? "wide" : ""}`} data-field={f.id}>
            <label htmlFor={`preview-${f.id}`}>{f.label}</label>
            {["mark", "circle"].includes(f.kind) ? <div className="check"><input id={`preview-${f.id}`} type="checkbox" checked={draft[f.id] === "X"} onChange={e => change(f.id, e.target.checked ? "X" : "")} /><span>{f.kind === "circle" ? "Circle printed option" : "Tick printed box"} · {draft[f.id] ? "Selected" : "Unspecified"}</span></div>
              : f.kind === "specimen" ? <div className="specimen"><input id={`preview-${f.id}`} value={draft[f.id]} onChange={e => change(f.id,e.target.value)} aria-invalid={!!errors[f.id]} aria-describedby={`hint-${f.id}${errors[f.id] ? ` error-${f.id}` : ""}`} /><button type="button" aria-label={`Tick ${f.label}`} onClick={() => change(f.id,"X")}>Tick</button><span id={`hint-${f.id}`}>Tick (X) or count; blank = unspecified</span></div>
              : f.kind === "area" ? <textarea id={`preview-${f.id}`} rows={3} value={draft[f.id]} onChange={e => change(f.id,e.target.value)} aria-invalid={!!errors[f.id]} aria-describedby={errors[f.id] ? `error-${f.id}` : undefined} />
              : <input id={`preview-${f.id}`} type="text" value={draft[f.id]} onChange={e => change(f.id,e.target.value)} aria-invalid={!!errors[f.id]} aria-describedby={errors[f.id] ? `error-${f.id}` : undefined} placeholder={f.kind === "date" ? "YYYY-MM-DD" : f.kind === "time" ? "hh:mm" : "Unspecified"} />}
            {errors[f.id] && <p id={`error-${f.id}`} className="error" role="alert">{errors[f.id]}</p>}<small>Source page 1 · {f.id}</small>
          </div>)}</div>
        </fieldset>)}
        <p>While copy: Lab’s copy · Pink Copy: Client’s copy · FR-PE04 Rev 05 Effective: Jan 2025</p>
        <p>The source says “While copy”; no correction to “White” has been assumed.</p>
        <button type="submit">Validate synthetic draft</button>
      </form>
      <p role="status">{message}</p>{errors._root && <p role="alert">{errors._root}</p>}
      <p className="warning">Finalization, submission and clinical printing unavailable. No production readiness gate is bypassed.</p>
      <details><summary>Official source facsimile — every printed element</summary><img src={templateImage} alt="Official one-page FR-PE04 Rev 05 source, including logo, instructions, fields and footer" className="source-image" /></details>
    </div>
    {!print && <p className="print-blocked">Print preview unavailable. Prepare a valid synthetic layout first.</p>}
    {print && <div className="print-layout" aria-label="Combined two-page synthetic print preview">
      <section className="paper health-paper"><h1>Page 1: Patient Health &amp; Lifestyle</h1><p className="warning">{PREVIEW_WARNING}</p><h2>SYNTHETIC PREVIEW PATIENT</h2><p>Closed software-test sample. No database record or appointment association.</p><dl>{Object.entries(healthLabels).map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{key === "weight" ? "70 kg (synthetic)" : key === "height" ? "175 cm (synthetic)" : "Not supplied — synthetic preview"}</dd></div>)}<div><dt>BMI</dt><dd>{calculateBmi(70,175)} (derived software test)</dd></div></dl><p>Page 2 entries are independent preview edits. Neither page proves clinical review or consent.</p><footer>1 / 2 · SYNTHETIC SOFTWARE TEST</footer></section>
      <section className="paper requisition-paper"><img src={templateImage} alt="Blank official template background" />
        {inventory.fields.filter(f => draft[f.id]).map(f => <span key={f.id} data-print-field={f.id} className={`overlay ${f.kind}`} style={{left:`${f.rect[0]}pt`,top:`${f.rect[1]}pt`,width:`${f.rect[2]}pt`,height:`${f.rect[3]}pt`}}>{f.kind === "circle" ? "" : f.kind === "mark" ? "X" : print.lines[f.id]?.join("\n")}</span>)}
        <strong className="watermark">{PREVIEW_WARNING}</strong><footer>2 / 2 · EDITABLE PROTOTYPE — NOT A LABORATORY REQUEST</footer>
      </section>
    </div>}
  </main>;
}
