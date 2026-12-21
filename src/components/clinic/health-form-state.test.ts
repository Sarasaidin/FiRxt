import { expect, it, vi } from "vitest";
import { healthController } from "./health-form-state";
import { nextHealthTimestamp } from "@/lib/appointment-health";
const token = "2026-12-15T00:00:00.000Z";
const response = (status = 200, health = { weight: 70 }, healthRevision: string | null = token) => new Response(JSON.stringify({ appointment: { id: "visit" }, health, healthRevision }), { status });
function setup() { const request = vi.fn<typeof fetch>().mockImplementation(async () => response()); return { request, actions: healthController("visit", request) }; }
it.each(["network", "schema", "json"])("sanitizes %s errors while preserving edits", async kind => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", 80);
  if (kind === "network") request.mockRejectedValueOnce(new Error("PRIVATE patient and transport detail"));
  else if (kind === "schema") request.mockResolvedValueOnce(new Response(JSON.stringify({ health: { gender: "PRIVATE" }, healthRevision: token })));
  else request.mockResolvedValueOnce(new Response("PRIVATE invalid JSON"));
  await actions.save();
  expect(actions.getSnapshot().error).toBe("Unable to load or save health information. Your unsaved edits are retained.");
  expect(actions.getSnapshot().dirty).toEqual({ weight: 80 });
});
it("late parsed health cannot replace a newer reload", async () => {
  const { request, actions } = setup();
  const old = response();
  let finish!: (value: unknown) => void;
  let started!: () => void;
  const parsing = new Promise<void>(resolve => { started = resolve; });
  vi.spyOn(old, "json").mockImplementation(() => { started(); return new Promise(resolve => { finish = resolve; }); });
  request.mockResolvedValueOnce(old);
  const pending = actions.reload(); await parsing; actions.cancel();
  request.mockResolvedValueOnce(response(200, { weight: 90 }, "2026-12-15T00:00:00.001Z"));
  await actions.reload(); finish({ health: { weight: 70 }, healthRevision: token }); await pending;
  expect(actions.getSnapshot().health).toEqual({ weight: 90 });
  expect(actions.getSnapshot().revision).toBe("2026-12-15T00:00:00.001Z");
});
it("sends the last token and only dirty fields including null", async () => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", null); await actions.save();
  expect(JSON.parse(request.mock.calls[1][1]?.body as string)).toEqual({ expectedRevision: token, data: { weight: null } });
  expect(actions.getSnapshot().dirty).toEqual({});
});
it("retains edits on 409, blocks retry, and requires explicit discard to reload", async () => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", 80);
  request.mockResolvedValueOnce(response(409)); await actions.save(); await actions.save(); await actions.reload();
  expect(request).toHaveBeenCalledTimes(2); expect(actions.getSnapshot()).toMatchObject({ stale: true, dirty: { weight: 80 }, health: { weight: 80 } });
  await actions.reload(true); expect(actions.getSnapshot()).toMatchObject({ stale: false, dirty: {}, health: { weight: 70 } });
});
it("failed reload retains unsaved edits and conflict state", async () => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", 80);
  request.mockResolvedValueOnce(response(409)); await actions.save(); request.mockResolvedValueOnce(response(500)); await actions.reload(true);
  expect(actions.getSnapshot()).toMatchObject({ stale: true, dirty: { weight: 80 } });
});
it("blocks duplicate saves synchronously", async () => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", 80);
  let finish!: (r: Response) => void; request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pending = actions.save(); await actions.save(); expect(request).toHaveBeenCalledTimes(2);
  finish(response()); await pending;
});
it("ignores a late save after unmount", async () => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", 80);
  let finish!: (r: Response) => void; request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pending = actions.save(); actions.cancel(); finish(response()); await pending;
  expect(actions.getSnapshot().dirty).toEqual({ weight: 80 });
});
it("first save sends null and successful save adopts the new token", async () => {
  const { request, actions } = setup(); request.mockResolvedValueOnce(response(200, { weight: 70 }, null)); await actions.reload();
  actions.change("weight", 80); await actions.save();
  expect(JSON.parse(request.mock.calls[1][1]?.body as string).expectedRevision).toBeNull();
  expect(actions.getSnapshot().revision).toBe(token);
});
it("network failure keeps dirty data without retry", async () => {
  const { request, actions } = setup(); await actions.reload(); actions.change("weight", 80); request.mockRejectedValueOnce(new Error("offline")); await actions.save();
  expect(actions.getSnapshot().dirty).toEqual({ weight: 80 }); expect(request).toHaveBeenCalledTimes(2);
});
it("timestamps advance for same-millisecond writes and clock rollback", () => {
  const previous = new Date(token);
  expect(nextHealthTimestamp(previous, previous.getTime()).getTime()).toBe(previous.getTime() + 1);
  expect(nextHealthTimestamp(previous, 0).getTime()).toBe(previous.getTime() + 1);
});
