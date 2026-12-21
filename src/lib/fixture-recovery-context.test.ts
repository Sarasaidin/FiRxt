import { expect,it,vi } from "vitest";
const raw=vi.hoisted(()=>vi.fn().mockResolvedValue([]));
vi.mock("@/lib/prisma",()=>({prisma:{$queryRaw:raw}}));
import { claimPaymentRecovery,releasePaymentRecoveryClaim } from "./payment-recovery-claim";
import { ownsActivePaymentRecoveryClaim,updateRecoveryWhileClaimed } from "./payment-recovery-claim-ownership";
import { withOrdinaryRecovery,bindRecoveryContext } from "./fixture-recovery-context.server";
it("18 direct recovery helpers deny unbound calls before SQL",async()=>{
  raw.mockClear();const claim={recoveryId:"r",claimToken:"synthetic"};
  await expect(claimPaymentRecovery("r")).rejects.toThrow();
  await expect(releasePaymentRecoveryClaim(claim)).rejects.toThrow();
  await expect(ownsActivePaymentRecoveryClaim(claim)).rejects.toThrow();
  await expect(updateRecoveryWhileClaimed(claim,"PENDING")).rejects.toThrow();
  expect(raw).not.toHaveBeenCalled();
});
it("18 fixture cannot enter recovery context",()=>{expect(()=>withOrdinaryRecovery("local-frpe04-health-v1-patient",async()=>{})).toThrow();});
it("30 ordinary bound recovery delegates retain existing SQL behavior",async()=>{
  raw.mockClear();await withOrdinaryRecovery("ordinary",async()=>{bindRecoveryContext("r");expect(await claimPaymentRecovery("r")).toBeNull();await expect(claimPaymentRecovery("other")).rejects.toThrow();});expect(raw).toHaveBeenCalledTimes(1);
});
