import { test, expect } from "@playwright/test";
import { calculateBmi, healthPatchSchema, type HealthData } from "../../src/lib/appointment-health";

test("one synthetic booked patient: list, health, draft and review", async ({ page }, info) => {
  // Test-process memory only: navigation/reload preserves it; a new test resets it.
  const clinic = { id: "mock-frpe04-clinic", name: "Poliklinik Wangsa Maju" };
  const patient = { id: "mock-frpe04-patient", name: "FR-PE04 TEST PATIENT", email: "frpe04.test.patient@example.invalid", nric: null };
  const itemId = "mock-frpe04-item";
  const order = { id: "mock-frpe04-order", partnerId: clinic.id, userId: patient.id,
    status: "BOOKING_CONFIRMED", paymentStatus: "PAID", fulfillmentType: "IN_STORE_VISIT" };
  const purchase = { packageName: "SYNTHETIC UI PACKAGE - NOT A LAB REQUEST", quantity: 1,
    unitPrice: 100, totalPrice: 100, preparationInstructions: null,
    includedTests: [{ name: "Synthetic UI test label - no laboratory mapping" }] };
  const appointment = { id: "mock-frpe04-visit", visitNumber: "MOCK-FRPE04-001", status: "REGISTERED",
    order: { visitAt: "2026-12-16T02:00:00.000Z", paymentStatus: order.paymentStatus,
      user: { name: patient.name, nric: patient.nric },
      items: [{ packageNameSnapshot: purchase.packageName, bloodTestPackage: { name: purchase.packageName } }] } };
  const base = `/api/clinic/appointments/${appointment.id}`;
  let health: HealthData = {};
  let healthRevision: string | null = null;
  let tick = 0;
  const advance = () => healthRevision = new Date(Date.UTC(2026, 11, 15) + ++tick).toISOString();
  let created = false, revision = 1, healthFail = false, healthConflict = false, draftConflict = false;
  let clinical: { yourReference?: string | null; urgent?: boolean | null } = {};
  let releaseSave: (() => void) | undefined;
  let saveGate: Promise<void> | undefined;
  const healthSaves: unknown[] = [];
  let creates = 0, reviews = 0;
  const unexpected: string[] = [], errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const meta = () => ({ orderItemId: itemId, status: "DRAFT", revision, formCode: "FR-PE04", formRevision: "Rev 05",
    templateHash: "mock-only-not-template-proof", createdAt: "2026-12-15T00:00:00.000Z", updatedAt: "2026-12-15T00:00:00.000Z", submittedAt: null });
  const draft = () => ({ requisition: { ...meta(), data: { purchase, clinical } }, readOnly: false });
  await page.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body), headers: { "Cache-Control": "private, no-store" } });
    if (url.origin !== "http://127.0.0.1:3197" || /(?:\.env|prisma|stripe|payments)/i.test(url.pathname)) {
      unexpected.push(url.pathname); return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/clinic/appointments" && method === "GET") {
      expect(order.partnerId).toBe(clinic.id); expect(order.userId).toBe(patient.id);
      return json({ appointments: [appointment], hasMore: false });
    }
    if (url.pathname === base) {
      if (method === "GET") return json({ appointment, health, healthRevision, bmi: calculateBmi(health.weight, health.height) });
      if (method === "PATCH") {
        const body = request.postDataJSON(); healthSaves.push(body);
        const parsed = healthPatchSchema.safeParse(body);
        if (!parsed.success) return json({ error: "Invalid health information" }, 400);
        expect(body.expectedRevision).toBe(healthRevision);
        if (saveGate) { await saveGate; saveGate = undefined; }
        if (healthFail) { healthFail = false; return json({ error: "Synthetic save failure" }, 500); }
        if (healthConflict) { healthConflict = false; health = { ...health, weight: 72 }; advance(); return json({}, 409); }
        health = { ...health, ...parsed.data.data }; advance();
        return json({ health, healthRevision, bmi: calculateBmi(health.weight, health.height) });
      }
    }
    if (url.pathname === `${base}/requisitions` && method === "GET") return json({ appointmentId: appointment.id,
      items: [{ ...purchase, orderItemId: itemId, snapshotStatus: "VALID", blockers: [], canCreate: !created, requisition: created ? meta() : null }] });
    if (url.pathname === `${base}/items/${itemId}/requisition`) {
      if (method === "POST") {
        expect(request.postDataJSON()).toEqual({}); expect(created).toBe(false);
        created = true; creates++; return json({ requisition: meta() }, 201);
      }
      if (method === "GET" && created) return json(draft());
      if (method === "PATCH" && created) {
        const body = request.postDataJSON(); expect(body.expectedRevision).toBe(revision);
        expect(Object.keys(body.data)).toEqual(["clinical"]);
        expect(Object.keys(body.data.clinical).every(k => ["yourReference", "urgent"].includes(k))).toBe(true);
        if (draftConflict) { draftConflict = false; revision++; clinical = { yourReference: "MOCK OTHER EDIT" }; return json({}, 409); }
        clinical = { ...clinical, ...body.data.clinical }; revision++; return json(draft());
      }
    }
    if (url.pathname === `${base}/items/${itemId}/review` && method === "GET") {
      expect(created).toBe(true); expect(healthRevision).not.toBeNull();
      expect(url.searchParams.get("healthRevision")).toBe(healthRevision);
      expect(url.searchParams.get("requisitionRevision")).toBe(String(revision)); reviews++;
      return json({ appointmentId: appointment.id, orderItemId: itemId, healthRevision, requisitionRevision: revision,
        patient: { name: patient.name }, health: { present: true, data: health, bmi: calculateBmi(health.weight, health.height) },
        purchase: { packageName: purchase.packageName, quantity: 1, includedTests: purchase.includedTests, preparationInstructions: null },
        clinical, template: { formCode: "FR-PE04", formRevision: "Rev 05", templateHash: "mock-only-not-template-proof" },
        unavailable: ["Synthetic review only. Finalization and printing unavailable."] });
    }
    unexpected.push(`${method} ${url.pathname}`); return json({ error: "Unmocked API forbidden" }, 500);
  });

  await page.goto("/partner-dashboard");
  await expect(page.getByRole("note")).toContainText(clinic.name);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByRole("link", { name: patient.name })).toHaveCount(1);
  await page.getByRole("link", { name: patient.name }).click();
  await expect(page).toHaveURL(`/partner-dashboard/appointments/${appointment.id}`);
  await expect(page.getByText(patient.name, { exact: true })).toBeVisible();
  await expect(page.getByText("Not provided", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Appointment Health Record" })).toHaveCount(1);
  await expect(page.locator("#gnosis-drafts article")).toHaveCount(1);
  const save = page.getByRole("button", { name: "Save health information", exact: true });
  const review = page.getByRole("button", { name: "Review purchased item 1", exact: true });
  const panel = page.getByLabel("Saved two-page review", { exact: true });
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("");
  await expect(review).toBeDisabled(); expect(creates).toBe(0);
  await page.getByLabel("Weight (kg)").fill("-1"); await save.click();
  expect(await page.getByLabel("Weight (kg)").evaluate((e: HTMLInputElement) => e.validity.valid)).toBe(false);
  expect(healthSaves).toHaveLength(0);
  const entered: HealthData = { weight: 70, height: 175, gender: "Prefer not to say", healthConditions: "SYNTHETIC UI INPUT ONLY",
    systolic: 120, diastolic: 80, smokingStatus: "Prefer not to say", alcoholConsumption: "Prefer not to say",
    maritalStatus: "Prefer not to say", workingStatus: "Prefer not to say", race: "Prefer not to say" };
  for (const [key, value] of Object.entries(entered)) {
    const field = page.locator(`#health-${key}`);
    if (await field.evaluate(el => el.tagName === "SELECT")) await field.selectOption(String(value));
    else await field.fill(String(value));
  }
  await expect(page.getByLabel("BMI", { exact: true })).toHaveValue("22.86");
  await save.click(); await expect(page.getByText("Health information saved.", { exact: true })).toBeVisible();
  expect(healthSaves[0]).toEqual({ expectedRevision: null, data: entered }); expect(health).toEqual(entered);
  await page.reload();
  for (const [key, value] of Object.entries(entered)) await expect(page.locator(`#health-${key}`)).toHaveValue(String(value));
  await expect(page.getByLabel("BMI", { exact: true })).toHaveValue("22.86");
  expect(creates).toBe(0);
  await page.getByRole("button", { name: "Create Draft", exact: true }).click();
  const article = page.locator("#gnosis-drafts article");
  const reference = article.getByLabel("Your Reference");
  await expect(reference).toBeVisible(); expect(creates).toBe(1);
  await expect(article.locator("input,select,textarea")).toHaveCount(225);
  await reference.fill("MOCK REFERENCE"); await expect(review).toBeDisabled();
  await article.getByLabel("Urgent", { exact: true }).selectOption("false");
  await article.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(article.getByText("Revision: 2", { exact: true })).toBeVisible();
  await review.click(); await expect(panel).toContainText(patient.name);
  const reviewedRevision = healthRevision;
  await page.getByLabel("Weight (kg)").fill("71");
  await expect(panel).toHaveCount(0); await expect(review).toBeDisabled();
  healthFail = true; await save.click();
  await expect(page.getByRole("alert")).toBeVisible(); await expect(page.getByLabel("Weight (kg)")).toHaveValue("71");
  expect(health.weight).toBe(70); expect(healthRevision).toBe(reviewedRevision);
  saveGate = new Promise<void>(resolve => { releaseSave = resolve; });
  await save.click();
  await expect(page.getByLabel("Weight (kg)")).toBeDisabled(); await expect(review).toBeDisabled();
  releaseSave!(); await expect(page.getByText("Health information saved.", { exact: true })).toBeVisible();
  expect(healthRevision).not.toBe(reviewedRevision); await expect(panel).toHaveCount(0);
  await review.click(); await expect(panel).toBeVisible();
  healthConflict = true; await page.getByLabel("Weight (kg)").fill("73"); await save.click();
  await expect(page.getByRole("alert")).toContainText("Your unsaved edits are retained");
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("73"); await expect(save).toBeDisabled();
  await expect(review).toBeDisabled(); await expect(panel).toHaveCount(0);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: /Reload latest health/ }).click();
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("72");
  draftConflict = true; await reference.fill("STALE MOCK EDIT");
  await article.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(article.getByRole("alert")).toContainText("Reload before editing again");
  await expect(reference).toHaveValue("STALE MOCK EDIT"); await expect(review).toBeDisabled();
  page.once("dialog", dialog => dialog.accept());
  await article.getByRole("button", { name: /Reload requisition/ }).click();
  await expect(reference).toHaveValue("MOCK OTHER EDIT");
  await reference.fill("FRESH MOCK EDIT"); await article.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(article.getByText("Revision: 4", { exact: true })).toBeVisible();
  await review.click(); await expect(panel).toBeVisible(); expect(reviews).toBe(3);
  await expect(page.getByRole("button", { name: /^(Finalize|Print|Sign|Submit)(\b|$)/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^(Finalize|Print|Sign|Submit)(\b|$)/i })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Appointment Health Record" })).toHaveCount(1);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  expect(unexpected).toEqual([]); expect(errors).toEqual([]); expect(creates).toBe(1);
  await page.screenshot({ path: info.outputPath("mock-patient-review.png"), fullPage: true });
});
