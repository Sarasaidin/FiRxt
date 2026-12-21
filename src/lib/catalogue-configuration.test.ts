import { beforeEach, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
// Actual reviewed manifest and decision; only the transaction transport/data are mocked.
import { configureCatalogue } from './catalogue-configuration';
import { WORKBOOK_TESTS, RETIRED_TEST_PACKAGE_ID } from './approved-blood-test-catalogue';
import { DEFAULT_CATALOGUE_VERSION } from './catalogue-readiness';
// Synthetic relationship counts, not a claim about the local database baseline.
vi.mock('./catalogue-legacy-baseline', () => ({LEGACY_BASELINE:{reference:'synthetic-test-only',counts:{
  packageTests:4,clinicLinks:2,packageOrderItems:1,orders:1,orderItems:1,history:0,paymentAttempts:0,clinicVisits:0,healthRecords:0,
}}}));
import { LEGACY_BASELINE } from './catalogue-legacy-baseline';
let tx: any;
let old: any;
let inserted: any[];
beforeEach(() => {
  inserted=[];
  old = { id: RETIRED_TEST_PACKAGE_ID, name:'TEST ONLY – Basic Blood Screening', price:100,
    catalogueSlot:1, ownerPartnerId:null, approvalStatus:'APPROVED', visibility:'SHARED', isActive:true,
    packageTests:[1,2,3,4], clinicLinks:[1,2], orderItems:[{ id:'historical', packageNameSnapshot:'Original', includedTestsSnapshot:null }] };
  tx = {
    $queryRawUnsafe: vi.fn().mockResolvedValue([{db:'firxt_dev',host:'127.0.0.1',port:5432}]),
    $executeRawUnsafe: vi.fn(),
    bloodTestPackage: {
      findUniqueOrThrow: vi.fn().mockImplementation(async () => structuredClone(old)),
      findMany: vi.fn().mockImplementation(async (args) => args.include ? structuredClone(inserted) : [{id:old.id}]),
      update: vi.fn().mockImplementation(async ({data}) => Object.assign(old,data)),
      create: vi.fn().mockImplementation(async ({data}) => {
        const row={...data,id:'new-'+tx.bloodTestPackage.create.mock.calls.length,clinicLinks:[]};
        inserted.push(row); return row;
      }),
    },
    order: { findMany: vi.fn().mockResolvedValue([{id:'order',items:[{snapshot:'untouched'}]}]) },
    labTest: { findMany: vi.fn().mockResolvedValue(Object.entries(WORKBOOK_TESTS).filter(([r])=>r!=='5').map(([r,name])=>({id:r,code:'existing-'+r,name,isActive:true}))) },
  };
  old.orderItems[0].orderId='order'; old.orderItems[0].bloodTestPackageId=old.id;
  tx.order.findMany.mockResolvedValue([{id:'order',items:structuredClone(old.orderItems),history:[],paymentAttempts:[],clinicVisit:null}]);
});
const run = (apply: boolean, expectedHash?: string) => configureCatalogue(tx as Prisma.TransactionClient,{apply,expectedHash});
it('records the verified post-cleanup baseline while missing review data still blocks',async()=>{
  const actual=await vi.importActual<typeof import('./catalogue-legacy-baseline')>('./catalogue-legacy-baseline');
  expect(actual.LEGACY_BASELINE.reference).toContain('catalogue-approved-1796283712905/cleanup-result.txt');
  expect(actual.LEGACY_BASELINE.counts).toEqual({packageTests:4,clinicLinks:2,packageOrderItems:0,orders:0,orderItems:0,history:0,paymentAttempts:0,clinicVisits:0,healthRecords:0});
  const reference=LEGACY_BASELINE.reference;
  LEGACY_BASELINE.reference=null;
  try { await expect(run(false)).rejects.toThrow('counts are incomplete'); }
  finally { LEGACY_BASELINE.reference=reference; }
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
it('accepts the reviewed empty post-cleanup order graph without expecting the deleted fixture',async()=>{
  const saved={...LEGACY_BASELINE.counts};
  Object.assign(LEGACY_BASELINE.counts,{packageOrderItems:0,orders:0,orderItems:0});
  old.orderItems=[]; tx.order.findMany.mockResolvedValue([]);
  try {
    const {preflightHash}=await run(false);
    await expect(run(true,preflightHash)).resolves.toMatchObject({active:false,created:['new-1','new-2','new-3','new-4']});
  } finally {Object.assign(LEGACY_BASELINE.counts,saved);}
});
it.each(['items','history','paymentAttempts','clinicVisit'])('rejects missing relationship %s',async field=>{
  const orders=await tx.order.findMany(); delete orders[0][field];
  await expect(run(false)).rejects.toThrow('Missing historical');
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
it.each(['history','paymentAttempts','clinicVisits','healthRecords','orders','orderItems','packageTests','clinicLinks','packageOrderItems'] as const)('enforces reviewed %s count',async key=>{
  const original=LEGACY_BASELINE.counts[key]; LEGACY_BASELINE.counts[key]=(original ?? 0)+1;
  try { await expect(run(false)).rejects.toThrow('count'); }
  finally { LEGACY_BASELINE.counts[key]=original; }
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
it('rejects an order item pointing to another package despite matching counts',async()=>{
  const orders=await tx.order.findMany(); orders[0].items[0].bloodTestPackageId='other';
  await expect(run(false)).rejects.toThrow('relationship mismatch');
});
it('distinguishes a reviewed visit with no health record from a missing health relation',async()=>{
  const orders=await tx.order.findMany(); orders[0].clinicVisit={id:'visit',healthRecord:null};
  LEGACY_BASELINE.counts.clinicVisits=1;
  try {
    await expect(run(false)).resolves.toMatchObject({packagesToCreate:4});
    delete orders[0].clinicVisit.healthRecord;
    await expect(run(false)).rejects.toThrow('Missing historical');
  } finally { LEGACY_BASELINE.counts.clinicVisits=0; }
});
it('binds payment/history/health contents to the reviewed hash, not only counts',async()=>{
  const orders=await tx.order.findMany();
  orders[0].history=[{id:'history'}]; orders[0].paymentAttempts=[{id:'attempt',status:'PENDING'}];
  orders[0].clinicVisit={id:'visit',healthRecord:{id:'health'}};
  const keys=['history','paymentAttempts','clinicVisits','healthRecords'] as const;
  keys.forEach(k=>LEGACY_BASELINE.counts[k]=1);
  try {
    const {preflightHash}=await run(false);
    orders[0].paymentAttempts[0].status='FAILED';
    await expect(run(true,preflightHash)).rejects.toThrow('Preflight changed');
    expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
  } finally { keys.forEach(k=>LEGACY_BASELINE.counts[k]=0); }
});
it.each(['missing','extra','duplicate-slot','version','name','price','labels','active','id','clinic'])('rejects readback corruption: %s',async kind=>{
  const {preflightHash}=await run(false);
  const original=tx.bloodTestPackage.findMany.getMockImplementation();
  tx.bloodTestPackage.findMany.mockImplementation(async (args:any)=>{
    const rows=await original(args);
    if(!args.include) return rows;
    if(kind==='missing') rows.pop();
    if(kind==='extra') rows.push({...rows[0],id:'extra'});
    if(kind==='duplicate-slot') rows[1].catalogueSlot=1;
    if(kind==='version') rows[0].defaultCatalogueVersion='wrong';
    if(kind==='name') rows[0].name='wrong';
    if(kind==='price') rows[0].price=1;
    if(kind==='labels') rows[0].definitionTestLabels=[];
    if(kind==='active') rows[0].isActive=true;
    if(kind==='id') rows[0].id=old.id;
    if(kind==='clinic') rows[0].clinicLinks=[{id:'transferred'}];
    return rows;
  });
  await expect(run(true,preflightHash)).rejects.toThrow('Created catalogue verification');
});
it('dry-run performs no writes or locks', async () => {
  expect(await run(false)).toMatchObject({packagesToCreate:4,retiredId:old.id});
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
  expect(tx.bloodTestPackage.create).not.toHaveBeenCalled();
  expect(tx.$executeRawUnsafe).not.toHaveBeenCalled();
});
it('retires only slot/active flags and creates four new inactive independent packages', async () => {
  const original = structuredClone(old);
  const {preflightHash} = await run(false);
  const result = await run(true,preflightHash);
  expect(tx.bloodTestPackage.update).toHaveBeenCalledExactlyOnceWith({where:{id:original.id},data:{catalogueSlot:null,isActive:false}});
  expect(old).toEqual({...original,catalogueSlot:null,isActive:false});
  expect(result.created).toHaveLength(4);
  const data = tx.bloodTestPackage.create.mock.calls.map(([arg]: any[])=>arg.data);
  expect(data.map((p:any)=>p.price)).toEqual([8000,6000,4800,12800]);
  expect(data.every((p:any)=>!p.isActive && !('clinicLinks' in p) && !('id' in p))).toBe(true);
  expect(data[3].packageTests.create).toHaveLength(28);
});
it('rejects changed preflight before retirement', async () => {
  const {preflightHash} = await run(false);
  old.orderItems[0].packageNameSnapshot='Changed';
  await expect(run(true,preflightHash)).rejects.toThrow('Preflight');
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
it('rejects missing preflight', async () => {
  await expect(run(true)).rejects.toThrow('Preflight');
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
it('rejects occupied additional slots', async () => {
  tx.bloodTestPackage.findMany.mockResolvedValue([{id:old.id},{id:'other'}]);
  await expect(run(false)).rejects.toThrow('Unexpected catalogue');
});
it('rejects wrong instance before catalogue access', async () => {
  tx.$queryRawUnsafe.mockResolvedValue([{db:'production',host:'127.0.0.1',port:5432}]);
  await expect(run(true)).rejects.toThrow('identity');
  expect(tx.bloodTestPackage.findMany).not.toHaveBeenCalled();
});
it('prepares inactive defaults with unresolved labels without inventing labs or codes', async () => {
  tx.labTest.findMany.mockResolvedValue([]);
  expect(await run(false)).toMatchObject({packagesToCreate:4,readiness:expect.arrayContaining([expect.objectContaining({slot:1,ready:false})])});
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
it('rejects historical mutation so caller transaction must roll back', async () => {
  const {preflightHash}=await run(false);
  tx.bloodTestPackage.create.mockImplementation(async ({data}: {data: Record<string, unknown>}) => { old.price=999; const row={...data,id:'new-'+tx.bloodTestPackage.create.mock.calls.length,clinicLinks:[]}; inserted.push(row); return row; });
  await expect(run(true,preflightHash)).rejects.toThrow('Historical preservation');
});
it('keeps ambiguous labels unresolved without choosing a lab', async () => {
  const labs = await tx.labTest.findMany();
  tx.labTest.findMany.mockResolvedValue([...labs,{...labs[0],id:'duplicate'}]);
  expect(await run(false)).toMatchObject({readiness:expect.arrayContaining([expect.objectContaining({slot:1,ready:false,missing:expect.arrayContaining(['Full Blood Count'])})])});
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
  expect(tx.bloodTestPackage.create).not.toHaveBeenCalled();
});
it('propagates create failure; no success or automatic retry', async () => {
  const {preflightHash}=await run(false);
  tx.bloodTestPackage.create.mockRejectedValue(new Error('synthetic insert failure'));
  await expect(run(true,preflightHash)).rejects.toThrow('synthetic insert failure');
  expect(tx.bloodTestPackage.create).toHaveBeenCalledTimes(1);
});
it('provisions unresolved defaults without creating definitions or participation',async()=>{
  tx.labTest.findMany.mockResolvedValue([]);
  const {preflightHash}=await run(false);
  await run(true,preflightHash);
  const data=tx.bloodTestPackage.create.mock.calls.map(([a]:any[])=>a.data);
  expect(data.map((p:any)=>p.definitionTestLabels.length)).toEqual([10,24,5,28]);
  expect(data.every((p:any)=>!p.isActive && p.packageTests.create.length===0 && !p.clinicLinks)).toBe(true);
});
it('a complete provisioned catalogue is a no-op and preserves Admin edits on rerun',async()=>{
  old.catalogueSlot=null; old.isActive=false;
  tx.bloodTestPackage.findMany.mockResolvedValue([1,2,3,4].map(catalogueSlot=>({id:'new-'+catalogueSlot,catalogueSlot,ownerPartnerId:null,defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION,name:'Admin changed',price:1234})));
  expect(await run(true)).toMatchObject({alreadyProvisioned:true,packagesToCreate:0});
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled(); expect(tx.bloodTestPackage.create).not.toHaveBeenCalled();
});
it('partial provisioning refuses rather than overwriting',async()=>{
  tx.bloodTestPackage.findMany.mockResolvedValue([{id:'new',catalogueSlot:1,defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION}]);
  await expect(run(true)).rejects.toThrow('Unexpected catalogue');
  expect(tx.bloodTestPackage.update).not.toHaveBeenCalled();
});
