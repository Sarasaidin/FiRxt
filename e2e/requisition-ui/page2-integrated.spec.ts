import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { gnosisInventory, restrictedGnosisFields } from "../../src/lib/gnosis-draft-fields";
import { requisitionPatchSchema } from "../../src/lib/laboratory-requisition-draft-data";
import type { readRequisitionDraftData } from "../../src/lib/laboratory-requisition-draft-data";
import { appendDraftVersion } from "../../src/lib/requisition-versioning";

test("integrated Page 2 edits, reopens, retains history, conflicts and prints a two-page draft", async ({ page }, info) => {
  test.setTimeout(180000); // Exercise all 225 source controls, including on mobile.
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  const purchase = { packageName: "Synthetic historical package", quantity: 1, unitPrice: 100, totalPrice: 100, preparationInstructions: null, includedTests: [{ name: "Historical synthetic test" }] };
  let data: NonNullable<ReturnType<typeof readRequisitionDraftData>> = { purchase, clinical: {} };
  let revision = 1; let conflict = false; let patches = 0;
  const result = () => ({ readOnly: false, requisition: { status: "DRAFT", revision, formCode: "FR-PE04", formRevision: "Rev 05", data } });
  await page.route("**/*", async route => {
    const request = route.request(); const url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:3197") return route.abort();
    if (url.pathname.endsWith("FR-PE04-Rev05-reference.png")) return route.fulfill({ path: "public/templates/gnosis/FR-PE04-Rev05-reference.png", contentType: "image/png" });
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const send = (value: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(value) });
    if (url.pathname.endsWith("/synthetic-visit")) return send({ appointment: { id: "synthetic-visit", status: "REGISTERED", order: { user: { name: "SYNTHETIC INTEGRATION TEST", nric: null }, visitAt: null, paymentStatus: "PAID", items: [] } }, health: { weight: 70, height: 175 }, healthRevision: "2026-12-17T00:00:00.000Z" });
    if (url.pathname.endsWith("/requisitions")) return send({ items: [{ ...purchase, orderItemId: "synthetic-item", canCreate: false, blockers: [], requisition: { status: "DRAFT", revision } }] });
    if (!url.pathname.endsWith("/requisition")) throw new Error("Unexpected workflow");
    if (request.method() === "PATCH") {
      patches++; const patch = requisitionPatchSchema.parse(request.postDataJSON());
      if (conflict || patch.expectedRevision !== revision) { conflict = false; return send({}, 409); }
      data = appendDraftVersion(data, patch.data.clinical, { revision, updatedAt: new Date("2026-12-17T00:00:00Z"), updatedById: "synthetic-actor" }, "synthetic-actor"); revision++;
    } else expect(request.method()).toBe("GET");
    return send({ ...result(), ...(url.searchParams.has("document") ? { document: { patientName: "SYNTHETIC INTEGRATION TEST", health: { weight: 70, height: 175 }, bmi: 22.86, healthRevision: "2026-12-17T00:00:00.000Z" } } : {}) });
  });
  await page.goto("/");
  const form = page.locator("#gnosis-drafts form");
  await expect(form.locator("[data-gnosis-field]")).toHaveCount(225);
  for (const field of gnosisInventory.fields) {
    if (field.id === "reference") { await page.locator("#reference-synthetic-item").fill("TEST"); continue; }
    if (field.id === "box002") { await page.locator("#urgent-synthetic-item").selectOption("true"); continue; }
    const input = page.locator(`#form-synthetic-item-${field.id}`);
    if (restrictedGnosisFields.has(field.id)) { await expect(input).toBeDisabled(); continue; }
    if (["mark", "circle"].includes(field.kind)) await input.check();
    else await input.fill(field.kind === "date" ? "2026-12-20" : field.kind === "time" ? "10:00" : ["integer", "amount", "specimen"].includes(field.kind) ? "1" : "TEST");
  }
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
  for (const field of gnosisInventory.fields) {
    if (restrictedGnosisFields.has(field.id)) { expect(data.clinical.fields?.[field.id] ?? "").toBe(""); continue; }
    if (field.id === "reference") { expect(data.clinical.yourReference).toBe("TEST"); continue; }
    if (field.id === "box002") { expect(data.clinical.urgent).toBe(true); continue; }
    const expected = ["mark", "circle"].includes(field.kind) ? "X" : field.kind === "date" ? "2026-12-20" : field.kind === "time" ? "10:00" : ["integer", "amount", "specimen"].includes(field.kind) ? "1" : "TEST";
    expect(data.clinical.fields?.[field.id], field.id).toBe(expected);
  }
  await page.reload(); await expect(page.locator("#form-synthetic-item-history")).toHaveValue("TEST");
  await page.locator("#form-synthetic-item-history").fill("REVISED");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
  expect(data.versions?.map(v => v.clinical.fields?.history)).toEqual([undefined, "TEST", "REVISED"]);
  await page.reload(); await expect(page.locator("#form-synthetic-item-history")).toHaveValue("REVISED");
  await page.getByText("Saved version history (3)", { exact: true }).click();
  await page.getByLabel("Read saved revision").selectOption("2");
  await expect(page.locator("#history-synthetic-item-2-history")).toHaveValue("TEST");
  await expect(page.locator("#history-synthetic-item-2-history")).toBeDisabled();
  await page.getByText("Saved version history (3)", { exact: true }).click();
  await page.locator("#form-synthetic-item-history").fill("UNSAVED"); conflict = true;
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.locator("#form-synthetic-item-history")).toHaveValue("UNSAVED");
  await expect(page.getByText(/The draft changed or is no longer editable/)).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Reload requisition (discard unsaved edits)" }).click();
  await expect(page.locator("#form-synthetic-item-history")).toHaveValue("REVISED");
  await mkdir("test-results/page2-integrated", { recursive: true });
  await page.locator("#gnosis-drafts").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/page2-integrated/editor-${info.project.name}.png` });
  await page.getByRole("button", { name: "Preview saved two-page draft" }).click();
  await expect(page.locator(".document-paper")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Print / save draft PDF" })).toBeEnabled();
  if (info.project.name === "desktop") {
    await page.pdf({ path: "test-results/page2-integrated/combined-draft.pdf", preferCSSPageSize: true, printBackground: true });
    await page.locator(".document-requisition").screenshot({ path: "test-results/page2-integrated/page2.png" });
  }
  await page.getByRole("button", { name: "Close document" }).click();
  expect(patches).toBe(3); expect(errors).toEqual([]);
});
