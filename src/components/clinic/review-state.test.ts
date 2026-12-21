import { expect, it, vi } from "vitest";
import { reviewController, type ReviewSource } from "./review-state";

it.each(["fetch", "json"])("does not expose raw %s failures", async phase => {
  const { actions, request } = setup();
  const privateError = new Error("PRIVATE health payload or transport detail");
  if (phase === "fetch") request.mockRejectedValueOnce(privateError);
  else {
    const response = new Response();
    vi.spyOn(response, "json").mockRejectedValueOnce(privateError);
    request.mockResolvedValueOnce(response);
  }
  await actions.load("item");
  expect(actions.getSnapshot().error).toBe("Review unavailable. Check clinic access and try again.");
  expect(actions.getSnapshot().review).toBeNull();
});

it.each(["health", "draft", "invalidation"])("ignores late JSON after %s changes", async source => {
  const { actions, request, health, draft } = setup();
  const original = await (await request("http://localhost/synthetic")).json();
  let finish!: (value: unknown) => void;
  let entered!: () => void;
  const parsing = new Promise<void>(resolve => { entered = resolve; });
  request.mockResolvedValueOnce({ ok: true, json: () => { entered(); return new Promise(resolve => { finish = resolve; }); } } as Response);
  const pending = actions.load("item"); await parsing;
  if (source === "health") health.revision = "2026-12-15T01:00:00.000Z";
  else if (source === "draft") draft.revision = 2;
  else actions.invalidate();
  finish(original); await pending;
  expect(actions.getSnapshot().review).toBeNull();
  expect(actions.getSnapshot().busy).toBe(false);
});
function setup() {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ appointmentId: "visit", orderItemId: "item", healthRevision: null, requisitionRevision: 1, patient: {}, health: {}, purchase: {}, clinical: {}, template: {}, unavailable: [] })));
  const actions = reviewController("visit", request);
  const health: ReviewSource = { loaded: true, busy: false, dirty: false, blocked: false, revision: null };
  const draft: ReviewSource = { ...health, revision: 1 };
  actions.attach("health", () => health); actions.attach("list", () => ({ ...health, items: ["item"] })); actions.attach("draft:item", () => draft);
  return { actions, request, health, draft };
}
it("reviews only after both pages load, using revision tokens and no data payload", async () => {
  const { actions, request } = setup(); await actions.load("item"); expect(actions.getSnapshot().review).not.toBeNull();
  expect(request.mock.calls[0][0]).toContain("healthRevision=absent&requisitionRevision=1"); expect(request.mock.calls[0][1]).toEqual({ cache: "no-store" });
});
it.each(["health", "draft"] as const)("blocks %s loading, dirty, saving and conflict states", async page => {
  for (const patch of [{ loaded: false }, { dirty: true }, { busy: true }, { blocked: true }]) {
    const state = setup(); Object.assign(state[page], patch); await state.actions.load("item"); expect(state.request).not.toHaveBeenCalled();
  }
});
it("blocks incomplete list and missing draft controllers", async () => {
  const { actions, request } = setup(); actions.attach("list", () => ({ loaded: true, busy: false, dirty: false, blocked: false, items: ["item", "other"] }));
  await actions.load("item"); expect(request).not.toHaveBeenCalled();
});
it("a source notification invalidates displayed review without clearing edits", async () => {
  const { actions, health } = setup(); let notify = () => {};
  actions.attach("health", () => health, fn => { notify = fn; return () => {}; }); await actions.load("item");
  health.dirty = true; notify(); expect(actions.getSnapshot().review).toBeNull(); expect(health.dirty).toBe(true);
});
it.each(["clinic", "unmount"])("ignores late review after %s invalidation", async () => {
  const { actions, request } = setup(); let finish!: (r: Response) => void;
  request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pending = actions.load("item"); actions.invalidate(); finish(new Response("{}")); await pending; expect(actions.getSnapshot().review).toBeNull();
});
it("rejects changed appointment response", async () => {
  const { actions, request } = setup(); request.mockResolvedValueOnce(new Response(JSON.stringify({ appointmentId: "other" })));
  await actions.load("item"); expect(actions.getSnapshot().review).toBeNull(); expect(actions.getSnapshot().error).toContain("Invalid");
});
it("server conflict clears review and requires explicit correction", async () => {
  const { actions, request } = setup(); request.mockResolvedValueOnce(new Response("{}", { status: 409 })); await actions.load("item");
  expect(actions.getSnapshot().error).toContain("reload both pages"); expect(actions.getSnapshot().review).toBeNull(); expect(request).toHaveBeenCalledTimes(1);
});

it("another item's dirty state blocks review and detach invalidates displayed content", async () => {
  const { actions, request } = setup();
  actions.attach("list", () => ({ loaded: true, busy: false, dirty: false, blocked: false, items: ["item", "other"] }));
  const other: ReviewSource = { loaded: true, busy: false, dirty: true, blocked: false, revision: 2 };
  const detach = actions.attach("draft:other", () => other); await actions.load("item"); expect(request).not.toHaveBeenCalled();
  other.dirty = false; await actions.load("item"); expect(actions.getSnapshot().review).not.toBeNull(); detach(); expect(actions.getSnapshot().review).toBeNull();
});
