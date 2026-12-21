import { beforeEach,afterEach,expect,it,vi } from "vitest";
const m=vi.hoisted(()=>({process:vi.fn(),clinic:vi.fn(),client:vi.fn(),identity:vi.fn(),execute:vi.fn(),inspect:vi.fn(),read:vi.fn(),write:vi.fn(),consume:vi.fn(),disconnect:vi.fn(),transaction:vi.fn()}));
vi.mock("@/lib/catalogue-api",()=>({requireClinic:m.clinic}));
vi.mock("@/lib/local-health-fixture-store.server",()=>({localFixtureClient:m.client,checkFixtureDatabase:m.identity,executeFixture:m.execute,inspectFixtureGraph:m.inspect}));
vi.mock("@/lib/local-health-fixture-plan.server",async importOriginal=>({...await importOriginal<object>(),readFixtureFile:m.read,writeFixtureFile:m.write,consumeFixturePlan:m.consume}));
vi.mock("@/lib/local-health-fixture-runtime.server",async importOriginal=>({...await importOriginal<object>(),verifyLocalNextProcess:m.process}));
import { GET,POST } from "./route";
import { HEALTH_FIXTURE_PLAN_TTL_MS, HEALTH_FIXTURE as F } from "@/lib/local-health-fixture";
import { CatalogueError } from "@/lib/blood-test-catalogue";
const request=(body:unknown={digest:"a".repeat(64),intent:"create"},origin="http://localhost:3000")=>new Request("http://localhost:3000/api/local/health-fixture",{method:"POST",headers:{origin,"sec-fetch-site":"same-origin","content-type":"application/json"},body:JSON.stringify(body)});
beforeEach(()=>{
  vi.resetAllMocks();
  vi.spyOn(console,"error").mockImplementation(()=>{});
  vi.stubEnv("NODE_ENV","development");vi.stubEnv("FIRXT_LOCAL_FIXTURE",F.key);vi.stubEnv("FIRXT_LOCAL_LAUNCHER","v1");vi.stubEnv("NEXTAUTH_URL","http://localhost:3000");vi.stubEnv("DATABASE_URL","postgresql://localhost:5432/firxt_dev");
  m.client.mockResolvedValue({$transaction:m.transaction,$disconnect:m.disconnect});
  m.transaction.mockImplementation(async fn=>fn({$executeRaw:vi.fn()}));
  m.clinic.mockResolvedValue({id:F.clinic,name:F.clinicName,type:"CLINIC",status:"APPROVED",userId:"actor",authenticatedUserId:"actor"});
  m.identity.mockResolvedValue("schema");m.execute.mockResolvedValue("created");m.inspect.mockResolvedValue("exact");m.write.mockResolvedValue(undefined);
  const now=Date.now();const p={version:F.key,intent:"create",visitAt:"2026-12-20T02:00:00.000Z",preparedAt:now,expiresAt:now+HEALTH_FIXTURE_PLAN_TTL_MS,packageFingerprint:"a".repeat(64),schemaFingerprint:"b".repeat(64),originalDigest:null};
  m.read.mockResolvedValue(p);m.consume.mockResolvedValue(p);
});
afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
it("27 disabled control denies before authentication or client factory",async()=>{vi.stubEnv("FIRXT_LOCAL_FIXTURE","");expect((await GET()).status).toBe(403);expect(m.client).not.toHaveBeenCalled();expect(m.clinic).not.toHaveBeenCalled();});
it("1/3 wrong target denies before auth/database factory",async()=>{vi.stubEnv("DATABASE_URL","postgresql://remote:5432/firxt_dev");expect((await POST(request())).status).toBe(409);expect(m.client).not.toHaveBeenCalled();expect(m.clinic).not.toHaveBeenCalled();});
it("3 SQL identity failure prevents authentication",async()=>{m.identity.mockRejectedValue(new Error());expect((await GET()).status).toBe(403);expect(m.clinic).not.toHaveBeenCalled();expect(m.execute).not.toHaveBeenCalled();});
it.each([null,{id:"wrong"},{id:F.clinic,name:F.clinicName,type:"CLINIC",status:"PENDING",userId:"actor",authenticatedUserId:"actor"}])("5/6/7 wrong clinic blocks mutation",async clinic=>{m.clinic.mockResolvedValue(clinic);expect((await POST(request())).status).toBe(409);expect(m.consume).not.toHaveBeenCalled();expect(m.execute).not.toHaveBeenCalled();});
it("28 origin rejects before database or session",async()=>{expect((await POST(request(undefined,"https://external.invalid"))).status).toBe(409);expect(m.client).not.toHaveBeenCalled();});
it("28 forged IDs/flags rejected",async()=>{expect((await POST(request({digest:"a".repeat(64),intent:"create",enabled:true,userId:F.user}))).status).toBe(409);expect(m.client).not.toHaveBeenCalled();});
it("28 stale/mismatched consumed plan cannot execute",async()=>{m.consume.mockRejectedValue(new Error());expect((await POST(request())).status).toBe(409);expect(m.execute).not.toHaveBeenCalled();});
it("14 mutation failure never retries or invokes cleanup",async()=>{m.execute.mockRejectedValue(new Error());expect((await POST(request())).status).toBe(409);expect(m.execute).toHaveBeenCalledTimes(1);expect(m.inspect).not.toHaveBeenCalled();});
it("29 authorized create uses Serializable then read-only reconciliation",async()=>{expect((await POST(request())).status).toBe(200);expect(m.execute).toHaveBeenCalledTimes(1);expect(m.transaction.mock.calls[1][1]).toEqual({isolationLevel:"Serializable"});expect(m.inspect).toHaveBeenCalledTimes(1);});
it("24 cleanup original digest mismatch aborts",async()=>{m.consume.mockResolvedValue({...await m.read(),intent:"cleanup",originalDigest:"c".repeat(64)});expect((await POST(request({digest:"a".repeat(64),intent:"cleanup"}))).status).toBe(409);expect(m.execute).not.toHaveBeenCalled();});

