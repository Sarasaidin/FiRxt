import { afterEach,beforeEach,expect,it,vi } from "vitest";
const m=vi.hoisted(()=>({lstat:vi.fn(),mkdir:vi.fn(),open:vi.fn(),realpath:vi.fn(),rename:vi.fn(),link:vi.fn(),unlink:vi.fn(),files:new Map<string,string>(),claimed:new Set<string>()}));
vi.mock("node:fs/promises",()=>m);
import { readFixtureFile,writeFixtureFile,consumeFixturePlan,validPlan,parseFixtureArgs } from "./local-health-fixture-plan.server";
import { HEALTH_FIXTURE_PLAN_TTL_MS, HEALTH_FIXTURE as F } from "./local-health-fixture";
import { digest } from "./local-health-fixture-runtime.server";
import { resolve,join } from "node:path";
const dir=join(resolve(process.cwd()),".local-frpe04");
const plan=()=>{const now=Date.now();return {version:F.key,intent:"create",visitAt:"2026-12-20T02:00:00.000Z",preparedAt:now,expiresAt:now+HEALTH_FIXTURE_PLAN_TTL_MS,packageFingerprint:"a".repeat(64),schemaFingerprint:"b".repeat(64),originalDigest:null};};
afterEach(()=>vi.useRealTimers());
beforeEach(()=>{
  vi.clearAllMocks();m.files.clear();m.claimed.clear();
  m.mkdir.mockResolvedValue(undefined);m.realpath.mockImplementation(async(p:string)=>resolve(p));
  m.lstat.mockImplementation(async(p:string)=>{if(p!==dir&&!m.files.has(p))throw Object.assign(new Error(),{code:"ENOENT"});return {isDirectory:()=>p===dir,isFile:()=>p!==dir,isSymbolicLink:()=>false,size:100,ino:1,dev:1};});
  m.open.mockImplementation(async(p:string,flags:string|number)=>{
    if(flags==="wx"){if(m.claimed.has(p)||m.files.has(p))throw Object.assign(new Error(),{code:"EEXIST"});m.claimed.add(p);}
    return {stat:async()=>({ino:1,dev:1}),readFile:async()=>m.files.get(p),writeFile:async(v:string)=>m.files.set(p,v),sync:async()=>{},close:async()=>{}};
  });
  m.link.mockImplementation(async(a:string,b:string)=>{if(m.files.has(b))throw Object.assign(new Error(),{code:"EEXIST"});m.files.set(b,m.files.get(a)!);});
  m.rename.mockImplementation(async(a:string,b:string)=>{m.files.set(b,m.files.get(a)!);m.files.delete(a);});
  m.unlink.mockImplementation(async(p:string)=>m.files.delete(p));
});
it("28 rejects symlink directory before reading a plan",async()=>{
  m.lstat.mockResolvedValue({isSymbolicLink:()=>true,isDirectory:()=>true});
  await expect(readFixtureFile("prepared")).rejects.toThrow();expect(m.open).not.toHaveBeenCalled();
});
it("24 rejects symlink file and oversized manifests",async()=>{
  m.files.set(join(dir,"original.json"),"{}");
  m.lstat.mockImplementation(async(p:string)=>({isDirectory:()=>p===dir,isFile:()=>true,isSymbolicLink:()=>p!==dir,size:9000}));
  await expect(readFixtureFile("original")).rejects.toThrow();expect(m.open).not.toHaveBeenCalled();
});
it("28 rejects mismatched digest without consuming plan",async()=>{
  m.files.set(join(dir,"prepared.json"),JSON.stringify(plan()));
  await expect(consumeFixturePlan("c".repeat(64),"create")).rejects.toThrow();expect(m.rename).not.toHaveBeenCalled();
});
it("13 concurrent HTTP claims have one winner before any transaction",async()=>{
  const p=plan();m.files.set(join(dir,"prepared.json"),JSON.stringify(p));
  const result=await Promise.allSettled([consumeFixturePlan(digest(p),"create"),consumeFixturePlan(digest(p),"create")]);
  expect(result.filter(r=>r.status==="fulfilled")).toHaveLength(1);expect(result.filter(r=>r.status==="rejected")).toHaveLength(1);
});
it("14 original is atomic and exclusive, never replaced after a lost response",async()=>{
  const p=plan();await writeFixtureFile("original",p);await expect(writeFixtureFile("original",{...p,visitAt:"different"})).rejects.toThrow();
  expect(JSON.parse(m.files.get(join(dir,"original.json"))!)).toEqual(p);expect(m.link).toHaveBeenCalled();
});
it("28 expired plans require explicit re-preparation and are archived",async()=>{
  const p={...plan(),preparedAt:1,expiresAt:(HEALTH_FIXTURE_PLAN_TTL_MS + 1)};m.files.set(join(dir,"prepared.json"),JSON.stringify(p));
  await expect(consumeFixturePlan(digest(p),"create")).rejects.toThrow();
  await writeFixtureFile("prepared",plan());expect(m.rename).toHaveBeenCalledTimes(1);
});
it("accepts fresh/boundary plans and rejects exact expiry, future preparation and altered TTL",()=>{
  const p=plan();
  expect(validPlan(p,p.preparedAt)).toEqual(p);
  expect(validPlan(p,p.expiresAt-1)).toEqual(p);
  expect(()=>validPlan(p,p.expiresAt)).toThrow();
  expect(()=>validPlan(p,p.expiresAt+1)).toThrow();
  expect(()=>validPlan(p,p.preparedAt-1)).toThrow();
  expect(()=>validPlan({...p,expiresAt:p.expiresAt+1},p.preparedAt)).toThrow();
});
it("does not reinterpret or extend a previously issued five-minute plan",()=>{
  const p=plan();const old={...p,expiresAt:p.preparedAt+5*60*1000};
  expect(()=>validPlan(old,p.preparedAt)).toThrow();
  expect(old.expiresAt).toBe(p.preparedAt+5*60*1000);
});
it("ISO offset normalization concerns visit time, not plan lifetime",()=>{
  const args=["prepare","--local-only","--fixture",F.key,"--visit-at"];
  expect(parseFixtureArgs([...args,"2026-12-20T10:00:00.000+08:00"])).toEqual(parseFixtureArgs([...args,"2026-12-20T02:00:00.000Z"]));
  expect(()=>parseFixtureArgs([...args,"2026-12-20T10:00:00"])).toThrow();
  const p=plan();expect(p.expiresAt-p.preparedAt).toBe(HEALTH_FIXTURE_PLAN_TTL_MS);
  expect(Date.parse(new Date(p.expiresAt).toISOString())).toBe(p.expiresAt);
});
it("expired plan is rejected repeatedly without claim or renewal",async()=>{
  const p=plan();m.files.set(join(dir,"prepared.json"),JSON.stringify(p));vi.useFakeTimers();vi.setSystemTime(p.expiresAt);
  await expect(consumeFixturePlan(digest(p),"create")).rejects.toThrow();
  await expect(consumeFixturePlan(digest(p),"create")).rejects.toThrow();
  expect(m.claimed.size).toBe(0);expect(m.rename).not.toHaveBeenCalled();expect(JSON.parse(m.files.get(join(dir,"prepared.json"))!)).toEqual(p);
});
it("consumed plan cannot be reused and active plan cannot be overwritten",async()=>{
  const p=plan();await writeFixtureFile("prepared",p);
  await expect(writeFixtureFile("prepared",p)).rejects.toThrow();
  await consumeFixturePlan(digest(p),"create");
  await expect(consumeFixturePlan(digest(p),"create")).rejects.toThrow();
});
it("publishes complete serialized plan only through exclusive atomic link",async()=>{
  const p=plan();await writeFixtureFile("prepared",p);
  const [temp,destination]=m.link.mock.calls[0];expect(destination).toBe(join(dir,"prepared.json"));
  expect(temp).toContain("pending-");expect(JSON.parse(m.files.get(destination)!)).toEqual(p);
  expect(m.files.has(temp)).toBe(false);
});
