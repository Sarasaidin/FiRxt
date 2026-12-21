"use client";
import { HealthForm } from "./health-form";
import { RequisitionDrafts } from "./requisition-drafts";
import { CoordinatedReview } from "./coordinated-review";
export function AppointmentContent({ id, localFixture = false }: {id:string;localFixture?:boolean}) {
  if (localFixture) return <section aria-label="TEST ONLY health exercise"><HealthForm id={id} /></section>;
  return <CoordinatedReview key={id} appointmentId={id}><div className="space-y-8">
    <nav aria-label="Appointment pages" className="flex flex-wrap gap-4">
      <a className="underline" href="#patient-health">Page 1: Patient Health &amp; Lifestyle</a>
      <a className="underline" href="#gnosis-drafts">Page 2: Gnosis Requisition Draft</a>
    </nav>
    <section id="patient-health" aria-label="Page 1: Patient Health & Lifestyle"><HealthForm id={id} /></section>
    <RequisitionDrafts key={id} appointmentId={id} />
  </div></CoordinatedReview>;
}
