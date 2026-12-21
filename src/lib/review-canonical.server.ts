import { createHash } from "node:crypto";

// Internal JSON format v1, not a claim of RFC 8785 conformance. Never log input.
// Missing object properties, null, empty strings, empty objects and arrays differ.
export function canonicalReviewJson(value: unknown): string {
  const parents = new Set<object>();
  function encode(input: unknown, depth: number): string {
    if (depth > 64) throw new Error("Unsupported review value");
    if (input === null) return "null";
    if (typeof input === "string" || typeof input === "boolean") return JSON.stringify(input);
    if (typeof input === "number") {
      if (!Number.isFinite(input) || Object.is(input, -0)) throw new Error("Unsupported review number");
      return JSON.stringify(input);
    }
    if (typeof input !== "object" || parents.has(input)) throw new Error("Unsupported review value");
    const array = Array.isArray(input);
    if (!array && Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)
      throw new Error("Unsupported review object");
    if (Object.getOwnPropertySymbols(input).length) throw new Error("Unsupported review keys");
    const keys = Object.getOwnPropertyNames(input).filter(key => !(array && key === "length"));
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key)!;
      if (!descriptor.enumerable || !("value" in descriptor)) throw new Error("Unsupported review property");
    }
    parents.add(input);
    try {
      if (array) {
        if (keys.length !== input.length || keys.some((key, index) => key !== String(index)))
          throw new Error("Unsupported review array");
        return `[${input.map(item => encode(item, depth + 1)).join(",")}]`;
      }
      const object = input as Record<string, unknown>;
      return `{${keys.sort().map(key => `${JSON.stringify(key)}:${encode(object[key], depth + 1)}`).join(",")}}`;
    } finally { parents.delete(input); }
  }
  return encode(value, 0);
}

export function reviewFingerprint(section: string, value: unknown): string {
  return createHash("sha256").update(canonicalReviewJson({
    domain: "firxt-review-fingerprint-v1", section, value,
  }), "utf8").digest("hex");
}
