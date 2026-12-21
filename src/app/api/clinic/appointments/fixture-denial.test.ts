import { expect,it,vi } from "vitest";
const m=vi.hoisted(()=>({transaction:vi.fn(),visit:vi.fn(),template:vi.fn()}));
vi.mock("@/lib/catalogue-api",()=>({requireClinic:async()=>({id:"clinic",authenticatedUserId:"actor"})}));
vi.mock("@/lib/prisma",()=>({prisma:{$transaction:m.transaction,clinicVisit:{findFirst:m.visit}}}));
vi.mock("@/lib/laboratory-requisition-template",()=>({verifiedGnosisTemplate:m.template}));
import { GET,POST,PATCH } from "./[id]/items/[orderItemId]/requisition/route";
import { GET as review } from "./[id]/items/[orderItemId]/review/route";
import { GET as list } from "./[id]/requisitions/route";
import { HEALTH_FIXTURE as F } from "@/lib/local-health-fixture";
it("16 fixture direct lab APIs deny before purchase/template/transaction work",async()=>{
  const context={params:Promise.resolve({id:F.visit,orderItemId:F.item})};
  for(const handler of [GET,POST,PATCH,review,list]){
    const result=await handler(new Request("http://localhost/api/clinic/appointments/test",{method:"POST",body:"{}"}),context);
    expect(result.status).toBe(403);
  }
  expect(m.transaction).not.toHaveBeenCalled();expect(m.template).not.toHaveBeenCalled();expect(m.visit).not.toHaveBeenCalled();
});
