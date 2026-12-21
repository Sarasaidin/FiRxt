import { Prisma } from "@prisma/client";
export function OrderAddress({ snapshot }: { snapshot: Prisma.JsonValue | undefined }) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return null;
  return <section className="my-4 rounded border p-4"><h2 className="font-semibold">Delivery address recorded for this order</h2>
    <p>{["line1", "line2", "city", "state", "postcode", "country"].map(key => snapshot[key]).filter(value => typeof value === "string" && value).join(", ")}</p>
  </section>;
}
