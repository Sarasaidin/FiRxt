import { expect,it,vi } from "vitest";
const m=vi.hoisted(()=>({retrieve:vi.fn(),session:vi.fn(),find:vi.fn()}));
vi.mock("next-auth",()=>({getServerSession:m.session}));
vi.mock("@/lib/auth",()=>({authOptions:{}}));
vi.mock("@/lib/stripe",()=>({stripe:{checkout:{sessions:{retrieve:m.retrieve}}}}));
vi.mock("@/lib/prisma",()=>({prisma:{order:{findUnique:m.find}}}));
import { GET } from "./route";
it("fixture verification denies before provider retrieval",async()=>{
  m.session.mockResolvedValue({user:{id:"local-frpe04-health-v1-patient"}});
  const r=await GET(new Request("http://localhost/api/checkout/verify?session_id=synthetic"));
  expect(r.status).toBeGreaterThanOrEqual(400);expect(m.retrieve).not.toHaveBeenCalled();expect(m.find).not.toHaveBeenCalled();
});
