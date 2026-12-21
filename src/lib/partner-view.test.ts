import { expect, it } from "vitest";
import { matchesPartnerView } from "./partner-view";
const expected = { userId: "u", partnerId: "a", status: "APPROVED" };
it("accepts only the current server-confirmed user, business and approval", () => {
  expect(matchesPartnerView(expected, 200, { userId: "u", partner: { id: "a", status: "APPROVED" } })).toBe(true);
});
it.each([
  [200, { userId: "other", partner: { id: "a", status: "APPROVED" } }],
  [200, { userId: "u", partner: { id: "b", status: "APPROVED" } }],
  [200, { userId: "u", partner: { id: "a", status: "REJECTED" } }],
  [403, {}], [401, {}], [500, {}], [200, null], [200, { partnerId: "a" }],
])("rejects stale or failed response %j %j", (status, body) => {
  expect(matchesPartnerView(expected, status as number, body)).toBe(false);
});
it("accepts no-selection only for the matching user and a 404 response", () => {
  const none = { userId: "u", partnerId: null, status: null };
  expect(matchesPartnerView(none, 404, { userId: "u" })).toBe(true);
  expect(matchesPartnerView(none, 404, { userId: "other" })).toBe(false);
  expect(matchesPartnerView(none, 500, { userId: "u" })).toBe(false);
});
