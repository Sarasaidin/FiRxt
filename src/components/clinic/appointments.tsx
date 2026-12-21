"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { HEALTH_FIXTURE as F } from "@/lib/local-health-fixture";
export type Appointment = {
  localFixture?: boolean;
  id: string; visitNumber: string; status: string;
  order: { visitAt: string | null; paymentStatus: string; user: { name: string | null; nric: string | null }; items: { packageNameSnapshot: string | null; bloodTestPackage: { name: string } | null }[] };
};
export function packageName(a: Appointment) { return a.localFixture ? F.label : a.order.items.map(i => i.packageNameSnapshot ?? i.bloodTestPackage?.name ?? "Unavailable package").join(", "); }
export function appointmentDate(a: Appointment) { return a.order.visitAt ? new Date(a.order.visitAt).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur", dateStyle: "medium", timeStyle: "short" }) : "Not scheduled"; }
export function Appointments() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ appointments: Appointment[]; hasMore: boolean } | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setResult(null); setError("");
    fetch(`/api/clinic/appointments?page=${page}`, { cache: "no-store", signal: controller.signal }).then(async r => {
      const data = await r.json(); if (!r.ok) throw new Error(data.error); if (!controller.signal.aborted) setResult(data);
    }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Unable to load appointments"); });
    return () => controller.abort();
  }, [page, retry]);
  return <section className="my-6 rounded-xl border bg-white p-4 sm:p-6" aria-labelledby="appointments-heading">
    <h2 id="appointments-heading" className="text-lg font-bold text-brand-navy">Blood Test Appointments</h2>
    <p className="mb-4 text-sm text-gray-500">Appointment date, earliest first; unscheduled visits last. Times shown in Malaysia time.</p>
    {error ? <div role="alert">{error} <button onClick={() => setRetry(v => v + 1)} className="underline">Retry</button></div> : !result ? <p role="status">Loading appointments…</p> : <>
      {!result.appointments.length ? <p>No blood test appointments found.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr>{["Patient Name", "IC Number", "Blood Test Package", "Appointment Date"].map(s => <th key={s} className="p-3">{s}</th>)}</tr></thead>
        <tbody>{result.appointments.map(a => <tr key={a.id} className="border-t"><td className="p-3"><Link className="text-brand-green underline" href={`/partner-dashboard/appointments/${a.id}`}>{a.order.user.name || "Unnamed patient"}</Link>{a.localFixture && <p role="note">{F.label}</p>}</td><td className="p-3">{a.order.user.nric ?? "Not provided"}</td><td className="p-3">{packageName(a)}</td><td className="p-3">{appointmentDate(a)}</td></tr>)}</tbody>
      </table></div>}
      <div className="mt-4 flex items-center gap-4"><button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="disabled:opacity-40">Previous</button><span>Page {page}</span><button disabled={!result.hasMore} onClick={() => setPage(p => p + 1)} className="disabled:opacity-40">Next</button></div>
    </>}
  </section>;
}
