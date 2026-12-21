import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it("retains the authorized async scope across module reloads with a cached Prisma policy", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("FIRXT_LOCAL_FIXTURE", "FRPE04_HEALTH_V1");
  vi.stubEnv("FIRXT_LOCAL_LAUNCHER", "v1");
  vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
  vi.stubEnv("DATABASE_URL", "postgresql://localhost:5432/firxt_dev");
  const beforeReload = await import("./fixture-prisma-policy.server");
  const cachedPolicy = beforeReload.fixtureMiddleware();
  vi.resetModules();
  const afterReload = await import("./fixture-prisma-policy.server");
  const query = () => cachedPolicy({ model: "ClinicVisit", action: "findMany", args: { where: { id: "local-frpe04-health-v1-visit" } } }, async p => p.args) as Promise<{ where: Record<string, unknown> }>;
  const scoped = await afterReload.withLocalFixtureClinic(async () => { await Promise.resolve(); return query(); });
  expect(scoped.where).toEqual({ id: "local-frpe04-health-v1-visit" });
  const ordinary = await query();
  expect(ordinary.where.AND).toBeDefined();
  expect(JSON.stringify(ordinary)).toContain("localFixtureKey");
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const scopedRequest = afterReload.withLocalFixtureClinic(async () => { await pending; return query(); });
  // A concurrent commercial request never inherits the clinic allowance.
  const commercial = await query();
  expect(commercial.where.AND).toBeDefined();
  release();
  expect((await scopedRequest).where).toEqual({ id: "local-frpe04-health-v1-visit" });
  await expect(afterReload.withLocalFixtureClinic(async () => { throw new Error("test failure"); })).rejects.toThrow("test failure");
  expect((await query()).where.AND).toBeDefined();
  vi.stubEnv("FIRXT_LOCAL_FIXTURE", "");
  expect(() => afterReload.withLocalFixtureClinic(query)).toThrow();
});
