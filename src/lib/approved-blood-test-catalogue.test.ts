import { expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock('./prisma', () => ({ prisma: { $transaction: m.transaction } }));
import { ABO_DECISION, validateAboDecision, assertApprovedDefinition, APPROVED_PACKAGES, WORKBOOK_TESTS, requireAboDecision, approvedDefinition } from './approved-blood-test-catalogue';
import { officialPackageSchema, participationSchema, saveOfficialPackage } from './blood-test-catalogue';
import { checkoutSchema } from './payments/quote';
import { configureCatalogue, localCatalogueUrl } from './catalogue-configuration';
import type { Prisma } from '@prisma/client';
import { DEFAULT_CATALOGUE_VERSION } from './catalogue-readiness';
const base = { name: 'Test', description: 'Test', price: 100, isActive: false, labTestIds: ['lab'] };
it.each([1,2,3,4])('accepts structural slot %s', catalogueSlot => {
  expect(officialPackageSchema.safeParse({ ...base, catalogueSlot }).success).toBe(true);
});
it.each([0,5,-1,1.5])('rejects out-of-range slot %s', catalogueSlot => {
  expect(officialPackageSchema.safeParse({ ...base, catalogueSlot }).success).toBe(false);
});
it('pins exact workbook names and prices in sen', () => {
  expect(APPROVED_PACKAGES.map(p => [p.name,p.price])).toEqual([
    ['The "Heart and Stroke" Silent Killer',8000],['Essentials',6000],
    ['The "Sweet Control"',4800],['Bundle: Total Package',12800],
  ]);
});
it('pins all four exact row mappings with only ABO removed', () => {
  expect(APPROVED_PACKAGES.map(p => [...p.rows])).toEqual([
    [4,31,32,33,34,35,36,38,39,59],
    [4,8,9,10,11,12,13,14,15,18,19,20,21,22,23,24,28,31,32,33,34,35,36,59],
    [4,25,28,29,59],
    [4,8,9,10,11,12,13,14,15,18,19,20,21,22,23,24,25,28,29,31,32,33,34,35,36,38,39,59],
  ]);
  expect(WORKBOOK_TESTS[5]).toBe('Blood Group (ABO & Rh)');
  expect(new Set(APPROVED_PACKAGES[3].rows).size).toBe(28);
  for (const p of APPROVED_PACKAGES) {
    expect(approvedDefinition(p.slot).labels).not.toContain(WORKBOOK_TESTS[5]);
    if (p.slot !== 4) expect(APPROVED_PACKAGES[3].rows).not.toBe(p.rows);
  }
});
it('records the actual dated client exclusion decision', () => {
  expect(requireAboDecision()).toEqual({status:'EXCLUDED',include:false,date:'2026-12-03',
    reference:'Client confirmation, 2026-12-03, relayed in FiRxt Phase A.1 implementation request'});
  expect(Object.isFrozen(ABO_DECISION)).toBe(true);
});
it.each([null, undefined, {}, {...ABO_DECISION,include:true}, {...ABO_DECISION,status:'INCLUDED'},
  {...ABO_DECISION,date:''}, {...ABO_DECISION,reference:'  '}, {...ABO_DECISION,reference:123}])('rejects missing/invalid decision %#', decision => {
  expect(() => validateAboDecision(decision)).toThrow('decision');
});
it('resolved decision allows valid Admin save through actual definition checks', async () => {
  const p=approvedDefinition(1);
  const create=vi.fn().mockResolvedValue({id:'new'});
  m.transaction.mockImplementationOnce(fn=>fn({labTest:{
    findMany:vi.fn().mockResolvedValue(p.labels.map((name,i)=>({id:String(i),name,code:'fixture',isActive:true})))},bloodTestPackage:{update:create,findFirst:vi.fn().mockResolvedValue({catalogueSlot:1,defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION})}}));
  await expect(saveOfficialPackage({...base,catalogueSlot:1,name:p.name,price:p.price,labTestIds:p.labels.map((_,i)=>String(i))},'provisioned')).resolves.toEqual({id:'new'});
  expect(create).toHaveBeenCalledOnce();
});
it.each([1,2,3,4])('refuses ABO reinsertion or price changes for slot %s', slot=>{
  const p=approvedDefinition(slot);
  expect(()=>assertApprovedDefinition(slot,p.name,p.price,[...p.labels,WORKBOOK_TESTS[5]])).toThrow('workbook');
  expect(()=>assertApprovedDefinition(slot,p.name,1,p.labels)).toThrow('workbook');
  expect(()=>assertApprovedDefinition(slot,p.name,p.price,p.labels)).not.toThrow();
});
it('resolved configuration gate proceeds to identity validation, not a database connection', async () => {
  const tx = { $queryRawUnsafe: vi.fn().mockResolvedValue([{db:'wrong'}]) };
  await expect(configureCatalogue(tx as unknown as Prisma.TransactionClient, { apply: true })).rejects.toThrow('identity');
  expect(tx.$queryRawUnsafe).toHaveBeenCalledOnce();
});
it.each(['price','unitPrice','total','discountAmount'])('rejects customer %s tampering', field => {
  const item = { id:'p', partnerId:'c', type:'BLOOD_TEST_PACKAGE', quantity:1 };
  expect(checkoutSchema.safeParse({ items:[{ ...item, [field]:1 }] }).success).toBe(false);
  expect(checkoutSchema.safeParse({ items:[item], [field]:1 }).success).toBe(false);
});
it('rejects clinic price/content overrides', () => {
  for (const extra of [{priceOverride:1},{price:1},{labTestIds:['x']},{name:'forged'}])
    expect(participationSchema.safeParse({isAvailable:true,...extra}).success).toBe(false);
});
it.each(['postgresql://x:5432/firxt_dev','postgresql://localhost:5432/production','postgresql://localhost:5433/firxt_dev','postgresql://localhost:5432/firxt_dev?host=remote'])('rejects unsafe configuration target %s', url => {
  expect(() => localCatalogueUrl(url)).toThrow();
});
it('pins local target to literal loopback', () => {
  expect(new URL(localCatalogueUrl('postgresql://localhost:5432/firxt_dev')).hostname).toBe('127.0.0.1');
});
