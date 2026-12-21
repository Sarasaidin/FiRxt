import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { draftController, Item } from "./requisition-draft-state";
import { DraftView, RequisitionDrafts, RequisitionListView } from "./requisition-drafts";
vi.mock("@/components/clinic/health-form", () => ({ HealthForm: ({ id }: { id: string }) => createElement("div", { "data-health-id": id }, "Existing HealthForm") }));
import AppointmentPage from "@/app/(partner)/partner-dashboard/appointments/[id]/page";
const purchase = { packageName: "Historical package", includedTests: [{ name: " Z test " }, { name: "A test" }], quantity: 2, unitPrice: 100, totalPrice: 200, preparationInstructions: null };
const item: Item = { ...purchase, orderItemId: "item", canCreate: true, blockers: [], requisition: null };
const saved = (status = "DRAFT", readOnly = false) => ({ requisition: { status, revision: 4, formCode: "FR-PE04", formRevision: "Rev 05", data: { purchase, clinical: { yourReference: "Existing", urgent: null } } }, readOnly });
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function setup() { const request = vi.fn<typeof fetch>().mockResolvedValue(response(saved())); return { request, actions: draftController("visit", "item", request) }; }
function html(actions: ReturnType<typeof draftController>, value = item) { return renderToStaticMarkup(createElement(DraftView, { item: value, state: actions.getSnapshot(), actions, reload: () => {} })); }
it("late parsed draft cannot replace a newer successful reload", async () => {
  const { actions, request } = setup();
  const old = response(saved());
  let finish!: (value: unknown) => void;
  let started!: () => void;
  const parsing = new Promise<void>(resolve => { started = resolve; });
  vi.spyOn(old, "json").mockImplementation(() => { started(); return new Promise(resolve => { finish = resolve; }); });
  request.mockResolvedValueOnce(old);
  const pending = actions.load(); await parsing; actions.cancel();
  const newer = saved(); newer.requisition.revision = 5;
  request.mockResolvedValueOnce(response(newer)); await actions.load();
  finish(saved()); await pending;
  expect(actions.getSnapshot().draft?.revision).toBe(5);
});
it.each([500, 409])("failed save %s retains edits until explicit recovery", async status => {
  const { actions, request } = setup(); await actions.load(); actions.change({ yourReference: "Unsaved" });
  request.mockResolvedValueOnce(response({}, status)); await actions.save();
  expect(actions.getSnapshot().dirty).toEqual({ yourReference: "Unsaved" });
  await actions.save(); await actions.load(); expect(request).toHaveBeenCalledTimes(2);
  request.mockResolvedValueOnce(response(saved())); await actions.load(true);
  expect(actions.getSnapshot()).toMatchObject({ dirty: {}, reloadRequired: false, readOnly: false });
});

