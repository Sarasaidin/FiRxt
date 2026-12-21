// Internal contracts only; these are NOT AmBank wire formats.
export type PaymentState =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";
export interface VerifiedPayment {
  attemptId: string;
  transactionId: string;
  amount: number;
  currency: string;
  state: PaymentState;
}
export interface PaymentProvider {
  readonly id: "AMBANK";
  initiate(input: {
    attemptId: string;
    amount: number;
    currency: string;
    returnUrl: string;
  }): Promise<{ redirectUrl: string; transactionId: string }>;
  inquire(transactionId: string): Promise<VerifiedPayment>;
  verifyNotification(
    rawBody: string,
    headers: Headers,
  ): Promise<VerifiedPayment>;
  refund(input: {
    transactionId: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<{ reference: string; state: "PENDING" | "REFUNDED" }>;
}
export class PaymentUnavailableError extends Error {
  readonly code = "AMBANK_NOT_CONFIGURED";
  constructor() {
    super(
      "AmBank payments are not available yet. No payment has been taken. Please try again later.",
    );
  }
}
