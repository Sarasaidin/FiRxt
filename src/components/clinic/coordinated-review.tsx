"use client";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { healthLabels, type HealthData } from "@/lib/appointment-health";
import { reviewController } from "./review-state";
import { GnosisDraftEditor, clinicalValues } from "./gnosis-draft-editor";
import { PARTNER_VIEW_EVENT, PARTNER_VIEW_CHANNEL, PARTNER_LEAVE_EVENT } from "@/lib/partner-view";
const Context = createContext<ReturnType<typeof reviewController> | null>(null);
export const useReviewCoordinator = () => useContext(Context);
export function CoordinatedReview({ appointmentId, children }: { appointmentId: string; children: ReactNode }) {
  const [actions] = useState(() => reviewController(appointmentId));
  const state = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  useEffect(() => {
    const invalidate = () => actions.invalidate();
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(PARTNER_VIEW_CHANNEL);
    if (channel) channel.onmessage = invalidate;
    const warn = (event: BeforeUnloadEvent) => { if (actions.dirty()) { event.preventDefault(); event.returnValue = ""; } };
    const leave = (event: Event) => { if (actions.dirty() && !window.confirm("Discard unsaved edits on Page 1 or Page 2 and leave this appointment?")) event.preventDefault(); };
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || event.defaultPrevented || link.target === "_blank") return;
      const url = new URL(link.href, window.location.href);
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      leave(event); if (event.defaultPrevented) event.stopPropagation();
    };
    document.addEventListener("click", click, true);
    window.addEventListener(PARTNER_LEAVE_EVENT, leave);
    window.addEventListener("beforeunload", warn);
    for (const event of [PARTNER_VIEW_EVENT, "focus", "pageshow", "popstate"]) window.addEventListener(event, invalidate);
    document.addEventListener("visibilitychange", invalidate);
    // A displayed review is temporary; refresh explicitly rather than replacing reviewed content silently.
    const timer = window.setInterval(invalidate, 30000);
    return () => {
      clearInterval(timer); channel?.close(); actions.invalidate();
      document.removeEventListener("click", click, true);
      window.removeEventListener(PARTNER_LEAVE_EVENT, leave);
      window.removeEventListener("beforeunload", warn);
      for (const event of [PARTNER_VIEW_EVENT, "focus", "pageshow", "popstate"]) window.removeEventListener(event, invalidate);
      document.removeEventListener("visibilitychange", invalidate);
    };
  }, [actions]);
  const review = state.review;
  return <Context.Provider value={actions}>{children}
    <section id="combined-review" className="space-y-4 rounded-xl border p-4" aria-label="Coordinated review">
      <h2 className="text-2xl font-bold">Review saved Page 1 and Page 2</h2>
      <p>Save or explicitly discard all edits on both pages and resolve conflicts before review. Review uses saved server information and does not create a draft.</p>
      <p>Save edits before switching appointments or clinics. Access revocation or forced navigation can close the forms; unsaved edits are not stored elsewhere.</p>
      <p>Changes clear this temporary review. It expires within 30 seconds; request it again to check current information. This is not clinical acceptance or finalization.</p>
      {actions.items().map((id, index) => <button key={id} disabled={state.busy || !actions.ready(id)} className="mr-3 rounded border p-2 disabled:opacity-50" onClick={() => void actions.load(id)}>Review purchased item {index + 1}</button>)}
      {state.busy && <p role="status">Loading saved review...</p>}
      {state.error && <p role="alert">{state.error}</p>}
      {!review && !state.busy && <p>No current review. Both pages must finish loading and be free of unsaved edits and conflicts.</p>}
      {review && <div className="space-y-3 break-words" aria-label="Saved two-page review">
        <h3 className="font-semibold">Patient: {review.patient.name ?? "Name unavailable"}</h3>
        <p>Page 1 health: {review.health.present ? "Saved observations" : "No saved health record"}</p>
        <dl>{Object.entries(healthLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd className="whitespace-pre-wrap">{review.health.data[key as keyof HealthData] ?? "Not recorded / unknown"}</dd></div>)}<dt>BMI</dt><dd>{review.health.bmi ?? "Not available"}</dd></dl>
        <p>Historical package: {review.purchase.packageName}; quantity: {review.purchase.quantity}</p>
        <ol className="list-decimal pl-6">{review.purchase.includedTests.map((test, index) => <li key={index}>{test.name}</li>)}</ol>
        <p>Historical preparation: {review.purchase.preparationInstructions ?? "Not recorded"}</p>
        <p>Your Reference: {review.clinical.yourReference ?? "Not recorded"}</p>
        <p>Urgent: {review.clinical.urgent == null ? "Unknown" : review.clinical.urgent ? "Yes" : "No"}</p>
        {review.clinical.fields && <details><summary>All saved FR-PE04 draft entries</summary><GnosisDraftEditor prefix="review-fields" values={clinicalValues(review.clinical)} disabled change={() => {}} /></details>}
        <p>Template: {review.template.formCode}, {review.template.formRevision}</p>
        {review.unavailable.map(message => <p key={message}>{message}</p>)}
      </div>}
      <nav className="flex gap-4"><a href="#patient-health" className="underline" onClick={actions.invalidate}>Return to Page 1 for correction</a><a href="#gnosis-drafts" className="underline" onClick={actions.invalidate}>Return to Page 2 for correction</a></nav>
    </section>
  </Context.Provider>;
}
