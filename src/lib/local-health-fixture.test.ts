import { afterEach, describe, expect, it, vi } from "vitest";
import { HEALTH_FIXTURE_PLAN_TTL_MS, HEALTH_FIXTURE as F, FixtureDenied, rejectFixtureInput, requireOrdinaryIdentity } from "./local-health-fixture";
import { localTarget, pinnedLocalTarget, verifyDatabase, verifyClinic, localFixtureEnabled, requireSameOrigin, digest, verifyLocalNextProcess } from "./local-health-fixture-runtime.server";
import { parseFixtureArgs, validPlan, fixturePlanSchema } from "./local-health-fixture-plan.server";
import { filterFixtureReads, fixtureMiddleware } from "./fixture-prisma-policy.server";
import { exactFixtureRows, fixtureRows, executeFixture, checkFixtureDatabase, fixtureReference, inspectFixtureGraph, FixtureTx } from "./local-health-fixture-store.server";
import { canUpdateFulfillment } from "./payments/order-transitions";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const at = "2026-12-20T02:00:00.000Z";
const clinic = { id:F.clinic,name:F.clinicName,type:"CLINIC",status:"APPROVED",userId:"operator" };
const plan = () => ({ version:F.key,intent:"create" as const,visitAt:at,preparedAt:1000,expiresAt:(1000 + HEALTH_FIXTURE_PLAN_TTL_MS),packageFingerprint:"a".repeat(64),schemaFingerprint:"b".repeat(64),originalDigest:null });
afterEach(() => vi.unstubAllEnvs());
describe("Phase 8E threats: offline validation only", () => {
  it.each(["postgresql://example.com:5432/firxt_dev","postgresql://localhost:5433/firxt_dev","postgresql://localhost:5432/other","postgresql://localhost:5432/firxt_dev?host=remote","postgresql://localhost:5432/firxt_dev?schema=private"])("1/3/4 refuses target %s before connection", value => expect(() => localTarget(value)).toThrow(FixtureDenied));
  it("2 rejects mixed DNS and pins loopback", async () => {
    const lookup = vi.fn().mockResolvedValue([{address:"::1"},{address:"192.0.2.1"}]);
    await expect(pinnedLocalTarget("postgresql://localhost:5432/firxt_dev",lookup)).rejects.toThrow();
    lookup.mockResolvedValue([{address:"::1"}]);
    expect(new URL(await pinnedLocalTarget("postgresql://localhost:5432/firxt_dev",lookup)).hostname).toBe("[::1]");
  });
  it.each([{server_address:"::1",server_port:5432,database_name:"wrong"},{server_address:"192.0.2.1",server_port:5432,database_name:"firxt_dev"},{server_address:"::1",server_port:5433,database_name:"firxt_dev"}])("3/4 checks actual SQL identity", row => expect(() => verifyDatabase([row])).toThrow());
  it.each([null,{...clinic,id:"other"},{...clinic,status:"PENDING"},{...clinic,userId:"other"}])("5/6/7 rejects missing/wrong/revoked clinic", row => expect(() => verifyClinic(row,"operator")).toThrow());
  it("11 validates exact immutable graph", () => expect(() => exactFixtureRows(Object.values(fixtureRows(at)),at)).not.toThrow());
  it.each([0,1,2,3])("12/24/25 rejects graph identity drift at row %s", i => {
    const rows:Record<string,unknown>[]=Object.values(fixtureRows(at)); rows[i]={...rows[i],id:"other"};
    expect(() => exactFixtureRows(rows,at)).toThrow();
  });
  it.each([{userId:F.user,orderId:null},{orderId:F.order},{orderItemId:F.item},{user:{connect:{email:F.email}}},{localFixtureKey:"UNKNOWN"},{localFixtureKey:{set:null}}])("15/16/25/26/32 rejects nested commercial/auth mutation", args => expect(() => rejectFixtureInput(args)).toThrow());
  it("19 rejects forged paid fixture transition", () => expect(canUpdateFulfillment({id:F.order,status:"PAID",paymentStatus:"PAID",fulfillmentType:"IN_STORE_VISIT"},"BOOKING_CONFIRMED")).toBe(false));
  it("20 filters roots, nested lists/counts and recommendation predicates", () => {
    const root = filterFixtureReads("Order",{where:{paymentStatus:"PAID"}}); expect(JSON.stringify(root)).toContain('"localFixtureKey":null');
    const nested = filterFixtureReads("Partner",{select:{_count:{select:{orders:true}},orders:{select:{id:true}}}});
    expect(nested.select._count.select.orders.where).toBeDefined(); expect(nested.select.orders.where).toBeDefined();
    const predicate=filterFixtureReads("Product",{where:{orderItems:{none:{order:{userId:"customer"}}}}});
    expect(JSON.stringify(predicate)).toContain("localFixtureKey");
  });
  it("20 commercial policy applies to aggregates, unique reads and writes", async () => {
    for(const action of ["findUnique","findMany","count","aggregate","groupBy","updateMany","deleteMany"]){
      const next=vi.fn().mockResolvedValue(null);await fixtureMiddleware()({model:"Order",action,args:{where:{id:"normal"}}},next);
      expect(next.mock.calls[0][0].args.where.AND).toBeDefined();
    }
  });
  it("20 physical catalogue reads remain unfiltered but writes remain guarded", async () => {
    const next=vi.fn().mockResolvedValue(null);
    await fixtureMiddleware(true)({model:"Order",action:"count",args:{}},next);expect(next.mock.calls[0][0].args).toEqual({});
    await expect(fixtureMiddleware(true)({model:"Order",action:"create",args:{data:{userId:F.user}}},next)).rejects.toThrow();
    expect(next).toHaveBeenCalledTimes(1);
  });
  it("27 mode defaults off and rejects wrong datasource even with flag", () => {
    vi.stubEnv("FIRXT_LOCAL_FIXTURE","");expect(localFixtureEnabled()).toBe(false);
    vi.stubEnv("NODE_ENV","development");vi.stubEnv("FIRXT_LOCAL_FIXTURE",F.key);vi.stubEnv("FIRXT_LOCAL_LAUNCHER","v1");vi.stubEnv("NEXTAUTH_URL","http://localhost:3000");vi.stubEnv("DATABASE_URL","postgresql://remote:5432/firxt_dev");expect(localFixtureEnabled()).toBe(false);
  });
  it("28 rejects origin, expired plan, extra keys and CLI paths", () => {
    expect(() => requireSameOrigin(new Request("http://localhost:3000/api/local/health-fixture",{method:"POST",headers:{origin:"https://wrong.invalid"}}))).toThrow();
    expect(() => validPlan(plan(),(1000 + HEALTH_FIXTURE_PLAN_TTL_MS))).toThrow();
    expect(() => fixturePlanSchema.parse({...plan(),enabled:true})).toThrow();
    expect(() => parseFixtureArgs(["prepare","--local-only","--fixture",F.key,"--visit-at",at,"../../escape"])).toThrow();
    expect(() => parseFixtureArgs(["create","--local-only","--fixture",F.key])).toThrow();
    expect(parseFixtureArgs(["prepare","--local-only","--fixture",F.key,"--visit-at",at])).toEqual({intent:"create",visitAt:at});
  });
  it("30 ordinary identities and approved package reference are not blacklisted", () => {
    expect(() => requireOrdinaryIdentity("normal","ordinary@example.invalid",null)).not.toThrow();
    expect(() => rejectFixtureInput({bloodTestPackageId:F.package,userId:"normal"})).not.toThrow();
    expect(canUpdateFulfillment({status:"PAID",paymentStatus:"PAID",fulfillmentType:"IN_STORE_VISIT"},"BOOKING_CONFIRMED")).toBe(true);
  });
});

