"use client";
/* eslint-disable @next/next/no-img-element -- Static verified facsimile used at exact PDF dimensions. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { healthLabels, HealthData } from "@/lib/appointment-health";
import { layoutPreview, previewInventory } from "@/lib/gnosis-page2-preview";
import { clinicalValues } from "./gnosis-draft-editor";
import type { Draft } from "./requisition-draft-state";
import { useReviewCoordinator } from "./coordinated-review";
import "./requisition-draft-document.css";

type DocumentData = { patientName: string | null; health: HealthData; healthRevision: string | null; bmi: number | null };
export function RequisitionDraftDocument({ appointmentId, itemId, draft, blocked }: {
  appointmentId: string; itemId: string; draft: Draft; blocked: boolean;
}) {
  const coordinator = useReviewCoordinator();
  const [snapshot, setSnapshot] = useState<{ requisition: Draft; document: DocumentData } | null>(null);
  const [layout, setLayout] = useState<ReturnType<typeof layoutPreview> | null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); const generation = useRef(0);
  const healthRef = useRef<HTMLDivElement>(null); const [fits, setFits] = useState(false);
  useEffect(() => { const counter = generation; counter.current++; setSnapshot(null); setLayout(null); return () => { counter.current++; }; }, [draft, blocked]);
  useEffect(() => coordinator?.subscribe(() => { generation.current++; setSnapshot(null); setLayout(null); }), [coordinator]);
  useEffect(() => { setFits(!!healthRef.current && healthRef.current.scrollHeight <= healthRef.current.clientHeight); }, [snapshot]);
  async function load() {
    if (busyRef.current || blocked) return;
    if (coordinator && !coordinator.ready(itemId)) { setError("Load both pages, save or discard all edits and resolve conflicts before preparing a document."); return; }
    busyRef.current = true; setBusy(true); setError(""); const ticket = ++generation.current;
    try {
      const response = await fetch(`/api/clinic/appointments/${encodeURIComponent(appointmentId)}/items/${encodeURIComponent(itemId)}/requisition?document=1`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const body = await response.json();
      if (ticket !== generation.current) return;
      if (body.requisition?.revision !== draft.revision || !body.document) throw new Error();
      const context = document.createElement("canvas").getContext("2d"); if (!context) throw new Error();
      context.font = "7px Arial";
      const measured = layoutPreview(clinicalValues(body.requisition.data.clinical), text => context.measureText(text).width);
      if (Object.keys(measured.errors).length) { setError("Some saved values exceed the fixed official field areas. Shorten those values before printing: " + Object.keys(measured.errors).join(", ")); return; }
      setLayout(measured); setSnapshot(body);
    } catch { if (ticket === generation.current) setError("Unable to prepare the current saved draft. Reload the appointment and check access."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  const values = snapshot ? clinicalValues(snapshot.requisition.data.clinical) : {};
  return <>
    <button type="button" className="underline" disabled={blocked || busy} onClick={() => void load()}>Preview saved two-page draft</button>
    {error && <p role="alert">{error}</p>}
    {snapshot && layout && createPortal(<div id="gnosis-draft-print" role="dialog" aria-modal="true" aria-label="Saved two-page draft reference">
      <div className="document-controls"><p>DRAFT REFERENCE ONLY — NOT SIGNED OR SUBMITTED. This does not authorize laboratory processing. Values are a point-in-time read; subsequent changes are not included.</p>
        <button autoFocus onClick={() => setSnapshot(null)}>Close document</button>
        <button disabled={!fits} onClick={() => window.print()}>Print / save draft PDF</button>
        {!fits && <p role="alert">Page 1 exceeds its fixed page boundary. Printing is blocked; health information has not been truncated.</p>}
      </div>
      <section className="document-paper document-health"><div ref={healthRef} className="health-bounds">
        <h1>Page 1: Patient Health &amp; Lifestyle</h1><p className="document-warning">DRAFT REFERENCE ONLY — NOT FOR LABORATORY PROCESSING</p>
        <h2>{snapshot.document.patientName ?? "Name unavailable"}</h2>
        <p>Requisition revision {snapshot.requisition.revision} · Health revision {snapshot.document.healthRevision ?? "No saved record"}</p>
        <dl>{Object.entries(healthLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{String(snapshot.document.health[key as keyof HealthData] ?? "Not recorded")}</dd></div>)}<div><dt>BMI</dt><dd>{snapshot.document.bmi ?? "Not available"}</dd></div></dl>
        <p>Historical purchase: {snapshot.requisition.data.purchase.packageName}. Quantity: {snapshot.requisition.data.purchase.quantity}. Test selections on Page 2 are unverified draft entries, not new entitlement.</p>
      </div><footer>1 / 2 · DRAFT — NOT SIGNED OR SUBMITTED</footer></section>
      <section className="document-paper document-requisition"><img src="/templates/gnosis/FR-PE04-Rev05-reference.png" alt="Official FR-PE04 Rev.05 facsimile" />
        {previewInventory.fields.filter(f => values[f.id]).map(f => <span key={f.id} className={`document-overlay ${f.kind}`} style={{ left: `${f.rect[0]}pt`, top: `${f.rect[1]}pt`, width: `${f.rect[2]}pt`, height: `${f.rect[3]}pt` }}>{f.kind === "circle" ? "" : f.kind === "mark" ? "X" : layout.lines[f.id]?.join("\n")}</span>)}
        <strong className="document-watermark">DRAFT REFERENCE ONLY — NOT SIGNED OR SUBMITTED</strong><footer>2 / 2 · NO LABORATORY AUTHORITY · FR-PE04 Rev 05</footer>
      </section>
    </div>, document.body)}
  </>;
}
