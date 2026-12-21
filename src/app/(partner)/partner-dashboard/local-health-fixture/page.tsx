import { notFound } from "next/navigation";
import { localFixtureEnabled } from "@/lib/local-health-fixture-runtime.server";
import { LocalHealthFixtureControl } from "@/components/clinic/local-health-fixture-control";
export const dynamic = "force-dynamic";
export default function LocalHealthFixturePage() {
  if (!localFixtureEnabled()) notFound();
  // Authenticated summary and final action both use the guarded existing clinic session.
  return <LocalHealthFixtureControl />;
}
