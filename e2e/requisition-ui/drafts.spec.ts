import { test, expect } from "@playwright/test";

test("actual appointment components: draft lifecycle, isolation and accessibility", async ({ page }, info) => {
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  const external: string[] = [];
  const purchase = { packageName: "Historical synthetic package " + "LongName".repeat(18),
    includedTests: [{ name: " Z historical test " + "LongTest".repeat(20) }, { name: "A historical test" }],
    quantity: 2, unitPrice: 1200, totalPrice: 2400, preparationInstructions: "Historical advice only" };
  let created = false; let revision = 1; let status = "DRAFT"; let conflict = false; let failList = false; let empty = false;
  let health = { weight: 60, height: 170 };
  let healthRevision = "2026-12-15T00:00:00.000Z";
  const healthSaves: unknown[] = [];
  let healthConflict = false;
  let clinical: { yourReference?: string | null; urgent?: boolean | null } = {};
  let reviewReads = 0;
  let failDraftRead = false;
  const mutations: { method: string; path: string; body: unknown }[] = [];
  const draft = () => ({ requisition: { status, revision, formCode: "FR-PE04", formRevision: "Rev 05", data: { purchase, clinical } }, readOnly: status !== "DRAFT" });
  await page.route("**/*", async route => {
    const req = route.request(); const url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3197") { external.push(url.origin); return route.abort(); }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const json = (body: unknown, code = 200) => route.fulfill({ status: code, contentType: "application/json", body: JSON.stringify(body), headers: { "Cache-Control": "private, no-store" } });
    if (url.pathname === "/api/clinic/appointments/synthetic-visit") {
      if (req.method() === "PATCH") {
        const body = req.postDataJSON(); healthSaves.push(body);
        expect(body.expectedRevision).toBe(healthRevision);
        if (healthConflict) { healthConflict = false; health = { weight: 75, height: 170 }; healthRevision = "2026-12-15T00:00:00.001Z"; return json({}, 409); }
        health = { ...health, ...body.data };
        healthRevision = new Date(Date.parse(healthRevision) + 1).toISOString();
        return json({ health, healthRevision });
      }
      return json({
      appointment: { id: "synthetic-visit", status: "REGISTERED", order: { user: { name: "Synthetic UI Patient", nric: null }, visitAt: null, paymentStatus: "PAID", items: [{ packageNameSnapshot: "Original health package", bloodTestPackage: null }] } }, health, healthRevision,
      });
    }
    if (url.pathname.endsWith("/requisitions")) {
      if (failList) return json({}, 500);
      return json({ appointmentId: "synthetic-visit", items: empty ? [] : [
        { ...purchase, orderItemId: "synthetic-item", blockers: [], canCreate: !created, requisition: created ? { status, revision } : null },
        { ...purchase, packageName: "Ineligible synthetic purchase", orderItemId: "blocked", blockers: [], canCreate: false, requisition: null },
      ] });
    }
    if (url.pathname.endsWith("/review")) {
      expect(req.method()).toBe("GET"); reviewReads++;
      expect(url.searchParams.get("healthRevision")).toBe(healthRevision);
      expect(url.searchParams.get("requisitionRevision")).toBe(String(revision));
      return json({ appointmentId: "synthetic-visit", orderItemId: "synthetic-item", healthRevision, requisitionRevision: revision,
        patient: { name: "Synthetic review patient" }, health: { present: true, data: health, bmi: 28.03 },
        purchase, clinical, template: { formCode: "FR-PE04", formRevision: "Rev 05", templateHash: "synthetic" }, unavailable: ["Finalization unavailable."] });
    }
    expect(url.pathname).toBe("/api/clinic/appointments/synthetic-visit/items/synthetic-item/requisition");
    if (req.method() === "POST") {
      mutations.push({ method: "POST", path: url.pathname, body: req.postDataJSON() });
      created = true;
      return json({ requisition: { status, revision } }, 201);
    }
    if (req.method() === "PATCH") {
      const body = req.postDataJSON(); mutations.push({ method: "PATCH", path: url.pathname, body });
      if (conflict) { conflict = false; revision++; clinical = { yourReference: "Other saved revision", urgent: true }; return json({}, 409); }
      expect(body.expectedRevision).toBe(revision);
      clinical = { ...clinical, ...body.data.clinical }; revision++; return json(draft());
    }
    if (failDraftRead) return json({}, 500);
    return json(draft());
  });
  await page.goto("/");
  await expect(page.getByText("Synthetic UI Patient", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Appointment Health Record" })).toHaveCount(1);
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("60");
  await expect(page.getByRole("button", { name: "Save health information" })).toHaveCount(1);
  await page.getByLabel("Weight (kg)").fill("80"); healthConflict = true;
  await page.getByRole("button", { name: "Save health information", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Your unsaved edits are retained");
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("80");
  await expect(page.getByRole("button", { name: "Save health information", exact: true })).toBeDisabled();
  page.once("dialog", dialog => dialog.dismiss());
  await page.getByRole("button", { name: /Reload latest health/ }).click();
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("80");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: /Reload latest health/ }).click();
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("75");
  await page.getByLabel("Weight (kg)").fill("81");
  await page.getByRole("button", { name: "Save health information", exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.getByText("Health information saved.", { exact: true })).toBeVisible();
  expect(healthSaves).toHaveLength(2);
  expect(healthSaves[1]).toEqual({ expectedRevision: "2026-12-15T00:00:00.001Z", data: { weight: 81 } });
  await page.getByRole("link", { name: "Page 2: Gnosis Requisition Draft" }).focus();
  await expect(page.getByRole("link", { name: "Page 2: Gnosis Requisition Draft" })).toBeFocused();
  await page.keyboard.press("Enter"); await expect(page).toHaveURL(/#gnosis-drafts$/);
  const article = page.locator("#gnosis-drafts article").first();
  await expect(page.getByRole("button", { name: "Create Draft", exact: true })).toHaveCount(1);
  expect(mutations).toEqual([]);
  await page.getByRole("button", { name: "Create Draft", exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(article.getByLabel("Your Reference")).toBeVisible();
  expect(mutations.filter(m => m.method === "POST")).toHaveLength(1); expect(mutations[0].body).toEqual({});
  await expect(article.locator("li")).toHaveText(purchase.includedTests.map(t => t.name));
  await expect(article.locator("input, select, textarea")).toHaveCount(225);
  const reference = article.getByLabel("Your Reference"); const urgent = article.getByLabel("Urgent", { exact: true });
  await reference.focus(); await expect(reference).toBeFocused(); await page.keyboard.type("CLINIC-REF-001");
  await page.keyboard.press("Tab"); await expect(urgent).toBeFocused();
  // Browser-computed focus styling must be visible, not outline:none.
  expect(await urgent.evaluate(el => { const s = getComputedStyle(el); return s.outlineStyle !== "none" || s.boxShadow !== "none"; })).toBe(true);
  await article.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(article.getByText("Revision: 2", { exact: true })).toBeVisible();
  expect(mutations[1].body).toEqual({ expectedRevision: 1, data: { clinical: { yourReference: "CLINIC-REF-001" } } });
  for (const value of ["true", "false", "unknown"]) {
    await urgent.selectOption(value); await article.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(article.getByText("Draft saved.", { exact: true })).toBeVisible();
    expect(mutations.at(-1)?.body).toEqual({ expectedRevision: revision - 1, data: { clinical: { urgent: value === "unknown" ? null : value === "true" } } });
  }
  await expect(reference).toHaveValue("CLINIC-REF-001");
  const reviewButton = page.getByRole("button", { name: "Review purchased item 1", exact: true });
  await expect(reviewButton).toBeEnabled(); await reviewButton.click();
  const reviewPanel = page.getByLabel("Saved two-page review", { exact: true });
  await expect(reviewPanel).toContainText("Synthetic review patient");
  expect(reviewReads).toBe(1);
  await reference.fill("Unsaved review change");
  await expect(reviewPanel).toHaveCount(0); await expect(reviewButton).toBeDisabled();
  await article.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(reviewButton).toBeEnabled(); await reviewButton.click(); await expect(reviewPanel).toBeVisible();
  await page.getByLabel("Weight (kg)", { exact: true }).fill("82");
  await expect(reviewPanel).toHaveCount(0); await expect(reviewButton).toBeDisabled();
  await page.getByRole("button", { name: "Save health information", exact: true }).click();
  await expect(reviewButton).toBeEnabled();
  await page.screenshot({ path: info.outputPath("coordinated-review-ready.png"), fullPage: true });
  await page.screenshot({ path: info.outputPath("draft-editing.png"), fullPage: true });
  conflict = true; await reference.fill("Stale value"); await article.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(article.getByRole("alert")).toContainText("Reload before editing again"); await expect(reference).toBeDisabled();
  await expect(article.getByRole("button", { name: "Save draft", exact: true })).toHaveCount(0);
  page.once("dialog", dialog => dialog.accept());
  await article.getByRole("button", { name: /Reload requisition/ }).click();
  await expect(reference).toHaveValue("Other saved revision"); await expect(reference).toBeEnabled();
  await page.reload(); await expect(reference).toHaveValue("Other saved revision");
  expect(mutations.filter(m => m.method === "POST")).toHaveLength(1);
  failDraftRead = true;
  await article.getByRole("button", { name: /Reload requisition/ }).click();
  await expect(article.getByRole("alert")).toContainText("Unable to access or save");
  await expect(reviewButton).toBeDisabled();
  failDraftRead = false;
  await article.getByRole("button", { name: /Reload requisition/ }).click();
  await expect(reference).toBeEnabled();
  await expect(reference).toHaveValue("Other saved revision");
  await expect(page.getByRole("heading", { name: "Appointment Health Record" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^(Finalize|Print|Sign|Submit)$/ })).toHaveCount(0);
  status = "SUBMITTED"; await article.getByRole("button", { name: /Reload requisition/ }).click();
  await expect(reference).toBeDisabled(); await expect(article.getByText(/does not mean Gnosis received/)).toBeVisible();
  await expect(article.getByRole("button", { name: /Save draft|Create Draft/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // Measure every control in one browser call; sequential locator round trips
  // dominated this scenario after the complete source form was integrated.
  const fieldBounds = await article.locator("input,select").evaluateAll(fields => fields.map(field => {
    const box = field.getBoundingClientRect();
    return { width: box.width, right: box.right, type: field.getAttribute("type") };
  }));
  expect(fieldBounds.length).toBeGreaterThan(0);
  for (const box of fieldBounds) {
    expect(box.width).toBeGreaterThan(box.type === "checkbox" ? 19 : 100);
    expect(box.right).toBeLessThanOrEqual(info.project.use.viewport!.width);
  }
  await page.screenshot({ path: info.outputPath("submitted-readonly.png"), fullPage: true });
  failList = true; await page.reload(); await expect(page.getByRole("alert")).toContainText("Unable to load requisitions");
  failList = false; empty = true; await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("No purchased blood-test items found.")).toBeVisible();
  await page.getByRole("link", { name: "Page 1: Patient Health & Lifestyle" }).click(); await expect(page).toHaveURL(/#patient-health$/);
  expect(errors).toEqual([]); expect(external).toEqual([]);
});
