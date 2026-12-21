import Stripe from "stripe";
let client: Stripe | undefined;
let clientKey: string | undefined;
// Lazy client: needed only for historical Stripe verification, notifications and refunds.
export const stripe = new Proxy({} as Stripe, {
  get(_target, property) {
    if (process.env.FIRXT_STRIPE_TEST === "v1" && !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(process.env.STRIPE_SECRET_KEY ?? ""))
      throw new Error("Stripe test key required");
    if (!client || clientKey !== process.env.STRIPE_SECRET_KEY) {
      if (!process.env.STRIPE_SECRET_KEY) throw new Error("Historical Stripe access is not configured");
      clientKey = process.env.STRIPE_SECRET_KEY;
      client = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2025-02-24.acacia", typescript: true });
    }
    return Reflect.get(client, property);
  },
});
