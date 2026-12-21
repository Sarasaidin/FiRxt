import { HEALTH_FIXTURE as F, FixtureDenied } from "./local-health-fixture";
import { localFixtureEnabled, verifyClinic, verifyLocalNextProcess } from "./local-health-fixture-runtime.server";
import { withLocalFixtureClinic } from "./fixture-prisma-policy.server";
import { fixturePlanSchema, readFixtureFile } from "./local-health-fixture-plan.server";
import { FixtureTx, checkFixtureDatabase, fixtureReference, inspectFixtureGraph } from "./local-health-fixture-store.server";
export function clinicHealthScope<T>(work: () => Promise<T>) {
  return localFixtureEnabled() ? withLocalFixtureClinic(work) : work();
}
export async function validateFixtureHealth(tx: FixtureTx, actor: string) {
  if (!localFixtureEnabled()) throw new FixtureDenied();
  verifyLocalNextProcess();
  const plan = fixturePlanSchema.parse(await readFixtureFile("original"));
  if (plan.intent !== "create" || plan.originalDigest !== null) throw new FixtureDenied();
  verifyClinic(await tx.partner.findUnique({ where: { id: F.clinic } }), actor);
  if (await checkFixtureDatabase(tx) !== plan.schemaFingerprint || await fixtureReference(tx) !== plan.packageFingerprint ||
      await inspectFixtureGraph(tx, plan.visitAt) !== "exact") throw new FixtureDenied();
}
export function fixtureAppointmentDisplay<T extends { id: string; order: { localFixtureKey?: string | null; items: unknown[] } }>(row: T): T & { localFixture?: boolean } {
  if (row.id !== F.visit && row.order?.localFixtureKey == null) return row;
  if (row.id !== F.visit || row.order.localFixtureKey !== F.key || !localFixtureEnabled()) throw new FixtureDenied();
  return { ...row, localFixture: true, order: { ...row.order, items: [] } };
}
