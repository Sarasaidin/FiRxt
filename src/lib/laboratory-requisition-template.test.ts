import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ read: vi.fn(), hash: vi.fn() }));
vi.mock("node:fs/promises", () => ({ readFile: m.read }));
vi.mock("node:crypto", () => ({ createHash: () => ({ update: () => ({ digest: m.hash }) }) }));
import { GNOSIS_TEMPLATE, verifiedGnosisTemplate } from "./laboratory-requisition-template";
beforeEach(() => { vi.resetAllMocks(); m.read.mockResolvedValue(Buffer.from("synthetic template")); m.hash.mockReturnValue(GNOSIS_TEMPLATE.templateHash); });
it("accepts the approved digest and fixes identity server-side", async () => {
  expect(await verifiedGnosisTemplate()).toEqual({ formCode: "FR-PE04", formRevision: "Rev 05", templateHash: "bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923" });
  expect(m.read.mock.calls[0][0].replaceAll("\\", "/")).toMatch(/public\/templates\/gnosis\/FR-PE04-Rev05.pdf$/);
});
it("rejects missing assets", async () => { m.read.mockRejectedValue(new Error("ENOENT")); await expect(verifiedGnosisTemplate()).rejects.toThrow(); });
it("rejects mismatched bytes", async () => { m.hash.mockReturnValue("different"); await expect(verifiedGnosisTemplate()).rejects.toThrow("unavailable"); });
