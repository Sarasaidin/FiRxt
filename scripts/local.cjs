// Explicit local connection overrides automatic Next/Prisma .env discovery.
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { parseEnv } = require("node:util");
const { spawnSync } = require("node:child_process");
const root = resolve(__dirname, "..");
const env = parseEnv(
  readFileSync(resolve(root, ".env.development.local"), "utf8").replace(
    /^\uFEFF/,
    "",
  ),
);
let url;
try {
  url = new URL(env.DATABASE_URL);
} catch {
  throw new Error("Missing or invalid local DATABASE_URL");
}
if (
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  url.hostname !== "localhost" ||
  url.port !== "5432" ||
  url.pathname !== "/firxt_dev" ||
  [...url.searchParams].some(([k,v]) => k !== "schema" || v !== "public") || url.searchParams.getAll("schema").length > 1
)
  throw new Error(
    "Refusing nonlocal database: expected localhost:5432/firxt_dev",
  );
const commands = {
  prisma: "prisma/build/index.js",
  next: "next/dist/bin/next",
  vitest: "vitest/vitest.mjs",
  tsx: "tsx/dist/cli.mjs",
  tsc: "typescript/bin/tsc",
  playwright: "@playwright/test/cli.js",
};
const [command, ...args] = process.argv.slice(2);
if (!commands[command]) throw new Error("Use prisma, next, vitest, tsx, tsc or playwright");
if (command === "prisma" && args.some(arg => /^--(?:url|from-url|to-url|schema|config)(?:=|$)/.test(arg)))
  throw new Error("Connection/schema overrides are not allowed by the local runner");
if (command === "next" && ["dev", "start"].includes(args[0])) {
  args.push("--hostname", "localhost");
}
const portIndex = args.indexOf("-p");
const localAppUrl = `http://localhost:${portIndex >= 0 ? args[portIndex + 1] : "3000"}`;
async function launch() {
const stripeTest = args.includes("--stripe-test");
if (stripeTest) {
  args.splice(args.indexOf("--stripe-test"), 1);
  if (command !== "next" || args[0] !== "dev" || localAppUrl !== "http://localhost:3000")
    throw new Error("Stripe test mode requires local Next dev on port 3000");
  if (!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.STRIPE_SECRET_KEY || "") ||
      !/^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET || ""))
    throw new Error("Configure a Stripe test key and the local listener signing secret in .env.development.local first");
}
const fixture = args.includes("--local-health-fixture");
if (fixture) {
  args.splice(args.indexOf("--local-health-fixture"), 1);
  if (command !== "next" || ![JSON.stringify(["dev","--hostname","localhost"]), JSON.stringify(["dev","-p","3000","--hostname","localhost"])].includes(JSON.stringify(args)) || localAppUrl !== "http://localhost:3000") throw new Error("Fixture mode requires local Next dev on port 3000");
}
const resolved = await require("node:dns/promises").lookup("localhost", { all: true });
if (!resolved.length || resolved.some(x => !["::1", "127.0.0.1"].includes(x.address))) throw new Error("Non-loopback localhost resolution");
url.hostname = resolved[0].address === "::1" ? "[::1]" : "127.0.0.1";
const result = spawnSync(
  process.execPath,
  [resolve(root, "node_modules", commands[command]), ...args],
  {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      ...env,
      // Stripe test traffic uses the OS trust store as well as Node's bundled CAs.
      // Certificate verification remains enabled; propagate to Next workers too.
      ...(stripeTest ? { NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --use-system-ca`.trim() } : {}),
      DATABASE_URL: url.toString(),
      FIRXT_LOCAL_LAUNCHER: "v1",
      FIRXT_STRIPE_TEST: stripeTest ? "v1" : "",
      FIRXT_LOCAL_FIXTURE: fixture ? "FRPE04_HEALTH_V1" : "",
      NEXTAUTH_URL: localAppUrl,
      NEXT_PUBLIC_APP_URL: localAppUrl,
      NEXTAUTH_SECRET:
        env.NEXTAUTH_SECRET ||
        "firxt-local-development-only-not-for-production",
      STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY || "",
      STRIPE_WEBHOOK_SECRET: env.STRIPE_WEBHOOK_SECRET || "",
      GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID || "",
      GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET || "",
    },
  },
);
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);

}
launch().catch(() => { console.error("Local launcher refused configuration"); process.exitCode = 1; });
