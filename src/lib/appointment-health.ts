import { z } from "zod";

export const healthOptions = {
  gender: ["Female", "Male", "Other", "Prefer not to say"],
  smokingStatus: ["Never", "Former", "Current", "Prefer not to say"],
  alcoholConsumption: ["None", "Former", "Current", "Prefer not to say"],
  maritalStatus: ["Single", "Married", "Separated", "Divorced", "Widowed", "Other", "Prefer not to say"],
  workingStatus: ["Employed", "Self-employed", "Unemployed", "Student", "Retired", "Other", "Prefer not to say"],
  race: ["Malay", "Chinese", "Indian", "Indigenous", "Other", "Prefer not to say"],
} as const;
const measurement = z.number().finite().positive().max(1000).nullable().optional();
const choice = (values: readonly string[]) => z.string().refine(v => values.includes(v), "Choose a listed option").nullable().optional();
export const healthSchema = z.object({
  weight: measurement, height: measurement,
  systolic: z.number().int().positive().max(500).nullable().optional(),
  diastolic: z.number().int().positive().max(500).nullable().optional(),
  healthConditions: z.string().trim().max(5000).nullable().optional(),
  gender: choice(healthOptions.gender),
  smokingStatus: choice(healthOptions.smokingStatus),
  alcoholConsumption: choice(healthOptions.alcoholConsumption),
  maritalStatus: choice(healthOptions.maritalStatus),
  workingStatus: choice(healthOptions.workingStatus),
  race: choice(healthOptions.race),
}).strict();
export type HealthData = z.infer<typeof healthSchema>;
export function calculateBmi(weight?: number | null, height?: number | null): number | null {
  if (!weight || !height || !Number.isFinite(weight) || !Number.isFinite(height) || weight <= 0 || height <= 0) return null;
  const bmi = weight / ((height / 100) ** 2);
  return Number.isFinite(bmi) && Number.isFinite(bmi * 100) ? Math.round(bmi * 100) / 100 : null;
}

// Millisecond ISO timestamp backed by the existing persisted updatedAt column.
// null is an explicit assertion that no health record existed at read time.
export const healthRevisionSchema = z.string().datetime().refine(
  value => Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value,
  "Use the health revision returned by the server",
).nullable();
export const healthPatchSchema = z.object({
  expectedRevision: healthRevisionSchema,
  data: healthSchema,
}).strict();
export function nextHealthTimestamp(previous?: Date | null, now = Date.now()): Date {
  return new Date(Math.max(now, previous ? previous.getTime() + 1 : now));
}

export const healthLabels: Record<keyof HealthData, string> = { weight: "Weight (kg)", height: "Height (cm)", gender: "Gender", systolic: "Systolic Blood Pressure (mmHg)", diastolic: "Diastolic Blood Pressure (mmHg)", healthConditions: "Health Conditions (if any)", smokingStatus: "Smoking Status", alcoholConsumption: "Alcohol Consumption", maritalStatus: "Marital Status", workingStatus: "Working Status", race: "Race" };
