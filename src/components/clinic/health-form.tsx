"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { calculateBmi, healthOptions, healthLabels, HealthData } from "@/lib/appointment-health";
import { appointmentDate, packageName } from "./appointments";

import { useReviewCoordinator } from "./coordinated-review";
import { healthController } from "./health-form-state";


export function HealthForm({ id }: { id: string }) {
  const coordinator = useReviewCoordinator();
  const actions = useMemo(() => healthController(id), [id]);
  const { appointment, health, dirty, error, message, busy, stale } = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  useEffect(() => coordinator?.attach("health", () => {
    const s = actions.getSnapshot();
    return { loaded: !!s.appointment, busy: s.busy, dirty: !!Object.keys(s.dirty).length, blocked: s.stale || !!s.error, revision: s.revision };
  }, actions.subscribe), [coordinator, actions]);
  useEffect(() => { void actions.reload(); return () => actions.cancel(); }, [actions]);
  useEffect(() => {
    if (!Object.keys(dirty).length) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function reload() {
    const confirmed = !Object.keys(dirty).length || window.confirm("Discard your unsaved health edits and load the latest saved information for review?");
    if (confirmed) void actions.reload(true);
  }
  const change = actions.change;
  function input(key: keyof HealthData) {
    const options = healthOptions[key as keyof typeof healthOptions];
    const cls = "mt-1 block w-full rounded-md border border-gray-300 bg-white p-2";
    return <div key={key} className="block text-sm font-medium"><label htmlFor={`health-${key}`}>{healthLabels[key]}</label>
      {options ? <select id={`health-${key}`} className={cls} value={health[key] ?? ""} onChange={e => change(key, e.target.value || null)}><option value="">Not recorded / unknown</option>{options.map(o => <option key={o}>{o}</option>)}</select>
      : key === "healthConditions" ? <textarea id={`health-${key}`} className={cls} maxLength={5000} value={health.healthConditions ?? ""} onChange={e => change(key, e.target.value || null)} />
      : <input id={`health-${key}`} className={cls} type="number" min={key === "weight" || key === "height" ? "0.01" : "1"} max={key === "weight" || key === "height" ? "1000" : "500"} step={key === "weight" || key === "height" ? "0.01" : "1"} value={health[key] ?? ""} onChange={e => change(key, e.target.value === "" ? null : Number(e.target.value))} />}
    </div>;
  }
  if (!appointment) return error ? <div role="alert">{error} <button onClick={reload} className="underline">Retry</button></div> : <p role="status">Loading appointmentâ€¦</p>;
  return <div className="space-y-6">
    <Link className="text-brand-green underline" href="/partner-dashboard" onClick={e => { if (!coordinator && Object.keys(dirty).length && !window.confirm("Leave and discard unsaved health edits?")) e.preventDefault(); }}>Back to appointments</Link>
    <h1 className="text-2xl font-bold">Appointment Health Record</h1>
    {appointment.localFixture && <p role="alert">TEST ONLY — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT</p>}
    <dl className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2">{[["Patient Name", appointment.order.user.name || "Unnamed patient"], ["IC Number", appointment.order.user.nric ?? "Not provided"], ["Blood Test Package", packageName(appointment)], ["Appointment Date", appointmentDate(appointment)], ["Visit Status", appointment.status.replaceAll("_", " ")], ["Payment Status", appointment.localFixture ? "Not applicable \u2014 non-booking test" : appointment.order.paymentStatus]].map(([k,v]) => <div key={k}><dt className="text-sm text-gray-500">{k}</dt><dd className="break-words font-medium">{v}</dd></div>)}</dl>
    <p className="text-sm text-gray-600">Information recorded for this appointment only. Saving does not update the customer account, booking status or payment status. Blank fields mean not recorded, not a negative finding.</p>
    <form onSubmit={e => { e.preventDefault(); void actions.save(); }} className="space-y-6">
      <fieldset disabled={busy} className="space-y-6">
        <section className="rounded-xl border bg-white p-4"><h2 className="mb-4 text-lg font-semibold">Age &amp; Physique</h2><div className="grid gap-4 sm:grid-cols-2">{input("weight")}{input("height")}<label className="text-sm font-medium">BMI<input readOnly className="mt-1 block w-full rounded-md border bg-gray-50 p-2" value={calculateBmi(health.weight, health.height) ?? ""} /></label>{input("gender")}</div></section>
        <section className="rounded-xl border bg-white p-4"><h2 className="mb-4 text-lg font-semibold">Health &amp; Fitness</h2><div className="grid gap-4 sm:grid-cols-2">{input("healthConditions")}{input("systolic")}{input("diastolic")}</div></section>
        <section className="rounded-xl border bg-white p-4"><h2 className="mb-4 text-lg font-semibold">Lifestyle</h2><div className="grid gap-4 sm:grid-cols-2">{(["smokingStatus", "alcoholConsumption", "maritalStatus", "workingStatus", "race"] as const).map(input)}</div></section>
        <button type="submit" disabled={stale} className="rounded-md bg-brand-green px-5 py-2 text-white">{busy ? "Savingâ€¦" : "Save health information"}</button>
      </fieldset>
      {stale && <button type="button" disabled={busy} onClick={reload} className="underline">Reload latest health information (discard unsaved edits)</button>}
      {error && <p role="alert" className="text-red-700">{error}</p>}{message && <p role="status" className="text-green-700">{appointment.localFixture ? "Health information saved. This non-booking test fixture cannot create a laboratory requisition." : message}</p>}
    </form>
    {appointment.localFixture && <div className="space-y-2">
      <a className="text-brand-green underline" href="/templates/gnosis/FR-PE04-Rev05.pdf" target="_blank" rel="noopener noreferrer">View blank Gnosis FR-PE04 template &mdash; reference only</a>
      <p className="text-sm text-gray-600">Opens the blank PDF in a new tab. Opening it does not create a requisition or transfer patient information.</p>
    </div>}
  </div>;
}