it("integrates the same HealthForm and separate draft section without automatic creation", async () => {
  const fetcher = vi.spyOn(globalThis, "fetch");
  try { const markup = renderToStaticMarkup(await AppointmentPage({ params: Promise.resolve({ id: "visit" }) }));
    expect(markup).toContain('data-health-id="visit"'); expect(markup).toContain('href="#patient-health"');
    expect(markup).toContain('href="#gnosis-drafts"'); expect(markup).toContain("Loading requisitions"); expect(fetcher).not.toHaveBeenCalled();
  } finally { fetcher.mockRestore(); }
});
it("shows create only for eligible missing drafts, with historical labels in order", () => {
  const { actions } = setup(); const markup = html(actions);
  expect(markup).toContain("Create Draft"); expect(markup.indexOf(" Z test ")).toBeLessThan(markup.indexOf("A test"));
  expect(markup).not.toContain("<input"); expect(html(actions, { ...item, canCreate: false })).not.toContain("Create Draft");
  expect(html(actions, { ...item, requisition: { status: "SUBMITTED", revision: 5 } })).not.toContain("Create Draft");
});
it("loads existing drafts using GET only and accounts for all 225 source controls", async () => {
  const { actions, request } = setup(); await actions.load();
  expect(request).toHaveBeenCalledTimes(1); expect(request.mock.calls[0][1]?.method).toBe("GET");
  const markup = html(actions); expect(markup).toContain('value="Existing"');
  expect((markup.match(/<(?:input|select|textarea)\b/g) ?? []).length).toBe(225);
  expect((markup.match(/<(?:input|textarea)\b[^>]*disabled=""/g) ?? []).length).toBe(5);
  expect(markup).toContain("Your Reference"); expect(markup).toContain("Urgent"); expect(markup).toContain("Revision: 4");
});
it.each([200, 201])("creates with exact IDs and empty body then reads saved draft (%s)", async status => {
  const { actions, request } = setup(); request.mockReset().mockResolvedValueOnce(response({ requisition: { revision: 4 } }, status)).mockResolvedValueOnce(response(saved()));
  await actions.create(); expect(request.mock.calls[0][0]).toBe("/api/clinic/appointments/visit/items/item/requisition");
  expect(request.mock.calls[0][1]).toMatchObject({ method: "POST", body: "{}", cache: "no-store" });
  expect(request).toHaveBeenCalledTimes(2); expect(actions.getSnapshot().draft?.data.clinical.yourReference).toBe("Existing");
});
it("PATCH sends only dirty allowed fields and expected revision, preserving omitted reference", async () => {
  const { actions, request } = setup(); await actions.load(); request.mockResolvedValue(response(saved()));
  actions.change({ urgent: false }); await actions.save();
  expect(JSON.parse(request.mock.calls[1][1]?.body as string)).toEqual({ expectedRevision: 4, data: { clinical: { urgent: false } } });
  expect(actions.getSnapshot().dirty).toEqual({}); expect(html(actions)).toContain("Draft saved.");
});
it("keeps unknown urgent distinct from false", async () => {
  const { actions, request } = setup(); await actions.load(); request.mockResolvedValue(response(saved())); actions.change({ urgent: null }); await actions.save();
  expect(JSON.parse(request.mock.calls[1][1]?.body as string).data.clinical).toEqual({ urgent: null });
});
it("rejects invalid reference before requesting a save", async () => {
  const { actions, request } = setup(); await actions.load(); actions.change({ yourReference: "bad\nreference" }); await actions.save();
  expect(request).toHaveBeenCalledTimes(1); expect(html(actions)).toContain("Correct the highlighted field formats");
});
it("409 locks edits and requires explicit reload, without retry", async () => {
  const { actions, request } = setup(); await actions.load(); actions.change({ urgent: true }); request.mockResolvedValue(response({}, 409)); await actions.save(); await actions.save();
  expect(request).toHaveBeenCalledTimes(2); expect(html(actions)).toContain("Reload before editing again");
  expect(html(actions)).not.toContain("Save draft"); request.mockResolvedValue(response(saved())); await actions.load(true); expect(actions.getSnapshot().reloadRequired).toBe(false);
});
it.each([["SUBMITTED", false], ["DRAFT", true]])("%s read-only response forbids saving", async (status, readOnly) => {
  const { actions, request } = setup(); request.mockResolvedValue(response(saved(status as string, readOnly as boolean))); await actions.load(); actions.change({ urgent: true }); await actions.save();
  expect(request).toHaveBeenCalledTimes(1); expect(html(actions)).toContain('fieldset disabled=""'); expect(html(actions)).not.toContain("Save draft"); expect(html(actions)).not.toContain("Create Draft");
});
it.each(["create", "save"] as const)("blocks duplicate %s while pending", async operation => {
  const { actions, request } = setup(); if (operation === "save") { await actions.load(); actions.change({ urgent: true }); }
  request.mockClear(); let finish!: (r: Response) => void;
  request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockImplementation(() => Promise.resolve(response(saved())));
  const pending = actions[operation](); await actions[operation](); expect(request).toHaveBeenCalledTimes(1); expect(html(actions)).toContain("Loading or saving"); finish(response(saved())); await pending;
});
it("failed or revoked reads hide draft content and offer reload", async () => {
  const { actions, request } = setup(); await actions.load(); request.mockResolvedValue(response({}, 403)); await actions.load();
  expect(actions.getSnapshot().draft).toBeNull(); expect(html(actions)).toContain('role="alert"'); expect(html(actions)).not.toContain('value="Existing"');
});
it("ignores late responses after unmount", async () => {
  const { actions, request } = setup(); let finish!: (r: Response) => void; request.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const pending = actions.load(); actions.cancel(); finish(response(saved())); await pending; expect(actions.getSnapshot().draft).toBeNull();
});
it("renders initial loading state without fetching during server rendering", () => {
  expect(renderToStaticMarkup(createElement(RequisitionDrafts, { appointmentId: "visit" }))).toContain("Loading requisitions");
});
it("renders empty and error states without create controls", () => {
  const props = { appointmentId: "visit", items: [], error: "", retry: 0, reload: () => {} };
  expect(renderToStaticMarkup(createElement(RequisitionListView, props))).toContain("No purchased blood-test items found");
  const markup = renderToStaticMarkup(createElement(RequisitionListView, { ...props, error: "Unable to load requisitions" }));
  expect(markup).toContain('role="alert"'); expect(markup).toContain("Retry"); expect(markup).not.toContain("Create Draft");
});

it("reload never discards dirty fields implicitly and failed explicit reload retains them", async () => {
  const { actions, request } = setup(); await actions.load(); actions.change({ yourReference: "Unsaved" });
  await actions.load(); expect(request).toHaveBeenCalledTimes(1); expect(actions.getSnapshot().dirty).toEqual({ yourReference: "Unsaved" });
  request.mockResolvedValue(response({}, 500)); await actions.load(true);
  expect(actions.getSnapshot().dirty).toEqual({ yourReference: "Unsaved" }); expect(actions.getSnapshot().draft).not.toBeNull();
});
