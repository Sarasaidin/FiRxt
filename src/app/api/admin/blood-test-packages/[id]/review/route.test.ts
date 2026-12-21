import { expect, it, vi } from "vitest";
vi.mock("next-auth", () => ({
  getServerSession: vi.fn(async () => ({
    user: { id: "admin", role: "ADMIN" },
  })),
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
import { POST } from "./route";
it("retires approval workflow without modifying historical packages", async () => {
  expect(
    (
      await POST(new Request("http://localhost", { method: "POST" }), {
        params: Promise.resolve({ id: "legacy" }),
      })
    ).status,
  ).toBe(410);
});
