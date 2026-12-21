import { lookup } from "node:dns/promises";
import { createHash } from "node:crypto";
import { FixtureDenied, HEALTH_FIXTURE as F } from "./local-health-fixture";

export function localTarget(value: string | undefined): URL {
  let url: URL;
  try { url = new URL(value ?? ""); } catch { throw new FixtureDenied(); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.port !== "5432" ||
    url.pathname !== "/firxt_dev" || url.hash || [...url.searchParams].some(([k,v]) => k !== "schema" || v !== "public") ||
    url.searchParams.getAll("schema").length > 1) throw new FixtureDenied();
  return url;
}
export async function pinnedLocalTarget(value: string | undefined, resolve = lookup): Promise<string> {
  const url = localTarget(value);
  const addresses = url.hostname === "localhost" ? await resolve("localhost", { all: true }) : [{ address: url.hostname.replace(/[\[\]]/g, ""), family: 0 }];
  if (!addresses.length || addresses.some(a => !["::1", "127.0.0.1"].includes(a.address))) throw new FixtureDenied();
  url.hostname = addresses[0].address === "::1" ? "[::1]" : "127.0.0.1";
  return url.toString(); // private: only pass directly to the connection factory
}
export function localFixtureEnabled() {
  if (process.env.NODE_ENV !== "development" || process.env.FIRXT_LOCAL_FIXTURE !== F.key ||
      process.env.FIRXT_LOCAL_LAUNCHER !== "v1" || process.env.NEXTAUTH_URL !== "http://localhost:3000") return false;
  try { localTarget(process.env.DATABASE_URL); return true; } catch { return false; }
}
export function requireLocalFixture() { if (!localFixtureEnabled()) throw new FixtureDenied(); }
export function verifyLocalNextProcess(argv = process.argv, cwd = process.cwd()) {
  const prefix = cwd.replace(/\\/g, "/").toLowerCase().replace(/\/$/, "") + "/node_modules/next/";
  if (!argv[1]?.replace(/\\/g, "/").toLowerCase().startsWith(prefix)) throw new FixtureDenied();
}
export function verifyDatabase(rows: unknown) {
  const row = Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
  if (!row || !["::1", "127.0.0.1"].includes(row.server_address) || row.server_port !== 5432 || row.database_name !== "firxt_dev") throw new FixtureDenied();
}
export function verifyClinic(clinic: {id:string;name:string;type:string;status:string;userId:string} | null, actor: string) {
  if (!clinic || clinic.id !== F.clinic || clinic.name !== F.clinicName || clinic.type !== "CLINIC" || clinic.status !== "APPROVED" || clinic.userId !== actor || !actor) throw new FixtureDenied();
}
export function digest(value: unknown): string {
  function sorted(v: unknown): unknown {
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) return v.map(sorted);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a],[b]) => a.localeCompare(b)).map(([k,x]) => [k,sorted(x)]));
    return v;
  }
  return createHash("sha256").update(JSON.stringify(sorted(value))).digest("hex");
}
export function requireSameOrigin(request: Request) {
  if (request.headers.get("origin") !== "http://localhost:3000" ||
      request.headers.get("sec-fetch-site") !== "same-origin" ||
      new URL(request.url).origin !== "http://localhost:3000" ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new FixtureDenied();
}
