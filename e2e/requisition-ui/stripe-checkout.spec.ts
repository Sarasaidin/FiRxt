import { test, expect } from "@playwright/test";
test("ordinary Stripe checkout advertises payment and preserves selected clinic", async ({ page }) => {
  let submitted: unknown;
  await page.route("**/api/checkout/session", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { mode: "STRIPE" } });
    submitted = route.request().postDataJSON();
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    await route.fulfill({ json: { url: "https://checkout.stripe.com/c/mock_production_contract" } });
  });
  await page.route("https://checkout.stripe.com/**", route => route.fulfill({ contentType: "text/html", body: "<p>Intercepted checkout contract; no payment</p>" }));
  await page.goto("/stripe-test-checkout");
  await expect(page.getByRole("status")).toContainText("Secure payment through Stripe");
  await expect(page.getByRole("status")).not.toContainText("No real money");
  await page.getByRole("button", { name: "Continue to payment", exact: true }).click();
  await expect(page).toHaveURL("https://checkout.stripe.com/c/mock_production_contract");
  expect(submitted).toEqual({ items: [{ id: "synthetic-package", partnerId: "synthetic-clinic", type: "BLOOD_TEST_PACKAGE", quantity: 1 }] });
});
test("Stripe test checkout shows test mode, preserves retry key and redirects only on success", async ({ page }) => {
  const requests: { key: string | undefined; body: unknown }[] = [];
  await page.route("**/api/checkout/session", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { mode: "STRIPE_TEST" } });
    requests.push({ key: route.request().headers()["idempotency-key"], body: route.request().postDataJSON() });
    await route.fulfill(requests.length === 1 ? { status: 503, json: { error: "Retry test checkout" } } : { json: { url: "https://checkout.stripe.com/c/test_synthetic" } });
  });
  // A local intercepted document, not a real Stripe request/payment.
  await page.route("https://checkout.stripe.com/**", route => route.fulfill({ contentType: "text/html", body: "<p>Intercepted synthetic Stripe destination</p>" }));
  await page.goto("/stripe-test-checkout");
  await expect(page.getByRole("status")).toContainText("No real money is charged");
  const button=page.getByRole("button",{name:"Continue to Stripe test payment"});
  await button.click();await expect(page.getByRole("alert")).toHaveText("Retry test checkout");
  await button.click();await expect(page).toHaveURL("https://checkout.stripe.com/c/test_synthetic");
  expect(requests).toHaveLength(2);expect(requests[0].key).toBeTruthy();expect(requests[1]).toEqual(requests[0]);
  expect(requests[0].body).toEqual({items:[{id:"synthetic-package",partnerId:"synthetic-clinic",type:"BLOOD_TEST_PACKAGE",quantity:1}]});
});

test("hosted test checkout clearly identifies simulated purchases", async ({ page }) => {
  await page.route("**/api/checkout/session", route => route.fulfill({ json: { mode: "STRIPE_HOSTED_TEST" } }));
  await page.goto("/stripe-test-checkout");
  await expect(page.getByRole("status")).toContainText("No real money is charged");
  await expect(page.getByRole("status")).toContainText("Test orders are not real purchases");
  await expect(page.getByRole("button", { name: "Continue to Stripe test payment" })).toBeVisible();
});
