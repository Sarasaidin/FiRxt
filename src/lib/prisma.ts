import { localFixtureEnabled } from "./local-health-fixture-runtime.server";
import { PrismaClient } from "@prisma/client";
import { fixtureMiddleware } from "./fixture-prisma-policy.server";
// New cache generation discards policies holding the former module-local scope.
const globalForPrisma = globalThis as unknown as { fixtureV2Prisma?: PrismaClient };
function guardedClient(physicalReads = false): PrismaClient {
  const policy = fixtureMiddleware(physicalReads);
  const local = localFixtureEnabled();
  const options = local ? {
    datasourceUrl: process.env.DATABASE_URL, log: [],
    __internal: { configOverride: (config: Record<string, unknown>) => ({ ...config, relativeEnvPaths: {} }) },
  } : { log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] };
  return new PrismaClient(options as ConstructorParameters<typeof PrismaClient>[0]).$extends({ query: { $allModels: {
    async $allOperations({ model, operation, args, query }) {
      return policy({ model, action: operation, args }, p => query(p.args as typeof args));
    },
  } } }) as unknown as PrismaClient;
}
export const prisma = globalForPrisma.fixtureV2Prisma ?? guardedClient();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.fixtureV2Prisma = prisma;
}
