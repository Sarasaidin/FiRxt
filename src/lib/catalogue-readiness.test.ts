import { expect, it } from 'vitest';
import { defaultCatalogueCards, defaultPackageDraft, packageReady, resolvePackageTests } from './catalogue-readiness';
const lab={id:'fixture',name:'Glucose',code:'FIXTURE',isActive:true};
it('provides all four complete inactive defaults with no database calls',()=>{
  const cards=defaultCatalogueCards([]);
  expect(cards.map(c=>c.definition.price)).toEqual([8000,6000,4800,12800]);
  expect(cards.map(c=>c.definition.definitionTestLabels.length)).toEqual([10,24,5,28]);
  expect(cards.every(c=>!c.definition.isActive && !c.definition.definitionTestLabels.some(s=>s.includes('ABO')))).toBe(true);
  expect(defaultPackageDraft(4).definitionTestLabels).not.toBe(defaultPackageDraft(1).definitionTestLabels);
});
it.for([[],[{...lab,isActive:false}],[{...lab,code:' '}],[lab,{...lab,id:'duplicate'}]])('fails closed for unresolved labs %#',labs=>{
  expect(resolvePackageTests(['Glucose'],labs).ready).toBe(false);
});
it('requires complete exact linked content at booking time',()=>{
  expect(packageReady({definitionTestLabels:['Glucose'],packageTests:[{labTest:lab}]})).toBe(true);
  expect(packageReady({definitionTestLabels:['Glucose','HbA1c'],packageTests:[{labTest:lab}]})).toBe(false);
  expect(packageReady({packageTests:[{labTest:lab}]})).toBe(false);
  expect(packageReady({definitionTestLabels:['Glucose'],packageTests:[{labTest:{...lab,isActive:false}}]})).toBe(false);
});
