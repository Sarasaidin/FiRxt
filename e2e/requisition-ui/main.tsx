import { BookingPaymentButton } from "../../src/components/blood-tests/booking-payment-button";
import { createRoot } from "react-dom/client";
import { AppointmentContent } from "../../src/components/clinic/appointment-content";
import { HEALTH_FIXTURE as F } from "../../src/lib/local-health-fixture";
async function AppointmentPage({params}:{params:Promise<{id:string}>}) { const {id}=await params; return <AppointmentContent id={id} localFixture={id===F.visit} />; }
import { Appointments } from "../../src/components/clinic/appointments";
import "../../src/app/globals.css";
// Real page/components; only Next's Link is replaced by an anchor in this harness.
const root = createRoot(document.getElementById("root")!);
const path = window.location.pathname;
const warning = <aside role="note" className="mb-6 rounded border p-4">ISOLATED MOCK UI — Poliklinik Wangsa Maju. Synthetic patient and simulated booking only. PAID is a mock response for UI testing, not payment evidence. No database records or clinical submission.</aside>;
if (path === "/stripe-test-checkout") {
  root.render(<><p>ISOLATED MOCK CHECKOUT ? no provider or database connection</p><BookingPaymentButton packageId="synthetic-package" clinicId="synthetic-clinic" /></>);
} else if (path === "/partner-dashboard") {
  root.render(<>{warning}<Appointments /></>);
} else if (path === "/" || path === "/partner-dashboard/appointments/mock-frpe04-visit" || path === `/partner-dashboard/appointments/${F.visit}`) {
  AppointmentPage({ params: Promise.resolve({ id: path === "/" ? "synthetic-visit" : path.split("/").pop()! }) }).then(page => {
    root.render(<>{warning}{page}</>);
  });
} else root.render(<p>Unknown isolated test route.</p>);
