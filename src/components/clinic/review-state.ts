import type { HealthData } from "@/lib/appointment-health";
export type ReviewSource = { loaded: boolean; busy: boolean; dirty: boolean; blocked: boolean; revision?: string | number | null; items?: string[] };
export type Review = {
  appointmentId: string; orderItemId: string; healthRevision: string | null; requisitionRevision: number;
  patient: { name: string | null }; health: { present: boolean; data: HealthData; bmi: number | null };
  purchase: { packageName: string; includedTests: { name: string }[]; quantity: number; preparationInstructions: string | null };
  clinical: { yourReference?: string | null; urgent?: boolean | null; fields?: Record<string, string> };
  template: { formCode: string; formRevision: string; templateHash: string }; unavailable: string[];
};
export function reviewController(appointmentId: string, request: typeof fetch = fetch) {
  const sources = new Map<string, () => ReviewSource>();
  const listeners = new Set<() => void>();
  let state: { review: Review | null; busy: boolean; error: string; version: number } = { review: null, busy: false, error: "", version: 0 };
  let generation = 0;
  const set = (patch: Partial<typeof state>) => { state = { ...state, ...patch, version: state.version + 1 }; listeners.forEach(fn => fn()); };
  function invalidate() { generation++; set({ review: null, busy: false, error: "" }); }
  function items() { return sources.get("list")?.().items ?? []; }
  function ready(itemId: string) {
    const keys = ["health", "list", ...items().map(id => `draft:${id}`)];
    return items().includes(itemId) && keys.every(key => {
      const source = sources.get(key)?.();
      return !!source && source.loaded && !source.busy && !source.dirty && !source.blocked;
    }) && typeof sources.get(`draft:${itemId}`)?.().revision === "number";
  }
  return {
    getSnapshot: () => state,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    attach: (key: string, read: () => ReviewSource, subscribe?: (fn: () => void) => () => void) => {
      sources.set(key, read); invalidate(); const off = subscribe?.(invalidate);
      return () => { off?.(); if (sources.get(key) === read) sources.delete(key); invalidate(); };
    },
    items, ready, invalidate,
    dirty: () => [...sources.values()].some(read => read().dirty),
    async load(itemId: string) {
      if (state.busy || !ready(itemId)) return;
      const ticket = ++generation;
      const health = sources.get("health")!().revision;
      const revision = sources.get(`draft:${itemId}`)!().revision;
      set({ review: null, busy: true, error: "" });
      let failure = "Review unavailable. Check clinic access and try again.";
      try {
        const query = new URLSearchParams({ healthRevision: health === null ? "absent" : String(health), requisitionRevision: String(revision) });
        const response = await request(`/api/clinic/appointments/${encodeURIComponent(appointmentId)}/items/${encodeURIComponent(itemId)}/review?${query}`, { cache: "no-store" });
        if (ticket !== generation) return;
        if (!response.ok) {
          if (response.status === 409) failure = "Saved information changed or is unavailable. Resolve and reload both pages before review.";
          throw new Error("request");
        }
        const review: Review = await response.json();
        if (ticket !== generation || !ready(itemId)) return;
        if (sources.get("health")!().revision !== health || sources.get(`draft:${itemId}`)!().revision !== revision) {
          failure = "Saved information changed or is unavailable. Resolve and reload both pages before review.";
          throw new Error("source");
        }
        if (review.appointmentId !== appointmentId || review.orderItemId !== itemId || review.healthRevision !== health || review.requisitionRevision !== revision || !review.patient || !review.health || !review.purchase || !review.clinical || !review.template || !Array.isArray(review.unavailable)) {
          failure = "Invalid review response.";
          throw new Error("shape");
        }
        set({ review });
      } catch { if (ticket === generation) set({ error: failure }); }
      finally { if (ticket === generation) set({ busy: false }); }
    },
  };
}
