import { expect, it } from "vitest";
import { blankPreview, previewInventory } from "./gnosis-page2-preview";
import { checkedRevision, nextRevision } from "./gnosis-preview-drafts";

it("creates isolated versioned snapshots and retains previous revisions", () => {
  const values = blankPreview(); const first = nextRevision([], 0, values);
  values.reference = "TEST EDIT";
  const second = nextRevision([first], 1, values);
  expect(first.values.reference).toBe(""); expect(second.values.reference).toBe("TEST EDIT");
  expect(second.revision).toBe(2); expect(second.source).toBe(previewInventory.sha256);
});
it("rejects stale saves rather than overwriting", () => {
  const first = nextRevision([], 0, blankPreview());
  expect(() => nextRevision([first], 0, blankPreview())).toThrow("another tab");
});
it.each(["schema", "synthetic", "source", "revision", "values"])("rejects corrupt %s", key => {
  const first = nextRevision([], 0, blankPreview());
  expect(() => checkedRevision({ ...first, [key]: null })).toThrow();
});
it("rejects unknown claims, broken history, invalid fields and future versions", () => {
  const first = nextRevision([], 0, blankPreview());
  expect(() => checkedRevision({ ...first, patientId: "forbidden" })).toThrow();
  expect(() => checkedRevision({ ...first, schema: 2 })).toThrow();
  expect(() => nextRevision([{ ...first, revision: 2 }], 1, blankPreview())).toThrow();
  expect(() => nextRevision([], 0, { ...blankPreview(), dob: "2026-02-30" })).toThrow();
});
