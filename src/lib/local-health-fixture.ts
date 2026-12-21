// Shared public constants only. No runtime configuration or database imports.
export const HEALTH_FIXTURE_PLAN_TTL_MS = 30 * 60 * 1000;
export const HEALTH_FIXTURE = Object.freeze({
  key: "FRPE04_HEALTH_V1", user: "local-frpe04-health-v1-patient",
  order: "local-frpe04-health-v1-order", item: "local-frpe04-health-v1-item",
  visit: "local-frpe04-health-v1-visit", number: "TEST-ONLY-FRPE04-HEALTH-V1",
  email: "frpe04.test.patient@example.invalid", name: "FR-PE04 TEST PATIENT",
  clinic: "cmx49kp80000omzcgescqvu46", clinicName: "Poliklinik Wangsa Maju",
  package: "cmx4a4qxg0005mzp0ghrchss8", packageName: "Comprehensive Health Screening Package",
  retired: "cmx5ppw7m0001mz2880xkvigk",
  note: "TEST ONLY — FRPE04_HEALTH_V1 — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT",
  label: "TEST ONLY — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT",
});
export class FixtureDenied extends Error {
  constructor() { super("Local health fixture operation unavailable"); this.name = "FixtureDenied"; }
}
export function requireOrdinaryIdentity(id: unknown, email?: unknown, marker?: unknown) {
  if (id === HEALTH_FIXTURE.user || id === HEALTH_FIXTURE.order || id === HEALTH_FIXTURE.item ||
      id === HEALTH_FIXTURE.visit || (typeof email === "string" && email.toLowerCase() === HEALTH_FIXTURE.email) ||
      marker != null) throw new FixtureDenied();
}
export const ordinaryUser = () => ({ localFixtureKey: null, id: { not: HEALTH_FIXTURE.user }, email: { not: HEALTH_FIXTURE.email } });
export const ordinaryOrder = () => ({ localFixtureKey: null, id: { not: HEALTH_FIXTURE.order }, user: ordinaryUser() });

/** Inspect nested mutation inputs as well as direct IDs. Never use for reading secrets. */
export function rejectFixtureInput(value: unknown): void {
  if (typeof value === "string") {
    if (([HEALTH_FIXTURE.user, HEALTH_FIXTURE.order, HEALTH_FIXTURE.item, HEALTH_FIXTURE.visit,
      HEALTH_FIXTURE.key, HEALTH_FIXTURE.email, HEALTH_FIXTURE.number] as string[]).includes(value.toLowerCase() === HEALTH_FIXTURE.email ? HEALTH_FIXTURE.email : value)) throw new FixtureDenied();
  } else if (Array.isArray(value)) value.forEach(rejectFixtureInput);
  else if (value && typeof value === "object" && !(value instanceof Date)) {
    for (const [key, child] of Object.entries(value)) {
      if (key === "localFixtureKey" && child !== null) throw new FixtureDenied();
      rejectFixtureInput(child);
    }
  }
}
