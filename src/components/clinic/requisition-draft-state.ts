import { requisitionPatchSchema } from "@/lib/laboratory-requisition-draft-data";

export type Clinical = { yourReference?: string | null; urgent?: boolean | null; fields?: Record<string, string> };
export type Purchase = { packageName: string | null; includedTests: { name: string }[];
  quantity: number; unitPrice: number; totalPrice: number; preparationInstructions: string | null };
export type Item = Purchase & { orderItemId: string; canCreate: boolean;
  blockers: { message: string }[]; requisition: { status: string; revision: number } | null };
export type Draft = { status: string; revision: number; formCode: string; formRevision: string;
  data: { purchase: Purchase; clinical: Clinical; versions?: {revision:number; recordedAt:string; kind:string; clinical:Clinical}[] } };
export type DraftState = { busy: boolean; draft: Draft | null; readOnly: boolean;
  dirty: Clinical; error: string; message: string; reloadRequired: boolean };

// One controller per mounted item. No automatic creation, mutation retry or sensitive logging.
export function draftController(appointmentId: string, itemId: string, request: typeof fetch = fetch) {
  const url = `/api/clinic/appointments/${encodeURIComponent(appointmentId)}/items/${encodeURIComponent(itemId)}/requisition`;
  let state: DraftState = { busy: false, draft: null, readOnly: true, dirty: {}, error: "", message: "", reloadRequired: false };
  const listeners = new Set<() => void>();
  let generation = 0;
  let abort: AbortController | undefined;
  function set(patch: Partial<DraftState>) { state = { ...state, ...patch }; listeners.forEach(fn => fn()); }
  async function run(method: "GET" | "POST" | "PATCH") {
    if (state.busy) return;
    if (method === "PATCH" && (!state.draft || state.readOnly || state.reloadRequired)) return;
    const parsed = method === "PATCH" ? requisitionPatchSchema.safeParse({ expectedRevision: state.draft?.revision, data: { clinical: state.dirty } }) : null;
    if (parsed && !parsed.success) { set({ error: "Correct the highlighted field formats before saving." }); return; }
    const token = ++generation;
    abort = new AbortController();
    set({ busy: true, error: "", message: "", ...(method === "GET" ? { readOnly: true } : {}) });
    try {
      const response = await request(url, { method, cache: "no-store", signal: abort.signal,
        ...(method !== "GET" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(method === "POST" ? {} : parsed?.data) } : {}) });
      if (!response.ok) {
        if (token !== generation) return;
        if (response.status === 409) set({ readOnly: true, reloadRequired: true, error: "The draft changed or is no longer editable. Reload before editing again." });
        else set({ readOnly: true, reloadRequired: true, ...([401, 403, 404].includes(response.status) ? { draft: null, dirty: {} } : {}), error: response.status === 422 ? "This purchase is not eligible for draft creation. Reload to check its current state." : "Unable to access or save this requisition. Reload to check access and try again." });
        return;
      }
      // POST returns metadata only. Read the existing/new draft without replacing saved fields.
      const full = method === "POST" ? await request(url, { cache: "no-store", signal: abort.signal }) : response;
      if (!full.ok) throw new Error("load");
      const body = await full.json();
      if (token !== generation) return;
      if (!body.requisition?.data?.purchase || !body.requisition?.data?.clinical) throw new Error("shape");
      set({ draft: body.requisition, readOnly: body.readOnly !== false || body.requisition.status !== "DRAFT",
        dirty: {}, reloadRequired: false, message: method === "PATCH" ? "Draft saved." : "" });
    } catch {
      if (token === generation) set({ readOnly: true, reloadRequired: true, error: "Unable to load or save requisition. Reload before trying again." });
    } finally { if (token === generation) set({ busy: false }); }
  }
  return {
    getSnapshot: () => state,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    load: (discardConfirmed = false) => Object.keys(state.dirty).length && !discardConfirmed ? Promise.resolve() : run("GET"), create: () => run("POST"), save: () => run("PATCH"),
    change: (patch: Clinical) => { if (!state.busy && !state.readOnly && !state.reloadRequired) set({ dirty: { ...state.dirty, ...patch, ...(patch.fields ? { fields: { ...state.dirty.fields, ...patch.fields } } : {}) }, message: "" }); },
    cancel: () => { generation++; abort?.abort(); set({ busy: false }); },
  };
}
