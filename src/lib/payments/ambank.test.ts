import { expect, it } from "vitest";
import { ambank } from "./ambank";
import { POST } from "@/app/api/webhooks/ambank/route";
it("does not invent payment initiation", async () => {
  await expect(
    ambank.initiate({
      attemptId: "test",
      amount: 1000,
      currency: "MYR",
      returnUrl: "http://localhost",
    }),
  ).rejects.toMatchObject({ code: "AMBANK_NOT_CONFIGURED" });
});
it("does not fabricate inquiry results", async () => {
  await expect(ambank.inquire("test")).rejects.toThrow();
});
it("does not fabricate refunds", async () => {
  await expect(
    ambank.refund({
      transactionId: "test",
      amount: 100,
      idempotencyKey: "test",
    }),
  ).rejects.toThrow();
});
it.each(["PAID", "FAILED", "CANCELLED", "PENDING", "REFUNDED"])(
  "never trusts unsigned %s notifications",
  async (state) => {
    const req = () =>
      new Request("http://localhost", {
        method: "POST",
        headers: { "x-signature": "forged" },
        body: JSON.stringify({ status: state, transactionId: "duplicate" }),
      });
    expect((await POST(req())).status).toBe(503);
    expect((await POST(req())).status).toBe(503);
  },
);
