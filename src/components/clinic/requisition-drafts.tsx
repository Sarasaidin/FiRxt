"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useReviewCoordinator } from "./coordinated-review";
import { draftController, DraftState, Item, Purchase } from "./requisition-draft-state";
import { GnosisDraftEditor, clinicalValues } from "./gnosis-draft-editor";
import { RequisitionDraftDocument } from "./requisition-draft-document";

function PurchaseDetails({ purchase }: { purchase: Purchase }) {
  return <div className="space-y-2 break-words">
    <h3 className="text-lg font-semibold">{purchase.packageName ?? "Historical package name unavailable"}</h3>
    <p>Quantity: {purchase.quantity} · Purchase unit price: RM {(purchase.unitPrice / 100).toFixed(2)} · Purchase total: RM {(purchase.totalPrice / 100).toFixed(2)}</p>
    <p className="text-sm text-gray-600">Historical purchase only; these are not verified Gnosis codes or laboratory billing amounts.</p>
    <ol className="list-decimal space-y-1 pl-6">{purchase.includedTests.map((test, index) => <li className="whitespace-pre-wrap" key={index}>{test.name}</li>)}</ol>
    {purchase.preparationInstructions && <p className="whitespace-pre-wrap">Purchase preparation: {purchase.preparationInstructions}</p>}
  </div>;
}

