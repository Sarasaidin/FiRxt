import { expect,it,vi } from "vitest";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { fixtureMiddleware } from "./fixture-prisma-policy.server";
import { HEALTH_FIXTURE as F } from "./local-health-fixture";
it("26 adapter create/link/session/token paths deny reserved identity before persistence",async()=>{
  const next=vi.fn();const policy=fixtureMiddleware();
  const create=(model:string)=>(args:Record<string,unknown>)=>policy({model,action:"create",args},next);
  const adapter=PrismaAdapter({user:{create:create("User")},account:{create:create("Account")},session:{create:create("Session")},verificationToken:{create:create("VerificationToken")}} as never);
  await expect(adapter.createUser!({email:F.email,name:F.name,emailVerified:null,id:F.user})).rejects.toThrow();
  await expect(adapter.linkAccount!({userId:F.user,provider:"synthetic",providerAccountId:"synthetic",type:"oauth"})).rejects.toThrow();
  await expect(adapter.createSession!({userId:F.user,sessionToken:"synthetic-not-a-session",expires:new Date()})).rejects.toThrow();
  await expect(adapter.createVerificationToken!({identifier:F.email,token:"synthetic",expires:new Date()})).rejects.toThrow();
  expect(next).not.toHaveBeenCalled();
});
it("26 reset and profile mutation delegates deny before persistence",async()=>{
  const next=vi.fn();for(const [model,args] of [
    ["PasswordResetToken",{data:{userId:F.user}}], ["EmailVerification",{data:{email:F.email}}],
    ["User",{where:{id:F.user},data:{name:"renamed"}}],
  ] as const) await expect(fixtureMiddleware()({model,action:"create",args},next)).rejects.toThrow();
  expect(next).not.toHaveBeenCalled();
});
