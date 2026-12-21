import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import { requireAboDecision, WORKBOOK_TESTS, RETIRED_TEST_PACKAGE_ID } from "./approved-blood-test-catalogue";
import { DEFAULT_CATALOGUE_VERSION, excludedTest, resolvePackageTests } from "./catalogue-readiness";

export const officialCatalogue = {
  catalogueSlot: { in: [1, 2, 3, 4] },
  ownerPartnerId: null,
  defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION,
} satisfies Prisma.BloodTestPackageWhereInput;
export const availableCatalogue = {
  ...officialCatalogue,
  isActive: true,
  approvalStatus: "APPROVED" as const,
};
export const eligibleClinic = {
  type: "CLINIC" as const,
  status: "APPROVED" as const,
};
export const packageIncludes = {
  packageTests: {
    orderBy: { sortOrder: "asc" as const },
    include: { labTest: true },
  },
} satisfies Prisma.BloodTestPackageInclude;

export const officialPackageSchema = z
  .object({
    catalogueSlot: z.number().int().min(1).max(4),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(5000),
    price: z.number().int().positive().max(2147483647),
    preparationInstructions: z.string().trim().max(5000).default(""),
    sampleType: z.string().trim().max(100).default(""),
    turnaroundDays: z.number().int().min(1).max(365).nullable().default(null),
    isActive: z.boolean(),
    labTestIds: z
      .array(z.string().min(1))
      .min(1)
      .max(100)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Duplicate laboratory tests",
      ).optional(),
    testLabels: z.array(z.string().min(1).max(200)).min(1).max(100)
      .refine(labels => new Set(labels).size === labels.length, 'Duplicate tests').optional(),
  })
  .strict().refine(data => (data.testLabels !== undefined) !== (data.labTestIds !== undefined), 'Supply exactly one test selection');

export const participationSchema = z
  .object({
    isAvailable: z.boolean(),
  })
  .strict();

export class CatalogueError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export async function saveOfficialPackage(body: unknown, id?: string) {
  const data = officialPackageSchema.parse(body);
  try { requireAboDecision(); } catch (e) { throw new CatalogueError((e as Error).message, 409); }
  if (id === RETIRED_TEST_PACKAGE_ID)
    throw new CatalogueError("Historical test package is protected; use the guarded configuration operation", 409);
  if (!id) throw new CatalogueError("System defaults must be provisioned through the separately approved operation", 409);
  return prisma.$transaction(
    async (tx) => {
      if (id) {
        const existing = await tx.bloodTestPackage.findFirst({
          where: { id, ...officialCatalogue },
        });
        if (!existing)
          throw new CatalogueError("Official package not found", 404);
        if (existing.catalogueSlot !== data.catalogueSlot)
          throw new CatalogueError("The official package slot cannot change");
        if (existing.defaultCatalogueVersion !== DEFAULT_CATALOGUE_VERSION)
          throw new CatalogueError("Historical package is read-only", 409);
      }
      const labs = await tx.labTest.findMany({ orderBy: { id: 'asc' } });
      const selected = data.labTestIds?.map(testId => labs.find(t => t.id === testId));
      if (selected?.some(t => !t)) throw new CatalogueError('Unknown laboratory test');
      const labels = data.testLabels ?? selected?.map(t => {
        if (!t) throw new CatalogueError('Unknown laboratory test');
        return t.name;
      });
      if (!labels?.length) throw new CatalogueError('Supply exactly one nonempty test selection');
      const allowed = new Set([...Object.values(WORKBOOK_TESTS), ...labs.map(t => t.name)]);
      if (new Set(labels).size !== labels.length || labels.some(label => !allowed.has(label) || excludedTest(label)))
        throw new CatalogueError('Invalid, duplicate or excluded test selection');
      const readiness = resolvePackageTests(labels, labs);
      if (data.isActive && !readiness.ready)
        throw new CatalogueError('Laboratory verification required before activation', 409);
      const { labTestIds: ignoredIds, testLabels: ignoredLabels, ...fields } = data;
      void ignoredIds; void ignoredLabels;
      const values = {
        ...fields,
        ownerPartnerId: null,
        approvalStatus: "APPROVED" as const,
        visibility: "SHARED" as const,
        definitionTestLabels: labels,
      };
      const packageTests = {
        create: readiness.resolved.map((lab, sortOrder) => ({
          labTestId: lab.id,
          sortOrder,
        })),
      };
      return tx.bloodTestPackage.update({
            where: { id },
            data: {
              ...values,
              packageTests: { deleteMany: {}, ...packageTests },
            },
            include: packageIncludes,
          });
    },
    { isolationLevel: "Serializable" },
  );
}

export async function setParticipation(
  clinicId: string,
  packageId: string,
  body: unknown,
  actor: { userId: string; role: "PARTNER" | "ADMIN" },
) {
  const data = participationSchema.parse(body);
  if (!actor?.userId || !["PARTNER", "ADMIN"].includes(actor.role))
    throw new CatalogueError("Forbidden", 403);
  return prisma.$transaction(
    async (tx) => {
      const clinic = await tx.partner.findFirst({
        where: {
          id: clinicId,
          ...eligibleClinic,
          ...(actor.role === "PARTNER" ? { userId: actor.userId } : {}),
        },
      });
      if (!clinic) throw new CatalogueError("Approved clinic required", 403);
      const pkg = await tx.bloodTestPackage.findFirst({
        where: { id: packageId, ...officialCatalogue },
      });
      if (!pkg) throw new CatalogueError("Official package not found", 404);
      return tx.clinicPackage.upsert({
        where: { clinicId_packageId: { clinicId, packageId } },
        create: { clinicId, packageId, ...data, priceOverride: null },
        update: { isAvailable: data.isAvailable },
      });
    },
    { isolationLevel: "Serializable" },
  );
}
