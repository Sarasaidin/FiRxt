"use client";
import { useEffect, useRef, useState } from "react";
import { HEALTH_FIXTURE_PLAN_TTL_MS } from "@/lib/local-health-fixture";
type Summary = { clinic: {id:string;name:string;type:string;status:string}; label:string; patient:string; visitAt:string; intent:"create"|"cleanup"; digest:string; expiresAt:number };
export function LocalHealthFixtureControl() {
  const [plan,setPlan] = useState<Summary|null>(null);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(false);
  const loadingRef = useRef(false);
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []); // Display clock only. Never poll, renew or consume a plan.
  async function loadPlan() {
    if (loadingRef.current || busy) return;
    loadingRef.current = true; setLoading(true); setPlan(null); setMessage("");
    try {
      const r = await fetch("/api/local/health-fixture", { cache:"no-store" });
      if (!r.ok) throw new Error();
      setPlan(await r.json()); setNow(Date.now());
    } catch { setMessage("Local fixture control unavailable. Check the server diagnostic code. If the plan expired, explicitly prepare a fresh plan and load it here."); }
    finally { loadingRef.current = false; setLoading(false); }
  }
  async function commit() {
    if (!plan || busy || loadingRef.current || Date.now() >= plan.expiresAt) return;
    if (!window.confirm(plan.intent === "cleanup" ? "Separately approve deletion of this exact test graph, including its synthetic health information?" : "Create one unpaid, non-booking TEST ONLY health exercise?")) return;
    setBusy(true);
    try {
      const r = await fetch("/api/local/health-fixture", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ digest:plan.digest,intent:plan.intent }) });
      setMessage(r.ok ? "Operation confirmed. Return to the clinic dashboard." : "Operation not confirmed. Reconcile read-only; do not retry blindly.");
    } catch { setMessage("Response lost. Reconcile read-only before another operation."); }
    finally { setPlan(null); setBusy(false); }
  }
  return <section className="space-y-4"><h1>Local health fixture control</h1>
    <p>Prepare a plan in the local terminal, then load it here within {HEALTH_FIXTURE_PLAN_TTL_MS / 60000} minutes. Loading never renews or consumes the plan.</p>
    <button disabled={loading || busy} onClick={loadPlan}>{loading ? "Loading prepared plan…" : "Load prepared plan"}</button>
    <p role="alert">TEST ONLY — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT</p>
    {plan && <><p>{plan.clinic.name} — {plan.clinic.id} — {plan.clinic.type} — {plan.clinic.status}</p><p>{plan.patient} — {plan.visitAt}</p>
      <p>Not applicable — non-booking test. No purchase or laboratory entitlement.</p>
      <p>Plan expires: {new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kuala_Lumpur", dateStyle:"medium", timeStyle:"long" }).format(new Date(plan.expiresAt))}</p>
      {now >= plan.expiresAt && <p role="alert">Plan expired. Explicitly prepare a fresh plan, then load it again. No operation was submitted.</p>}
      <button disabled={busy || loading || now >= plan.expiresAt} onClick={commit}>{plan.intent === "cleanup" ? "Approve exact test cleanup" : "Create one test patient and appointment"}</button></>}
    <p role="status">{message}</p></section>;
}