function mockGraph(existing=false) {
  const rows=fixtureRows(at);
  const state: Record<string,Record<string,unknown>[]>={user:existing?[rows.user]:[],order:existing?[rows.order]:[],orderItem:existing?[rows.item]:[],clinicVisit:existing?[rows.visit]:[]};
  const tx: Record<string,any>={};
  for(const model of ["user","order","orderItem","clinicVisit","account","session","address","review","partner","behaviorLog","paymentAttempt","laboratoryRequisition","orderStatusHistory","passwordResetToken","emailVerification","verificationToken","paymentRecovery","clinicVisitHealthRecord"]){
    tx[model]={findMany:vi.fn(async()=>state[model]??[]),count:vi.fn(async()=>0),findUnique:vi.fn(async()=>null),
      create:vi.fn(async({data})=>{state[model]=[{...data,...(model==="order"?{addressSnapshot:null}:model==="orderItem"?{includedTestsSnapshot:null}:{})}];return data;}),
      delete:vi.fn(async()=>{state[model]=[];}),deleteMany:vi.fn(async()=>({count:0}))};
  }
  tx.partner.findUnique.mockResolvedValue(clinic);
  tx.bloodTestPackage={findUnique:vi.fn().mockResolvedValue({id:F.package,name:F.packageName,ownerPartnerId:F.clinic,approvalStatus:"APPROVED",visibility:"PRIVATE",isActive:true,catalogueSlot:null,defaultCatalogueVersion:null,definitionTestLabels:[],packageTests:[1,2,3,4],clinicLinks:[{isAvailable:true}]})};
  tx.$executeRaw=vi.fn();
  tx.$queryRaw=vi.fn(async(sql:TemplateStringsArray)=>{
    const text=sql.join("");
    if(text.includes("inet_server_addr")) return [{server_address:"::1",server_port:5432,database_name:"firxt_dev"}];
    const source=readFileSync("prisma/migrations/20261216090000_local_health_fixture/migration.sql","utf8");
    if(text.includes("_prisma_migrations"))return [{checksum:createHash("sha256").update(source).digest("hex")}];
    if(text.includes("pg_proc"))return ["frpe04_contains_reserved","frpe04_guard_v1","frpe04_graph_v1"].map(name=>{const start=source.indexOf(`CREATE FUNCTION ${name}(`);const a=source.indexOf("AS $$",start)+5;return {name,body:source.slice(a,source.indexOf("$$;",a))};});
    if(text.includes("pg_trigger"))return Array.from({length:21},(_,i)=>({name:String(i),definition:"offline guard"}));
    if(text.includes("pg_constraint"))return Array.from({length:4},(_,i)=>({name:String(i),definition:"offline constraint"}));
    return [];
  });
  return { tx:tx as FixtureTx, mock:tx, state };
}
async function matchingPlan(tx:FixtureTx){const now=Date.now();return {...plan(),preparedAt:now,expiresAt:now+HEALTH_FIXTURE_PLAN_TTL_MS,schemaFingerprint:await checkFixtureDatabase(tx),packageFingerprint:await fixtureReference(tx)};}
describe("Fixture lifecycle orchestration with in-memory delegates (not SQL)",()=>{
  it("accepts only CRLF/LF function-body transport differences",async()=>{
    const {tx,mock}=mockGraph();const implementation=mock.$queryRaw.getMockImplementation()!;
    mock.$queryRaw.mockImplementation(async(...args:any[])=>{
      const rows=await implementation(...args);
      return args[0].join("").includes("pg_proc") ? rows.map((row:any)=>({...row,body:row.body.replace(/\r?\n/g,"\r\n")})) : rows;
    });
    await expect(checkFixtureDatabase(tx)).resolves.toMatch(/^[a-f0-9]{64}$/);
  });
  it("rejects changed SQL function text despite newline normalization",async()=>{
    const {tx,mock}=mockGraph();const implementation=mock.$queryRaw.getMockImplementation()!;
    mock.$queryRaw.mockImplementation(async(...args:any[])=>{
      const rows=await implementation(...args);
      return args[0].join("").includes("pg_proc") ? rows.map((row:any)=>({...row,body:row.body.replace(/\r?\n/g,"\r\n")+"\nSELECT true;"})) : rows;
    });
    await expect(checkFixtureDatabase(tx)).rejects.toThrow(FixtureDenied);
  });
  it("8 rejects retired alias",async()=>{const {tx,mock}=mockGraph();mock.bloodTestPackage.findUnique.mockResolvedValue({id:F.retired});await expect(fixtureReference(tx)).rejects.toThrow();});
  it("7 rechecks clinic revocation after preparation",async()=>{const {tx,mock}=mockGraph();const p=await matchingPlan(tx);mock.partner.findUnique.mockResolvedValue({...clinic,status:"REJECTED"});await expect(executeFixture(tx,p,"operator")).rejects.toThrow();expect(mock.user.create).not.toHaveBeenCalled();});
  it("3 rejects deployed schema fingerprint drift",async()=>{const {tx,mock}=mockGraph();const p=await matchingPlan(tx);await expect(executeFixture(tx,{...p,schemaFingerprint:"c".repeat(64)},"operator")).rejects.toThrow();expect(mock.user.create).not.toHaveBeenCalled();});
  it("9 rejects reference drift before creation",async()=>{const {tx,mock}=mockGraph();const p=await matchingPlan(tx);mock.bloodTestPackage.findUnique.mockResolvedValue(null);await expect(executeFixture(tx,p,"operator")).rejects.toThrow();expect(mock.user.create).not.toHaveBeenCalled();});
  it("10 rejects unrelated fixed email; 12 rejects partial graph",async()=>{const {tx,state,mock}=mockGraph();state.user=[{id:"ordinary",email:F.email}];await expect(executeFixture(tx,await matchingPlan(tx),"operator")).rejects.toThrow();expect(mock.user.create).not.toHaveBeenCalled();});
  it("11 exact no-op preserves existing health and timestamps",async()=>{const {tx,mock}=mockGraph(true);mock.clinicVisitHealthRecord.findUnique.mockResolvedValue({visitId:F.visit,data:{weight:70},updatedAt:new Date()});expect(await executeFixture(tx,await matchingPlan(tx),"operator")).toBe("existing");expect(mock.user.create).not.toHaveBeenCalled();expect(mock.clinicVisitHealthRecord.create).not.toHaveBeenCalled();});
  it("13 serialized offline calls create one four-row graph then no-op",async()=>{const {tx,mock}=mockGraph();const p=await matchingPlan(tx);expect(await executeFixture(tx,p,"operator")).toBe("created");expect(await executeFixture(tx,p,"operator")).toBe("existing");for(const name of ["user","order","orderItem","clinicVisit"])expect(mock[name].create).toHaveBeenCalledTimes(1);expect(mock.paymentAttempt.create).not.toHaveBeenCalled();expect(mock.clinicVisitHealthRecord.create).not.toHaveBeenCalled();});
  it("14 injected insert failure propagates without retry or delete",async()=>{const {tx,mock}=mockGraph();mock.order.create.mockRejectedValue(new Error("injected"));await expect(executeFixture(tx,await matchingPlan(tx),"operator")).rejects.toThrow("injected");expect(mock.user.create).toHaveBeenCalledTimes(1);expect(mock.user.delete).not.toHaveBeenCalled();});
  it.each(["account","session","review","address","behaviorLog","paymentAttempt","laboratoryRequisition","passwordResetToken","emailVerification","verificationToken","paymentRecovery","orderStatusHistory"])("23 cleanup aborts on unexpected %s",async model=>{const {tx,mock}=mockGraph(true);mock[model].count.mockResolvedValue(1);await expect(executeFixture(tx,{...await matchingPlan(tx),intent:"cleanup",originalDigest:"c".repeat(64)},"operator")).rejects.toThrow();expect(mock.user.delete).not.toHaveBeenCalled();});
  it("24 refuses altered graph and never repairs",async()=>{const {tx,state}=mockGraph(true);state.order[0].total=1;await expect(inspectFixtureGraph(tx,at)).rejects.toThrow();});
  it("29 initial graph has no health or purchase data",()=>{const rows=fixtureRows(at);expect(rows.item.includedTestsSnapshot).toBeNull();expect(rows.item.packageNameSnapshot).toBeNull();expect(rows.order.paymentStatus).toBe("PENDING");expect(Object.keys(rows)).toEqual(["user","order","item","visit"]);});
  it("31 cleanup locks visit before deleting exact children",async()=>{const {tx,mock}=mockGraph(true);expect(await executeFixture(tx,{...await matchingPlan(tx),intent:"cleanup",originalDigest:"c".repeat(64)},"operator")).toBe("removed");const locks=mock.$queryRaw.mock.calls.map((c:any)=>c[0].join(""));expect(locks.some((s:string)=>s.includes("clinic_visits")&&s.includes("FOR UPDATE"))).toBe(true);expect(mock.clinicVisitHealthRecord.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(mock.clinicVisit.delete.mock.invocationCallOrder[0]);expect(mock.clinicVisit.delete.mock.invocationCallOrder[0]).toBeLessThan(mock.user.delete.mock.invocationCallOrder[0]);});
  it("25/32 migration has static containment and deferred graph checks, not execution evidence",()=>{
    const sql=readFileSync("prisma/migrations/20261216090000_local_health_fixture/migration.sql","utf8");
    expect(sql).toContain("DEFERRABLE INITIALLY DEFERRED");expect(sql).toContain("Reserved fixture identity collision");
    for(const table of ["accounts","sessions","payment_attempts","laboratory_requisitions","password_reset_tokens","email_verifications","clinic_visit_health_records"])expect(sql).toContain(`ON ${table} FOR EACH ROW`);
    expect(sql).not.toMatch(/DISABLE TRIGGER|DROP TABLE|TRUNCATE/);
  });
});

it("27 runtime check requires Next under this workspace",()=>{
  expect(()=>verifyLocalNextProcess(["node","C:/other/node_modules/next/dist/server.js"],"C:/workspace")).toThrow();
  expect(()=>verifyLocalNextProcess(["node","C:/workspace/node_modules/next/dist/server.js"],"C:/workspace")).not.toThrow();
});
it("30 query policy does not mutate reusable caller arguments",async()=>{
  const args={where:{id:"ordinary"}};const next=vi.fn();
  await fixtureMiddleware()({model:"Order",action:"findUnique",args},next);
  expect(args).toEqual({where:{id:"ordinary"}});
});