export function DraftView({ item, state, actions, reload }: { item: Item; state: DraftState;
  actions: ReturnType<typeof draftController>; reload: () => void }) {
  const draft = state.draft;
  const [historyRevision, setHistoryRevision] = useState("");
  const historyVersion = draft?.data.versions?.find(v => String(v.revision) === historyRevision);
  const clinical = { ...draft?.data.clinical, ...state.dirty, fields: { ...draft?.data.clinical.fields, ...state.dirty.fields } };
  const editable = !!draft && !state.readOnly && !state.reloadRequired && !state.busy;
  return <article className="min-w-0 space-y-4 rounded-xl border bg-white p-4" aria-label={`Requisition for ${item.packageName ?? "purchased item"}`}>
    <PurchaseDetails purchase={draft?.data.purchase ?? item} />
    <p>Template: {draft ? `${draft.formCode}, ${draft.formRevision}` : "FR-PE04, Rev 05 (approved template)"}</p>
    <p>{draft?.status === "SUBMITTED" || item.requisition?.status === "SUBMITTED" ? "Submitted — read-only. Local status does not mean Gnosis received this form." : "Draft only — not ready for submission or clinical printing. A saved draft-reference PDF is available for review."}</p>
    {(draft || item.requisition) && <p>Revision: {draft?.revision ?? item.requisition?.revision}</p>}
    {item.blockers.map((blocker, index) => <p key={index} role="alert">{blocker.message}</p>)}
    {!draft && !item.requisition && !state.reloadRequired && (item.canCreate ?
      <button disabled={state.busy} className="rounded-md bg-brand-green-dark px-4 py-2 text-white disabled:opacity-50" onClick={() => void actions.create()}>Create Draft</button> :
      <p>Draft creation unavailable. A valid historical purchase and an eligible paid order are required.</p>)}
    {draft && <form onSubmit={e => { e.preventDefault(); void actions.save(); }} className="space-y-4">
      <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-medium">Editable draft details</legend>
        <div className="min-w-0" data-gnosis-field="reference"><label className="block" htmlFor={`reference-${item.orderItemId}`}>Your Reference</label>
          <input id={`reference-${item.orderItemId}`} className="mt-1 block w-full rounded-md border p-2" maxLength={100} value={clinical.yourReference ?? ""} onChange={e => actions.change({ yourReference: e.target.value })} />
        </div>
        <div className="min-w-0" data-gnosis-field="box002"><label className="block" htmlFor={`urgent-${item.orderItemId}`}>Urgent</label>
          <select id={`urgent-${item.orderItemId}`} className="mt-1 block w-full rounded-md border p-2" value={clinical.urgent == null ? "unknown" : String(clinical.urgent)} onChange={e => actions.change({ urgent: e.target.value === "unknown" ? null : e.target.value === "true" })}>
            <option value="unknown">Not recorded / unknown</option><option value="true">Yes</option><option value="false">No</option>
          </select>
        </div>
      </fieldset>
      <GnosisDraftEditor prefix={`form-${item.orderItemId}`} omitLegacy values={clinicalValues(clinical)} disabled={!editable} change={(id, value) => actions.change({ fields: { [id]: value } })} />
      {!state.readOnly && !state.reloadRequired && <button disabled={!editable || !Object.keys(state.dirty).length} className="rounded-md bg-brand-green-dark px-4 py-2 text-white disabled:opacity-50" type="submit">Save draft</button>}
      {state.readOnly && <p>Read-only. Current requisition or order eligibility does not permit editing.</p>}
    </form>}
    {!!draft?.data.versions?.length && <details><summary>Saved version history ({draft.data.versions.length})</summary>
      <p>Earlier versions are read-only. A baseline records the version present when history began; older edits are not reconstructed.</p>
      <label htmlFor={`history-${item.orderItemId}`}>Read saved revision</label>
      <select id={`history-${item.orderItemId}`} value={historyRevision} onChange={e => setHistoryRevision(e.target.value)}><option value="">Choose a revision</option>
        {draft.data.versions.map(version => <option key={version.revision} value={version.revision}>Revision {version.revision} · {version.recordedAt} · {version.kind}</option>)}
      </select>
      {historyVersion && <GnosisDraftEditor prefix={`history-${item.orderItemId}-${historyVersion.revision}`} values={clinicalValues(historyVersion.clinical)} disabled change={() => {}} />}
    </details>}
    {state.busy && <p role="status">Loading or saving requisition…</p>}
    {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
    {state.message && <p role="status">{state.message}</p>}
    <button disabled={state.busy} className="underline" onClick={reload}>Reload requisition (discard unsaved edits)</button>
  </article>;
}

function DraftItem({ appointmentId, item, reload }: { appointmentId: string; item: Item; reload: () => void }) {
  const coordinator = useReviewCoordinator();
  const [actions] = useState(() => draftController(appointmentId, item.orderItemId));
  const state = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  useEffect(() => coordinator?.attach(`draft:${item.orderItemId}`, () => {
    const s = actions.getSnapshot();
    return { loaded: !item.requisition || !!s.draft, busy: s.busy, dirty: !!Object.keys(s.dirty).length, blocked: s.reloadRequired || !!s.error, revision: s.draft?.revision ?? null };
  }, actions.subscribe), [coordinator, actions, item]);
  useEffect(() => { if (item.requisition) void actions.load(); return actions.cancel; }, [actions, item.requisition]);
  return <><DraftView item={item} state={state} actions={actions} reload={() => {
    if (Object.keys(state.dirty).length && !window.confirm("Discard unsaved requisition edits and reload?")) return;
    if (item.requisition || state.draft) void actions.load(true); else reload();
  }} />{state.draft && <RequisitionDraftDocument appointmentId={appointmentId} itemId={item.orderItemId} draft={state.draft} blocked={state.busy || state.readOnly || state.reloadRequired || !!Object.keys(state.dirty).length || !!coordinator?.dirty()} />}</>;
}

export function RequisitionDrafts({ appointmentId }: { appointmentId: string }) {
  const coordinator = useReviewCoordinator();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => coordinator?.attach("list", () => ({ loaded: items !== null, busy: items === null && !error, dirty: false, blocked: !!error, items: items?.map(item => item.orderItemId) ?? [] })), [coordinator, items, error]);
  useEffect(() => {
    const controller = new AbortController(); setItems(null); setError("");
    fetch(`/api/clinic/appointments/${encodeURIComponent(appointmentId)}/requisitions`, { cache: "no-store", signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error("load"); const body = await response.json();
        if (!controller.signal.aborted) setItems(body.items); })
      .catch(() => { if (!controller.signal.aborted) setError("Unable to load requisitions. Check clinic access and retry."); });
    return () => controller.abort();
  }, [appointmentId, retry]);
  return <RequisitionListView appointmentId={appointmentId} items={items} error={error} retry={retry} reload={() => { if (!coordinator?.dirty() || window.confirm("Discard unsaved edits before reloading requisitions?")) { coordinator?.invalidate(); setRetry(v => v + 1); } }} />;
}

export function RequisitionListView({ appointmentId, items, error, retry, reload }: {
  appointmentId: string; items: Item[] | null; error: string; retry: number; reload: () => void;
}) {
  return <section id="gnosis-drafts" aria-labelledby="gnosis-heading" className="space-y-4">
    <h2 id="gnosis-heading" className="text-2xl font-bold">Page 2: Gnosis Requisition Draft</h2>
    <p>Complete the FR-PE04 draft for each purchased item. Urgent does not send notifications or guarantee processing times. No requisition is sent to Gnosis.</p>
    {error ? <p role="alert">{error} <button className="underline" onClick={reload}>Retry</button></p> :
      items === null ? <p role="status">Loading requisitions…</p> : !items.length ? <p>No purchased blood-test items found.</p> :
      items.map(item => <DraftItem key={`${retry}:${item.orderItemId}`} appointmentId={appointmentId} item={item} reload={reload} />)}
  </section>;
}
