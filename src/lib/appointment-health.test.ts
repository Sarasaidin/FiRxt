import { expect, it } from "vitest";
import { calculateBmi, healthSchema } from "./appointment-health";
it("calculates BMI and rounds safely", () => { expect(calculateBmi(70, 175)).toBe(22.86); expect(calculateBmi(80, 200)).toBe(20); });
it.each([null, undefined, 0, -1, NaN, Infinity])("handles invalid dimensions %s", value => {
  expect(calculateBmi(70, value)).toBeNull(); expect(calculateBmi(value, 175)).toBeNull();
});
it.each([{ weight: 0 }, { height: -1 }, { weight: "70" }, { systolic: 1.5 }, { bmi: 22 }, { userId: "forged" }, { gender: "unknown invention" }, { healthConditions: "x".repeat(5001) }])("rejects invalid or injected health fields %j", data => { expect(healthSchema.safeParse(data).success).toBe(false); });
it("allows partial records and explicit unknown values", () => { expect(healthSchema.parse({ weight: 70, gender: null })).toEqual({ weight: 70, gender: null }); });
