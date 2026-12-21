import { z } from "zod";
import { randomUUID } from "node:crypto";
import { CatalogueError } from "@/lib/blood-test-catalogue";
import { requireClinic } from "@/lib/catalogue-api";
import { privateJson } from "@/lib/clinic-appointments";
import { HEALTH_FIXTURE as F, FixtureDenied } from "@/lib/local-health-fixture";
import { requireLocalFixture, requireSameOrigin, verifyClinic, digest, verifyLocalNextProcess } from "@/lib/local-health-fixture-runtime.server";
import { readFixtureFile, writeFixtureFile, validPlan, consumeFixturePlan, fixturePlanSchema } from "@/lib/local-health-fixture-plan.server";
import { localFixtureClient, checkFixtureDatabase, executeFixture, inspectFixtureGraph } from "@/lib/local-health-fixture-store.server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type GetFailureCode = "LOCAL_MODE_DISABLED" | "PROCESS_VALIDATION_FAILED" |
  "LOCAL_DATABASE_CONNECTION_FAILED" | "DATABASE_VALIDATION_FAILED" |
  "AUTHENTICATION_FAILED" | "CLINIC_CONTEXT_INVALID" | "PLAN_READ_FAILED" |
  "PLAN_NOT_FOUND" | "PLAN_INVALID" | "PLAN_EXPIRED" | "PLAN_DIGEST_INVALID" |
  "INTERNAL_VALIDATION_ERROR";
async function context(stage: (code: GetFailureCode) => void = () => {}) {
  stage("LOCAL_MODE_DISABLED");
  requireLocalFixture();
  stage("PROCESS_VALIDATION_FAILED");
  verifyLocalNextProcess(); // Before authentication can query the application datasource.
  stage("LOCAL_DATABASE_CONNECTION_FAILED");
  const client = await localFixtureClient();
  try {
    stage("DATABASE_VALIDATION_FAILED");
    await client.$transaction(async tx => { await tx.$executeRaw`SET TRANSACTION READ ONLY`; await checkFixtureDatabase(tx); });
    stage("AUTHENTICATION_FAILED");
    const clinic = await requireClinic();
    stage("CLINIC_CONTEXT_INVALID");
    verifyClinic(clinic, clinic.authenticatedUserId);
    return { client, clinic };
  } catch (e) { await client.$disconnect(); throw e; }
}
export async function GET() {
  let ctx: Awaited<ReturnType<typeof context>> | undefined;
  const correlationId = randomUUID(); // Server-generated; never trust a request header as a log field.
  const diagnostic: { code: GetFailureCode } = { code: "INTERNAL_VALIDATION_ERROR" };
  let rawPlan: unknown;
  try {
    ctx = await context(next => { diagnostic.code = next; });
    diagnostic.code = "PLAN_READ_FAILED";
    rawPlan = await readFixtureFile("prepared");
    diagnostic.code = "PLAN_INVALID";
    const plan = validPlan(rawPlan);
    diagnostic.code = "INTERNAL_VALIDATION_ERROR";
    return privateJson({ clinic: { id: ctx.clinic.id, name: ctx.clinic.name, status: ctx.clinic.status, type: ctx.clinic.type },
      label: F.label, patient: F.name, visitAt: plan.visitAt, intent: plan.intent, digest: digest(plan), expiresAt: plan.expiresAt });
  } catch (error) {
    // Classify only after the original guard rejected. Never serialize the error or plan.
    if (diagnostic.code === "PLAN_READ_FAILED" && error instanceof Error && "code" in error && error.code === "ENOENT") diagnostic.code = "PLAN_NOT_FOUND";
    if (diagnostic.code === "AUTHENTICATION_FAILED") {
      diagnostic.code = error instanceof CatalogueError
        ? error.status === 401 ? "AUTHENTICATION_FAILED" : "CLINIC_CONTEXT_INVALID"
        : "INTERNAL_VALIDATION_ERROR";
    }
    if (diagnostic.code === "PLAN_INVALID") {
      const parsed = fixturePlanSchema.safeParse(rawPlan);
      if (parsed.success && parsed.data.expiresAt <= Date.now()) diagnostic.code = "PLAN_EXPIRED";
      else if (!parsed.success && parsed.error.issues.length > 0 && parsed.error.issues.every(issue =>
        ["packageFingerprint", "schemaFingerprint", "originalDigest"].includes(String(issue.path[0])))) diagnostic.code = "PLAN_DIGEST_INVALID";
    }
    try { console.error({ code: diagnostic.code, correlationId, timestamp: new Date().toISOString(), status: 403 }); }
    catch { /* Diagnostic sink failure must not change denial behavior. */ }
    return privateJson({ error: "Local fixture control unavailable. Prepare and review prerequisites." }, 403);
  }
  finally { await ctx?.client.$disconnect(); }
}
const requestSchema = z.object({ digest: z.string().regex(/^[a-f0-9]{64}$/), intent: z.enum(["create", "cleanup"]) }).strict();
export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof context>> | undefined;
  try {
    requireLocalFixture(); requireSameOrigin(request);
    const body = requestSchema.parse(await request.json());
    ctx = await context();
    const plan = await consumeFixturePlan(body.digest, body.intent);
    if (plan.intent === "cleanup") {
      const original = fixturePlanSchema.parse(await readFixtureFile("original"));
      if (original.intent !== "create" || original.originalDigest !== null || original.schemaFingerprint !== plan.schemaFingerprint || digest(original) !== plan.originalDigest || original.visitAt !== plan.visitAt || original.packageFingerprint !== plan.packageFingerprint) throw new FixtureDenied();
    } else {
      // Preserve recovery authority BEFORE commit. Never overwrite an existing original.
      try { await writeFixtureFile("original", plan); }
      catch {
        const original = fixturePlanSchema.parse(await readFixtureFile("original"));
        if (original.visitAt !== plan.visitAt || original.packageFingerprint !== plan.packageFingerprint || original.schemaFingerprint !== plan.schemaFingerprint) throw new FixtureDenied();
      }
    }
    const result = await ctx.client.$transaction(tx => executeFixture(tx, plan, ctx!.clinic.authenticatedUserId), { isolationLevel: "Serializable" });
    const observed = await ctx.client.$transaction(async tx => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`; await checkFixtureDatabase(tx);
      return inspectFixtureGraph(tx, plan.visitAt);
    });
    if (observed !== (plan.intent === "cleanup" ? "absent" : "exact")) throw new FixtureDenied();
    if (plan.intent === "cleanup") await writeFixtureFile("tombstone", { digest: body.digest, completedAt: Date.now() });
    return privateJson({ result, appointmentId: plan.intent === "create" ? F.visit : null });
  } catch { return privateJson({ error: "Operation not confirmed. Reconcile the exact graph read-only before preparing another operation. No automatic retry or cleanup." }, 409); }
  finally { await ctx?.client.$disconnect(); }
}
