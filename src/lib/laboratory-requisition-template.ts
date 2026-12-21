import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const GNOSIS_TEMPLATE = Object.freeze({
  formCode: "FR-PE04",
  formRevision: "Rev 05",
  templateHash: "bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923",
});

// Verify actual bytes on every explicit creation request; never trust the client.
export async function verifiedGnosisTemplate() {
  const bytes = await readFile(path.join(process.cwd(), "public/templates/gnosis/FR-PE04-Rev05.pdf"));
  if (createHash("sha256").update(bytes).digest("hex") !== GNOSIS_TEMPLATE.templateHash)
    throw new Error("Approved requisition template unavailable");
  return GNOSIS_TEMPLATE;
}
