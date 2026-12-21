import { HealthData, healthRevisionSchema, healthSchema } from "@/lib/appointment-health";
import type { Appointment } from "./appointments";

type State = {
  appointment: Appointment | null; health: HealthData; dirty: HealthData;
  revision: string | null; busy: boolean; stale: boolean; error: string; message: string;
};
export function healthController(id: string, request: typeof fetch = fetch) {
  let state: State = { appointment: null, health: {}, dirty: {}, revision: null, busy: false, stale: false, error: "", message: "" };
  let generation = 0;
  const listeners = new Set<() => void>();
  const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
  async function run(save: boolean) {
    if (state.busy || (save && (!state.appointment || state.stale))) return;
    const ticket = ++generation;
    set({ busy: true, error: "", message: "" });
    let failure = "Unable to load or save health information. Your unsaved edits are retained.";
    try {
      const response = await request(`/api/clinic/appointments/${id}`, {
        method: save ? "PATCH" : "GET", cache: "no-store",
        ...(save ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedRevision: state.revision, data: state.dirty }) } : {}),
      });
      if (ticket !== generation) return;
      if (response.status === 409) {
        set({ stale: true, error: "Health information changed in another session. Your unsaved edits are retained. Reload and review before saving." });
        return;
      }
      if ([401, 403, 404].includes(response.status)) {
        set({ appointment: null, health: {}, dirty: {}, revision: null });
        failure = "Appointment access is unavailable. Reload after checking your clinic selection.";
        throw new Error("access");
      }
      if (!response.ok) throw new Error("Unable to load or save health information. Your unsaved edits are retained.");
      const body = await response.json();
      if (ticket !== generation) return;
      const health = healthSchema.parse(body.health);
      const revision = healthRevisionSchema.parse(body.healthRevision);
      set({ health, revision, dirty: {}, stale: false, message: save ? "Health information saved." : "", ...(!save ? { appointment: body.appointment } : {}) });
    } catch {
      if (ticket === generation) set({ error: failure });
    } finally { if (ticket === generation) set({ busy: false }); }
  }
  return {
    getSnapshot: () => state,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    change: (key: keyof HealthData, value: string | number | null) => {
      if (!state.busy) set({ health: { ...state.health, [key]: value }, dirty: { ...state.dirty, [key]: value }, message: "" });
    },
    save: () => run(true),
    // Caller must explicitly confirm discarding dirty values. Failed reload retains them.
    reload: (discardConfirmed = false) => {
      if (Object.keys(state.dirty).length && !discardConfirmed) return Promise.resolve();
      return run(false);
    },
    cancel: () => { generation++; set({ busy: false }); },
  };
}
