import { beforeEach, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { DEFAULT_CATALOGUE_VERSION } from './catalogue-readiness';
const m = vi.hoisted(() => ({
  transaction: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  find: vi.fn(),
  labs: vi.fn(),
}));
vi.mock("./prisma", () => ({ prisma: { $transaction: m.transaction } }));
import {
  officialPackageSchema,
  saveOfficialPackage,
  availableCatalogue,
} from "./blood-test-catalogue";
const definition = {
  catalogueSlot: 1,
  name: "TEST ONLY",
  description: "Synthetic unit fixture",
  price: 10000,
  isActive: true,
  labTestIds: ["test"],
};
beforeEach(() => {
  vi.clearAllMocks();
  m.count.mockResolvedValue(1);
  m.find.mockResolvedValue({ catalogueSlot: 1, defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION });
  m.labs.mockResolvedValue([{id:'test',name:'TEST ONLY',code:'FIXTURE',isActive:true}]);
  m.create.mockResolvedValue({ id: "pkg" });
  m.update.mockResolvedValue({ id: "pkg" });
  m.transaction.mockImplementation((fn) =>
    fn({
      labTest: { findMany: m.labs },
      bloodTestPackage: {
        create: m.create,
        update: m.update,
        findFirst: m.find,
      },
    }),
  );
});
it.each([0, 5, 1.5])("rejects invalid catalogue slot %s", (slot) => {
  expect(
    officialPackageSchema.safeParse({ ...definition, catalogueSlot: slot })
      .success,
  ).toBe(false);
});
it("saves an admin-owned shared approved package", async () => {
  await saveOfficialPackage(definition, 'pkg');
  expect(m.find).toHaveBeenCalledWith({where:{
    id:'pkg', catalogueSlot:{in:[1,2,3,4]}, ownerPartnerId:null,
    defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION,
  }});
  expect(m.update).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        ownerPartnerId: null,
        approvalStatus: "APPROVED",
        visibility: "SHARED",
        catalogueSlot: 1,
      }),
    }),
  );
});
it("updates official definition and tests atomically", async () => {
  await saveOfficialPackage(definition, "pkg");
  expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: "Serializable",
  });
  expect(m.update).toHaveBeenCalled();
});
it("does not overwrite a legacy clinic definition", async () => {
  m.find.mockResolvedValue(null);
  await expect(saveOfficialPackage(definition, "legacy")).rejects.toThrow(
    "Official package not found",
  );
});
it("rejects missing or inactive tests", async () => {
  m.labs.mockResolvedValue([{id:'test',name:'TEST ONLY',code:'FIXTURE',isActive:false}]);
  await expect(saveOfficialPackage(definition,'pkg')).rejects.toThrow(
    "Laboratory verification",
  );
  expect(m.create).not.toHaveBeenCalled();
});
it("database slot conflicts are not silently overwritten", async () => {
  m.update.mockRejectedValueOnce(
    new Prisma.PrismaClientKnownRequestError("Unique", {
      code: "P2002",
      clientVersion: "6",
    }),
  );
  await expect(saveOfficialPackage(definition,'pkg')).rejects.toMatchObject({
    code: "P2002",
  });
});
it('refuses manual creation and protects the historical test package', async () => {
  await expect(saveOfficialPackage(definition)).rejects.toThrow('System defaults');
  await expect(saveOfficialPackage(definition,'cmx5ppw7m0001mz2880xkvigk')).rejects.toThrow('Historical');
  expect(m.create).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
});
it('allows edited name, price and workbook labels on an inactive unresolved package', async () => {
  m.labs.mockResolvedValue([]);
  const {labTestIds,...rest}=definition; void labTestIds;
  await saveOfficialPackage({...rest,name:'Admin revised name',price:9876,isActive:false,testLabels:['Glucose']},'pkg');
  expect(m.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({name:'Admin revised name',price:9876,definitionTestLabels:['Glucose'],packageTests:{deleteMany:{},create:[]}})}));
});
it.each([0,-1,1.5,2147483648])('rejects invalid price %s', async price=>{
  await expect(saveOfficialPackage({...definition,price},'pkg')).rejects.toThrow();
  expect(m.update).not.toHaveBeenCalled();
});
it.for([['Blood Group (ABO & Rh)'],['made up test'],['Glucose','Glucose']])('rejects unsafe labels %j', async testLabels=>{
  const {labTestIds,...rest}=definition; void labTestIds;
  await expect(saveOfficialPackage({...rest,isActive:false,testLabels},'pkg')).rejects.toThrow();
  expect(m.update).not.toHaveBeenCalled();
});
it('rejects unknown lab IDs and immutable slot changes', async()=>{
  await expect(saveOfficialPackage({...definition,labTestIds:['missing']},'pkg')).rejects.toThrow('Unknown');
  await expect(saveOfficialPackage({...definition,catalogueSlot:2},'pkg')).rejects.toThrow('slot cannot change');
});
it("customer filter excludes legacy, inactive and unapproved packages", () => {
  expect(availableCatalogue).toEqual({
    catalogueSlot: { in: [1, 2, 3, 4] },
    ownerPartnerId: null,
    defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION,
    isActive: true,
    approvalStatus: "APPROVED",
  });
});
