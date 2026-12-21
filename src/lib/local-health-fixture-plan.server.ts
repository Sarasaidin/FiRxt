import { z } from "zod";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, realpath, rename, link, unlink } from "node:fs/promises";
import { resolve, join } from "node:path";
import { HEALTH_FIXTURE_PLAN_TTL_MS, HEALTH_FIXTURE as F, FixtureDenied } from "./local-health-fixture";
import { digest } from "./local-health-fixture-runtime.server";

export const fixturePlanSchema = z.object({
  version: z.literal(F.key), intent: z.enum(["create", "cleanup"]),
  visitAt: z.string().datetime(), preparedAt: z.number().int(), expiresAt: z.number().int(),
  packageFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  schemaFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  originalDigest: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
}).strict();
export type FixturePlan = z.infer<typeof fixturePlanSchema>;
export function validPlan(value: unknown, now = Date.now()) {
  const plan = fixturePlanSchema.parse(value);
  if (plan.preparedAt > now || plan.expiresAt <= now || plan.expiresAt - plan.preparedAt !== HEALTH_FIXTURE_PLAN_TTL_MS ||
      (plan.intent === "create" && plan.originalDigest !== null) || (plan.intent === "cleanup" && !plan.originalDigest)) throw new FixtureDenied();
  return plan;
}
export function parseFixtureArgs(args: string[]) {
  const cleanup = args[0] === "cleanup-plan";
  if ((!cleanup && args[0] !== "prepare") || args[1] !== "--local-only" || args[2] !== "--fixture" || args[3] !== F.key ||
      (cleanup ? args.length !== 4 : args.length !== 6 || args[4] !== "--visit-at")) throw new FixtureDenied();
  if (cleanup) return { intent: "cleanup" as const };
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(args[5]) || !Number.isFinite(Date.parse(args[5]))) throw new FixtureDenied();
  z.string().datetime({ offset: true }).parse(args[5]);
  return { intent: "create" as const, visitAt: new Date(args[5]).toISOString() };
}
// No caller-selected paths. Check every managed ancestor and every opened file.
async function directory(create = false) {
  const root = await realpath(process.cwd());
  const dir = join(root, ".local-frpe04");
  if (create) await mkdir(dir, { recursive: false }).catch(e => { if (e.code !== "EEXIST") throw e; });
  const stat = await lstat(dir);
  if (stat.isSymbolicLink() || !stat.isDirectory() || await realpath(dir) !== resolve(dir)) throw new FixtureDenied();
  return dir;
}
type FileKind = "prepared" | "original" | "consumed" | "tombstone";
export async function readFixtureFile(kind: FileKind): Promise<unknown> {
  const path = join(await directory(), `${kind}.json`);
  const stat = await lstat(path);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 8192) throw new FixtureDenied();
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const opened = await file.stat(); if (opened.ino !== stat.ino || opened.dev !== stat.dev) throw new FixtureDenied();
    return JSON.parse(await file.readFile("utf8"));
  } finally { await file.close(); }
}
export async function writeFixtureFile(kind: FileKind, value: unknown) {
  const dir = await directory(true);
  const path = join(dir, `${kind}.json`);
  if (kind === "prepared") {
    try {
      const previous = fixturePlanSchema.parse(await readFixtureFile("prepared"));
      if (previous.expiresAt > Date.now()) throw new FixtureDenied();
      await rename(path, join(dir, `expired-${digest(previous)}-${randomUUID()}.json`));
    } catch (e) { if (!(e && typeof e === "object" && "code" in e && e.code === "ENOENT")) throw e; }
  }
  // Exclusive creation: never silently replace a prior plan, original or tombstone.
  const temp = join(dir, `pending-${randomUUID()}.json`);
  const file = await open(temp, "wx", 0o600);
  try { await file.writeFile(JSON.stringify(value, null, 2)); await file.sync(); } finally { await file.close(); }
  try { await link(temp, path); } finally { await unlink(temp); }
}
export async function consumeFixturePlan(expectedDigest: string, intent: string) {
  const plan = validPlan(await readFixtureFile("prepared"));
  if (digest(plan) !== expectedDigest || plan.intent !== intent) throw new FixtureDenied();
  const dir = await directory();
  // Exclusive claim serializes competing HTTP requests before any database mutation.
  const claim = await open(join(dir, `consumed-${expectedDigest}.json`), "wx", 0o600);
  await claim.close();
  await rename(join(dir, "prepared.json"), join(dir, `prepared-${expectedDigest}.json`));
  return plan;
}