it("14 failed post-commit reconciliation returns uncertainty without another mutation",async()=>{m.inspect.mockRejectedValue(new Error());expect((await POST(request())).status).toBe(409);expect(m.execute).toHaveBeenCalledTimes(1);expect(m.write.mock.calls.every(c=>c[0]!=="tombstone")).toBe(true);});

const privateFailure=()=>new Error("PRIVATE exception stack cookie credential patient connection string");
it.each([
  ["LOCAL_MODE_DISABLED",()=>vi.stubEnv("FIRXT_LOCAL_FIXTURE","")],
  ["PROCESS_VALIDATION_FAILED",()=>m.process.mockImplementation(()=>{throw privateFailure();})],
  ["LOCAL_DATABASE_CONNECTION_FAILED",()=>m.client.mockRejectedValue(privateFailure())],
  ["DATABASE_VALIDATION_FAILED",()=>m.identity.mockRejectedValue(privateFailure())],
  ["AUTHENTICATION_FAILED",()=>m.clinic.mockRejectedValue(new CatalogueError("PRIVATE",401))],
  ["CLINIC_CONTEXT_INVALID",()=>m.clinic.mockRejectedValue(new CatalogueError("PRIVATE",403))],
  ["CLINIC_CONTEXT_INVALID",()=>m.clinic.mockResolvedValue({id:"foreign",authenticatedUserId:"PRIVATE"})],
  ["PLAN_READ_FAILED",()=>m.read.mockRejectedValue(privateFailure())],
  ["PLAN_NOT_FOUND",()=>m.read.mockRejectedValue(Object.assign(privateFailure(),{code:"ENOENT"}))],
  ["PLAN_INVALID",()=>m.read.mockResolvedValue({patient:"PRIVATE"})],
  ["PLAN_EXPIRED",async()=>m.read.mockResolvedValue({...await m.read(),preparedAt:Date.now()-(HEALTH_FIXTURE_PLAN_TTL_MS + 1),expiresAt:Date.now()-1})],
  ["PLAN_DIGEST_INVALID",async()=>m.read.mockResolvedValue({...await m.read(),packageFingerprint:"PRIVATE"})],
  ["INTERNAL_VALIDATION_ERROR",()=>m.clinic.mockRejectedValue(privateFailure())],
] as const)("GET logs only safe fields for %s",async(expected,setup)=>{
  await setup();
  const response=await GET();
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({error:"Local fixture control unavailable. Prepare and review prerequisites."});
  expect(console.error).toHaveBeenCalledTimes(1);
  const args=vi.mocked(console.error).mock.calls[0];expect(args).toHaveLength(1);
  expect(args[0]).toEqual({code:expected,correlationId:expect.stringMatching(/^[0-9a-f-]{36}$/),timestamp:expect.stringMatching(/^\d{4}-\d\d-\d\dT/),status:403});
  expect(JSON.stringify(args)).not.toContain("PRIVATE");
  expect(m.execute).not.toHaveBeenCalled();expect(m.consume).not.toHaveBeenCalled();expect(m.write).not.toHaveBeenCalled();
});
it("GET keeps validation order, logs nothing on success and generates distinct IDs on failure",async()=>{
  expect((await GET()).status).toBe(200);expect(console.error).not.toHaveBeenCalled();
  const order=[m.process,m.client,m.identity,m.clinic,m.read].map(fn=>fn.mock.invocationCallOrder[0]);
  expect(order).toEqual([...order].sort((a,b)=>a-b));
  m.process.mockImplementation(()=>{throw privateFailure();});await GET();await GET();
  expect(vi.mocked(console.error).mock.calls[0][0].correlationId).not.toBe(vi.mocked(console.error).mock.calls[1][0].correlationId);
});
it("logging failure does not change the fixed denial",async()=>{
  vi.mocked(console.error).mockImplementation(()=>{throw privateFailure();});vi.stubEnv("FIRXT_LOCAL_FIXTURE","");
  expect((await GET()).status).toBe(403);
});
it.each(["cross-site","none",""])("POST Fetch Metadata %s remains denied before context",async site=>{
  const r=request();r.headers.set("sec-fetch-site",site);expect((await POST(r)).status).toBe(409);expect(m.client).not.toHaveBeenCalled();expect(console.error).not.toHaveBeenCalled();
});
it("POST malformed digest and unauthenticated session remain denied without GET diagnostics",async()=>{
  expect((await POST(request({digest:"invalid",intent:"create"}))).status).toBe(409);expect(m.client).not.toHaveBeenCalled();
  m.clinic.mockRejectedValue(new CatalogueError("PRIVATE",401));expect((await POST(request())).status).toBe(409);
  expect(m.consume).not.toHaveBeenCalled();expect(m.execute).not.toHaveBeenCalled();expect(console.error).not.toHaveBeenCalled();
});
it("repeated GETs preserve the same plan and digest, never consume or renew it",async()=>{
  vi.useFakeTimers();
  try {
    const p=await m.read();const original=JSON.stringify(p);
    const first=await (await GET()).json();vi.setSystemTime(p.expiresAt-1);
    const second=await (await GET()).json();
    expect(second).toEqual(first);expect(second.expiresAt).toBe(p.expiresAt);
    expect(JSON.stringify(p)).toBe(original);
    vi.setSystemTime(p.expiresAt);expect((await GET()).status).toBe(403);
    expect(vi.mocked(console.error).mock.calls.at(-1)?.[0].code).toBe("PLAN_EXPIRED");
    expect(m.consume).not.toHaveBeenCalled();expect(m.write).not.toHaveBeenCalled();expect(m.execute).not.toHaveBeenCalled();
  } finally {vi.useRealTimers();}
});
it("GET rejects a plan that expires during slow database validation without extending it",async()=>{
  vi.useFakeTimers();
  try {
    const p=await m.read();m.identity.mockImplementation(async()=>{vi.setSystemTime(p.expiresAt);return "schema";});
    expect((await GET()).status).toBe(403);expect(m.write).not.toHaveBeenCalled();expect(m.consume).not.toHaveBeenCalled();
  } finally {vi.useRealTimers();}
});
