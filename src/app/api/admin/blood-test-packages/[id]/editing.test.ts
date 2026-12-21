import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({session:vi.fn(),transaction:vi.fn(),update:vi.fn(),find:vi.fn(),labs:vi.fn()}));
vi.mock('next-auth',()=>({getServerSession:m.session}));
vi.mock('@/lib/auth',()=>({authOptions:{}}));
vi.mock('@/lib/prisma',()=>({prisma:{$transaction:m.transaction}}));
import { DEFAULT_CATALOGUE_VERSION } from '@/lib/catalogue-readiness';
import { PATCH } from './route';
import { officialPackageSchema } from '@/lib/blood-test-catalogue';
beforeEach(()=>{
  vi.clearAllMocks();
  m.session.mockResolvedValue({user:{id:'admin',role:'ADMIN'}});
  m.update.mockResolvedValue({id:'new-default'});
  m.find.mockResolvedValue({id:'new-default',catalogueSlot:1,defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION});
  m.labs.mockResolvedValue([]);
  m.transaction.mockImplementation(fn=>fn({bloodTestPackage:{findFirst:m.find,update:m.update},labTest:{findMany:m.labs}}));
});
it.each([
  {}, {testLabels:[]}, {labTestIds:[]},
  {testLabels:['Glucose'],labTestIds:['test']},
  {testLabels:[],labTestIds:['test']},
  {testLabels:['Glucose'],labTestIds:[]},
  {testLabels:[],labTestIds:[]},
  {testLabels:null}, {labTestIds:null},
])('returns controlled 400 before persistence for invalid selections %j',async selection=>{
  const body={catalogueSlot:1,name:'Revised',description:'',price:8800,isActive:false,...selection};
  expect(officialPackageSchema.safeParse(body).success).toBe(false);
  const response=await PATCH(new Request('http://localhost',{method:'PATCH',body:JSON.stringify(body)}),{params:Promise.resolve({id:'new-default'})});
  expect(response.status).toBe(400);
  expect((await response.json()).error).toBe('Invalid details');
  expect(m.transaction).not.toHaveBeenCalled();
  expect(m.update).not.toHaveBeenCalled();
});
it.each([{testLabels:['Glucose']},{labTestIds:['test']}])('accepts exactly one nonempty selection %j',selection=>{
  expect(officialPackageSchema.safeParse({catalogueSlot:1,name:'Revised',description:'',price:8800,isActive:false,...selection}).success).toBe(true);
});
it.each(['CUSTOMER','PARTNER',null])('denies %s edits before persistence',async role=>{
  m.session.mockResolvedValue(role?{user:{id:'user',role}}:null);
  expect((await PATCH(new Request('http://localhost',{method:'PATCH',body:'{}'}),{params:Promise.resolve({id:'new-default'})})).status).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
});
it('routes authenticated Admin edits through server validation',async()=>{
  m.session.mockResolvedValue({user:{id:'admin',role:'ADMIN'}});
  const body={catalogueSlot:1,name:'Revised',description:'',price:8800,testLabels:['Glucose'],isActive:false};
  expect((await PATCH(new Request('http://localhost',{method:'PATCH',body:JSON.stringify(body)}),{params:Promise.resolve({id:'new-default'})})).status).toBe(200);
  expect(m.update).toHaveBeenCalledWith(expect.objectContaining({where:{id:'new-default'},data:expect.objectContaining({name:'Revised',price:8800,definitionTestLabels:['Glucose'],isActive:false})}));
});
it.each([
  {price:0}, {testLabels:['Glucose','Glucose']}, {testLabels:['Blood Group (ABO & Rh)']},
  {isActive:true}, {catalogueSlot:2}, {testLabels:['invented']},
])('actual service rejects invalid Admin edit %j',async change=>{
  const body={catalogueSlot:1,name:'Revised',description:'',price:8800,testLabels:['Glucose'],isActive:false,...change};
  const response=await PATCH(new Request('http://localhost',{method:'PATCH',body:JSON.stringify(body)}),{params:Promise.resolve({id:'new-default'})});
  expect([400,409]).toContain(response.status); expect(m.update).not.toHaveBeenCalled();
});
it('protects the legacy ID before entering any transaction',async()=>{
  const body={catalogueSlot:1,name:'Revised',description:'',price:8800,testLabels:['Glucose'],isActive:false};
  const response=await PATCH(new Request('http://localhost',{method:'PATCH',body:JSON.stringify(body)}),{params:Promise.resolve({id:'cmx5ppw7m0001mz2880xkvigk'})});
  expect(response.status).toBe(409); expect(m.transaction).not.toHaveBeenCalled();
});
