import { PaymentProvider, PaymentUnavailableError } from "./provider";
// No endpoints, authentication, signatures or status mappings have been verified.
// Never enable this adapter merely by setting credentials or a feature flag.
export const ambank: PaymentProvider = {
  id: "AMBANK",
  async initiate() {
    throw new PaymentUnavailableError();
  },
  async inquire() {
    throw new PaymentUnavailableError();
  },
  async verifyNotification() {
    throw new PaymentUnavailableError();
  },
  async refund() {
    throw new PaymentUnavailableError();
  },
};
// Retained only as a disabled adapter; ordinary checkout uses Stripe.
/** @deprecated Compatibility for historical callers; this adapter cannot initiate payments. */
export const activePaymentProvider = ambank;
