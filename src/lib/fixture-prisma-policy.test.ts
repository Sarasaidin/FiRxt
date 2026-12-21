import { describe, expect, it } from "vitest";
import { fixtureMiddleware } from "./fixture-prisma-policy.server";
import { HEALTH_FIXTURE as F } from "./local-health-fixture";

async function transform(model: string, action: string, args: any) {
  return fixtureMiddleware()({ model, action, args }, async p => p.args) as Promise<any>;
}
const shapes = [
  undefined, {}, { role: "CUSTOMER" },
  { AND: [{ role: "CUSTOMER" }, { name: { not: null } }] },
  { AND: { role: "CUSTOMER" } }, { AND: [] },
  { AND: [{ AND: [{ role: "CUSTOMER" }, { name: { not: null } }] }] },
  { OR: [{ role: "CUSTOMER" }, { name: "A" }] },
  { NOT: { name: "B" } },
  { AND: [{ role: "CUSTOMER" }], OR: [{ name: "A" }, { name: "B" }], NOT: [{ name: "B" }] },
];
// A small independent scalar/Boolean evaluator checks truth values, not shapes alone.
function matches(row: any, where: any): boolean {
  return Object.entries(where ?? {}).every(([key, value]: [string, any]) => {
    const list = Array.isArray(value) ? value : [value];
    if (key === "AND") return list.every(w => matches(row, w));
    if (key === "OR") return list.some(w => matches(row, w));
    if (key === "NOT") return list.every(w => !matches(row, w));
    if (value && typeof value === "object" && "not" in value) return row[key] !== value.not;
    return row[key] === value;
  });
}
describe("fixture predicate composition", () => {
  it.each(shapes.map((where, i) => [i, where] as const))("preserves Boolean semantics and isolation: %i", async (_i, where) => {
    const args = where === undefined ? {} : { where };
    const original = structuredClone(args);
    const result = await transform("User", "findMany", args);
    expect(args).toEqual(original);
    expect(result.where.AND.every((x: any) => !Array.isArray(x))).toBe(true);
    for (const name of [null, "A", "B"]) for (const role of ["CUSTOMER", "PARTNER"]) {
      const normal = { id: "ordinary", email: "ordinary@example.invalid", localFixtureKey: null, name, role };
      expect(matches(normal, result.where)).toBe(matches(normal, where));
      for (const change of [{ id: F.user }, { email: F.email }, { localFixtureKey: F.key }]) {
        expect(matches({ ...normal, ...change }, result.where)).toBe(false);
      }
    }
  });
  it.each(["findUnique", "findFirst", "aggregate", "count", "groupBy", "update", "updateMany", "delete", "deleteMany", "upsert"])("preserves selectors for %s", async action => {
    const args = { where: { id: "ordinary", AND: [{ name: "A" }, { role: "CUSTOMER" }] } };
    const before = structuredClone(args);
    const result = await transform("User", action, args);
    expect(result.where.id).toBe("ordinary");
    expect(result.where.AND).toHaveLength(3);
    expect(result.where.AND.slice(0, 2)).toEqual(args.where.AND);
    expect(args).toEqual(before);
  });
  it.each(["some", "none", "every"])("recurses through %s and to-one relations", async op => {
    const args = { where: { orders: { [op]: { AND: [{ total: 0 }], user: { is: { orders: { [op]: { total: 1 } } } } } } } };
    const result = await transform("Partner", "findMany", args);
    const text = JSON.stringify(result);
    expect(text.match(/localFixtureKey/g)?.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(args)).not.toContain("localFixtureKey");
    if (op === "every") expect(result.where.orders.every.OR[0]).toHaveProperty("NOT");
  });
  it("composes nested lists and filtered counts without altering caller args", async () => {
    const where = { AND: [{ total: 1 }, { paymentStatus: "PENDING" }] };
    const args = { include: { orders: { where }, _count: { select: { orders: { where } } } } };
    const before = structuredClone(args);
    const result = await transform("Partner", "findMany", args);
    expect(result.include.orders.where.AND).toHaveLength(3);
    expect(result.include._count.select.orders.where.AND).toHaveLength(3);
    expect(args).toEqual(before);
  });
  it("recurses inside filtered counts and conditional mutations", async () => {
    const where = { user: { isNot: { orders: { none: { total: 1 } } } } };
    const count = await transform("Partner", "findMany", { select: { _count: { select: { orders: { where } } } } });
    expect(JSON.stringify(count.select._count.select.orders.where.user)).toContain("localFixtureKey");
    const update = await transform("Order", "updateMany", { where, data: { notes: "test" } });
    expect(JSON.stringify(update.where.user)).toContain("localFixtureKey");
    expect(update.data).toEqual({ notes: "test" });
  });
});
