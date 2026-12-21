// Preparation only. Importing this file must never create a connection.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { HEALTH_FIXTURE_PLAN_TTL_MS, HEALTH_FIXTURE as F, FixtureDenied } from "../src/lib/local-health-fixture";
import { parseFixtureArgs, readFixtureFile, writeFixtureFile, fixturePlanSchema, validPlan } from "../src/lib/local-health-fixture-plan.server";
import { localFixtureClient, checkFixtureDatabase, fixtureReference, inspectFixtureGraph } from "../src/lib/local-health-fixture-store.server";
import { digest, verifyClinic } from "../src/lib/local-health-fixture-runtime.server";

export async function prepareFixture(args: string[]) {
  const parsed = parseFixtureArgs(args);
  if (process.env.FIRXT_LOCAL_LAUNCHER !== "v1") throw new FixtureDenied();
  const original = parsed.intent === "cleanup" ? fixturePlanSchema.parse(await readFixtureFile("original")) : null;
  const visitAt = original?.visitAt ?? (parsed.intent === "create" ? parsed.visitAt : "");
  const client = await localFixtureClient();
  try {
    const plan = await client.$transaction(async tx => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const schemaFingerprint = await checkFixtureDatabase(tx);
      const clinic = await tx.partner.findUnique({ where: { id: F.clinic } });
      // This verifies the row only. The HTTP operation independently verifies the browser session.
      verifyClinic(clinic, clinic?.userId ?? "");
      const packageFingerprint = await fixtureReference(tx);
      const state = await inspectFixtureGraph(tx, visitAt);
      if (original && (state !== "exact" || original.packageFingerprint !== packageFingerprint || original.schemaFingerprint !== schemaFingerprint)) throw new FixtureDenied();
      const now = Date.now();
      return { version: F.key, intent: parsed.intent, visitAt, preparedAt: now, expiresAt: now + HEALTH_FIXTURE_PLAN_TTL_MS,
        packageFingerprint, schemaFingerprint, originalDigest: original ? digest(original) : null } as const;
    }, { isolationLevel: "RepeatableRead" });
    await writeFixtureFile("prepared", plan);
    validPlan(plan); // Do not report success if publication itself exhausted the window.
    console.log(`Prepared TEST ONLY local plan. No database records written. Confirm through authenticated local control within ${HEALTH_FIXTURE_PLAN_TTL_MS / 60000} minutes.`);
    console.log(`Expires: ${new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kuala_Lumpur", dateStyle:"medium", timeStyle:"long" }).format(new Date(plan.expiresAt))} (${new Date(plan.expiresAt).toISOString()}). Open http://localhost:3000/partner-dashboard/local-health-fixture and select Load prepared plan. Loading does not extend expiry.`);
  } finally { await client.$disconnect(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  prepareFixture(process.argv.slice(2)).catch(() => {
    console.error("Fixture preparation refused. No automatic repair or retry. Review local prerequisites and manifest state.");
    process.exitCode = 1;
  });
}
