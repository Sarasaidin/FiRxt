import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), context: vi.fn(), find: vi.fn(), update: vi.fn(), history: vi.fn(), transaction: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => ({ prisma: { order: { findUnique: m.find }, $transaction: m.transaction } }));
import { GET, PATCH } from "./route";
const params = { params: Promise.resolve({ id: "order" }) };
const patch = (data: unknown) => PATCH(new Request("http://localhost/api/orders/order", { method: "PATCH", body: JSON.stringify(data) }), params);
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
  m.context.mockResolvedValue({ activePartner: { id: "business", status: "APPROVED" } });
  m.find.mockResolvedValue({ id: "order", partnerId: "business", userId: "customer", status: "PAID", paymentStatus: "PAID", fulfillmentType: "IN_STORE_PICKUP" });
  m.update.mockResolvedValue({ count: 1 });
  m.transaction.mockImplementation(async fn => fn({ order: { updateMany: m.update, findUnique: m.find }, orderStatusHistory: { create: m.history } }));
});
it("atomically compares status and appends one history entry for permitted fulfillment", async () => {
  expect((await patch({ status: "READY_FOR_COLLECTION", note: "Ready" })).status).toBe(200);
  expect(m.update).toHaveBeenCalledWith({ where: { id: "order", status: "PAID", paymentStatus: "PAID" }, data: { status: "READY_FOR_COLLECTION" } });
  expect(m.history).toHaveBeenCalledExactlyOnceWith({ data: { orderId: "order", status: "READY_FOR_COLLECTION", note: "Ready", createdBy: "owner" } });
});
it("does not append history when another request already changed the order", async () => {
  m.update.mockResolvedValue({ count: 0 });
  expect((await patch({ status: "READY_FOR_COLLECTION" })).status).toBe(409);
  expect(m.history).not.toHaveBeenCalled();
});
it("rejects a repeated transition after it has completed", async () => {
  m.find.mockResolvedValue({ partnerId: "business", status: "READY_FOR_COLLECTION", paymentStatus: "PAID", fulfillmentType: "IN_STORE_PICKUP" });
  expect((await patch({ status: "READY_FOR_COLLECTION" })).status).toBe(409);
  expect(m.transaction).not.toHaveBeenCalled();
});
it.each(["CUSTOMER", "LAB"])("rejects %s fulfillment", async role => {
  m.session.mockResolvedValue({ user: { id: "customer", role } });
  expect((await patch({ status: "READY_FOR_COLLECTION" })).status).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("rejects foreign active businesses", async () => {
  m.context.mockResolvedValue({ activePartner: { id: "foreign", status: "APPROVED" } });
  expect((await GET(new Request("http://localhost"), params)).status).toBe(403);
  expect((await patch({ status: "READY_FOR_COLLECTION" })).status).toBe(403);
});
it.each(["REJECTED", "SUSPENDED", "PENDING"])("rejects owned orders after approval changes to %s", async status => {
  m.context.mockResolvedValue({ activePartner: { id: "business", status } });
  expect((await GET(new Request("http://localhost"), params)).status).toBe(403);
  expect((await patch({ status: "READY_FOR_COLLECTION" })).status).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("allows admin fulfillment across businesses using the same transition rules", async () => {
  m.session.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
  expect((await patch({ status: "READY_FOR_COLLECTION" })).status).toBe(200);
  expect(m.context).not.toHaveBeenCalled();
});
it("rejects injected ownership/payment fields before any mutation", async () => {
  expect((await patch({ status: "READY_FOR_COLLECTION", userId: "victim", paymentStatus: "PAID" })).status).toBe(409);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("returns historical snapshots instead of the edited saved address", async () => {
  m.find.mockResolvedValue({ partnerId: "business", address: { line1: "Edited" }, addressSnapshot: { line1: "Original" } });
  expect((await (await GET(new Request("http://localhost"), params)).json()).order.address.line1).toBe("Original");
});
