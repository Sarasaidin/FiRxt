import { previewInventory, validatePreview, type PreviewDraft } from "./gnosis-page2-preview";

export type SyntheticRevision = { schema: 1; synthetic: true; source: string; revision: number; values: PreviewDraft };
export function checkedRevision(value: unknown): SyntheticRevision {
  const r = value as SyntheticRevision;
  if (!r || Object.keys(r).sort().join() !== "revision,schema,source,synthetic,values" || r.schema !== 1 || r.synthetic !== true || r.source !== previewInventory.sha256 || !Number.isSafeInteger(r.revision) || r.revision < 1 || Object.keys(validatePreview(r.values)).length) throw new Error("Invalid synthetic draft version or contents.");
  return r;
}
export function nextRevision(history: unknown[], expected: number, values: PreviewDraft): SyntheticRevision {
  history.forEach((r, i) => { if (checkedRevision(r).revision !== i + 1) throw new Error("Invalid synthetic draft history."); });
  if (expected !== history.length) throw new Error("Draft changed in another tab. Reopen latest before saving; your edits are retained.");
  return checkedRevision({ schema: 1, synthetic: true, source: previewInventory.sha256, revision: expected + 1, values: { ...values } });
}

// One synthetic workspace, append-only revisions. Never imported by application routes.
// IndexedDB serializes readwrite transactions across tabs: head check + add are atomic.
export async function syntheticDrafts(save?: { expected: number; values: PreviewDraft }): Promise<SyntheticRevision[]> {
  if (location.origin !== "http://127.0.0.1:3198") throw new Error("Synthetic storage requires the isolated loopback preview.");
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("firxt-gnosis-synthetic-preview-v1", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("revisions", { keyPath: "revision" });
    open.onerror = () => reject(new Error("Synthetic storage unavailable. Edits retained."));
    open.onblocked = () => reject(new Error("Synthetic storage blocked by another tab."));
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("revisions", save ? "readwrite" : "readonly");
      const store = tx.objectStore("revisions");
      const request = store.getAll();
      let result: SyntheticRevision[] = []; let failure = "Synthetic storage failed. Edits retained.";
      request.onsuccess = () => {
        try {
          result = request.result.map(checkedRevision);
          result.forEach((r,i) => { if (r.revision !== i+1) throw new Error("Invalid synthetic draft history."); });
          if (save) { const next = nextRevision(result, save.expected, save.values); store.add(next); result.push(next); }
        } catch (error) { failure = error instanceof Error ? error.message : failure; tx.abort(); }
      };
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onabort = () => { db.close(); reject(new Error(failure)); };
      tx.onerror = () => { /* onabort handles failure without returning partial success */ };
    };
  });
}
