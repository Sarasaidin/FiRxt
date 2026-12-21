import { AsyncLocalStorage } from "node:async_hooks";
import { FixtureDenied, requireOrdinaryIdentity } from "./local-health-fixture";
const context = new AsyncLocalStorage<{ recoveryId?: string }>();
/** Called only by the verified-session recovery entry, never a request-body flag. */
export function withOrdinaryRecovery<T>(userId: string, work: () => Promise<T>) {
  if (!userId) throw new FixtureDenied();
  requireOrdinaryIdentity(userId);
  return context.run({}, work);
}
export function bindRecoveryContext(recoveryId: string) {
  const current = context.getStore();
  if (!current || !recoveryId || current.recoveryId) throw new FixtureDenied();
  current.recoveryId = recoveryId;
}
export function requireRecoveryContext(recoveryId: string) {
  if (!recoveryId || context.getStore()?.recoveryId !== recoveryId) throw new FixtureDenied();
}
