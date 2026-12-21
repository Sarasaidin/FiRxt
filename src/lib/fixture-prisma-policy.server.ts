import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma } from "@prisma/client";
import { ordinaryOrder, ordinaryUser, rejectFixtureInput, HEALTH_FIXTURE as F } from "./local-health-fixture";
import { requireLocalFixture } from "./local-health-fixture-runtime.server";

// The Prisma client survives Next development module reloads. Its query policy
// and newly loaded clinic routes must share the same async-context store.
// Store identity is global; permission remains request-local via run(), never
// a process-wide enabled boolean.
const scopeGlobal = globalThis as typeof globalThis & {
  frpe04ClinicScopeV1?: AsyncLocalStorage<boolean>;
};
const clinicScope = scopeGlobal.frpe04ClinicScopeV1 ??= new AsyncLocalStorage<boolean>();
/** Only clinic list/detail/health consumers may enter this scope after authorization. */
export function withLocalFixtureClinic<T>(work: () => Promise<T>) {
  requireLocalFixture();
  return clinicScope.run(true, work);
}
type Obj = Record<string, any>;
function copyArgs(value: any): any {
  if (Array.isArray(value)) return value.map(copyArgs);
  if (value && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([k,v]) => [k,copyArgs(v)]));
  return value;
}
const models = new Map(Prisma.dmmf.datamodel.models.map(m => [m.name, m]));
export function fixtureReadScope(model: string): Obj | undefined {
  switch (model) {
    case "User": return ordinaryUser();
    case "Order": return ordinaryOrder();
    case "OrderItem": case "OrderStatusHistory": case "ClinicVisit": return { order: ordinaryOrder() };
    case "ClinicVisitHealthRecord": return { visit: { order: ordinaryOrder() } };
    case "PaymentAttempt": return { AND: [{ user: ordinaryUser() }, { OR: [{ orderId: null }, { order: ordinaryOrder() }] }] };
  }
}
// Keep unique selectors at the top level (Prisma WhereUniqueInput requires this).
// AND accepts an object or an array of objects, never an array as an element.
function andWhere(args: Obj, scope: Obj) {
  const where = args.where ?? {};
  const existing = where.AND === undefined ? [] : Array.isArray(where.AND) ? where.AND : [where.AND];
  args.where = { ...where, AND: [...existing, scope] };
}

function walkWhere(name: string, where: Obj) {
  for (const key of ["AND", "OR", "NOT"]) {
    const value = where[key];
    if (value) (Array.isArray(value) ? value : [value]).forEach(child => walkWhere(name, child));
  }
  for (const field of models.get(name)?.fields ?? []) {
    const relation = where[field.name];
    if (field.kind !== "object" || !relation || typeof relation !== "object") continue;
    if (!field.isList) {
      if ("is" in relation || "isNot" in relation) {
        for (const key of ["is", "isNot"]) if (relation[key]) walkWhere(field.type, relation[key]);
      } else walkWhere(field.type, relation);
      continue;
    }
    for (const op of ["some", "none", "every"]) {
      const child = relation[op];
      if (!child) continue;
      // Transform caller predicates before adding our scope; do not revisit it.
      walkWhere(field.type, child);
      const scope = fixtureReadScope(field.type);
      if (!scope) continue;
      if (op === "every") relation[op] = { OR: [{ NOT: scope }, child] };
      else {
        const nested = { where: child };
        andWhere(nested, scope);
        relation[op] = nested.where;
      }
    }
  }
}
/** Includes filtered relation counts; DMMF keeps the traversal tied to schema relations. */
export function filterFixtureReads(model: string, args: Obj): Obj {
  const scope = fixtureReadScope(model);
  if (scope) andWhere(args, scope);
  for (const mode of ["select", "include"]) {
    const fields = args[mode];
    if (!fields || typeof fields !== "object") continue;
    if (fields._count === true) {
      fields._count = { select: Object.fromEntries((models.get(model)?.fields ?? []).filter(f => f.kind === "object" && f.isList).map(f => [f.name, true])) };
    }
    for (const f of models.get(model)?.fields ?? []) {
      if (f.kind !== "object") continue;
      if (fields[f.name]) {
        const nested = fields[f.name] === true ? {} : fields[f.name];
        if (f.isList) filterFixtureReads(f.type, nested);
        else { // Required to-one relations are protected by the parent predicates and SQL invariants.
          const child = { ...nested }; delete child.where;
          if (child.select || child.include) filterFixtureReads(f.type, child);
          delete child.where; Object.assign(nested, child);
        }
        if (Object.keys(nested).length) fields[f.name] = nested;
      }
      const counts = fields._count?.select;
      if (counts?.[f.name] && f.isList) {
        const count = counts[f.name] === true ? {} : counts[f.name];
        if (count.where) walkWhere(f.type, count.where);
        const childScope = fixtureReadScope(f.type);
        if (childScope) andWhere(count, childScope);
        counts[f.name] = Object.keys(count).length ? count : true;
      }
    }
  }
  if (args.where) walkWhere(model, args.where);
  return args;
}
export function fixtureMiddleware(physicalReads = false) {
  return async (params: { model?: string; action: string; args: Obj }, next: (params: { model?: string; action: string; args: Obj }) => Promise<unknown>) => {
    params = { ...params, args: copyArgs(params.args ?? {}) };
    const clinic = clinicScope.getStore();
    const read = /^(find|count|aggregate|groupBy)/.test(params.action);
    if (params.model && !clinic) {
      if (!read) rejectFixtureInput(params.args);
      if (!physicalReads && (read || ["update", "updateMany", "delete", "deleteMany", "upsert"].includes(params.action))) {
        params.args ??= {};
        if (read) filterFixtureReads(params.model, params.args);
        else {
          if (params.args.where) walkWhere(params.model, params.args.where);
          const scope = fixtureReadScope(params.model); if (scope) andWhere(params.args, scope);
        }
      }
    }
    // The scope never permits fixture visit mutation; only the existing health writer.
    if (clinic && !read && params.model !== "ClinicVisitHealthRecord") rejectFixtureInput(params.args);
    if (clinic && !read && params.model === "ClinicVisitHealthRecord" && params.args?.data?.visitId && params.args.data.visitId !== F.visit) {
      // Ordinary health saves remain governed by the original authorization/validation.
      rejectFixtureInput(params.args);
    }
    return next(params);
  };
}
