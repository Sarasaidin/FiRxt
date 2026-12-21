import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  session: vi.fn(),
  context: vi.fn(),
  clinic: vi.fn(),
  pkg: vi.fn(),
  upsert: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: m.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/active-partner", () => ({ getPartnerContext: m.context }));
vi.mock("@/lib/prisma", () => ({
  prisma: { partner: { findFirst: m.clinic }, $transaction: m.transaction },
}));
import { PATCH, DELETE } from "./route";
import { PATCH as adminPATCH } from '@/app/api/admin/blood-test-packages/[id]/clinics/route';
import { DEFAULT_CATALOGUE_VERSION } from '@/lib/catalogue-readiness';
const context = { params: Promise.resolve({ id: "package" }) };
function request(body: unknown) {
  return new Request("http://localhost", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  m.session.mockResolvedValue({ user: { id: "owner", role: "PARTNER" } });
  m.context.mockResolvedValue({ activePartner: { id: "clinic" } });
  m.clinic.mockResolvedValue({ id: "clinic" });
  m.pkg.mockResolvedValue({ id: "package" });
  m.upsert.mockResolvedValue({});
  m.transaction.mockImplementation((fn) =>
    fn({
      partner: { findFirst: m.clinic },
      bloodTestPackage: { findFirst: m.pkg },
      clinicPackage: { upsert: m.upsert },
    }),
  );
});
it.each([true, false])(
  "clinic can set availability to %s",
  async (isAvailable) => {
    expect((await PATCH(request({ isAvailable }), context)).status).toBe(200);
    expect(m.pkg).toHaveBeenCalledWith({where:{id:'package',catalogueSlot:{in:[1,2,3,4]},ownerPartnerId:null,defaultCatalogueVersion:DEFAULT_CATALOGUE_VERSION}});
    expect(m.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          clinicId_packageId: { clinicId: "clinic", packageId: "package" },
        },
        update: { isAvailable },
      }),
    );
  },
);
it.each([
  { price: 1 },
  { name: "Changed" },
  { priceOverride: 1 },
  { clinicId: "other" },
  { labTestIds: ['other'] },
  { testLabels: ['Glucose'] },
  { definitionTestLabels: ['Glucose'] },
  { catalogueSlot: 2 },
  { collectionInstructions: "Changed" },
  { appointmentInformation: "Changed" },
  { description: "Changed" },
  { userId: "other" },
  { role: "ADMIN" },
])("rejects definition/ownership changes %j", async (extra) => {
  expect(
    (await PATCH(request({ isAvailable: true, ...extra }), context)).status,
  ).toBe(400);
  expect(m.upsert).not.toHaveBeenCalled();
  expect(m.transaction).not.toHaveBeenCalled();
});
it('rechecks session ownership and approval inside the serializable transaction', async () => {
  await PATCH(request({isAvailable:true}), context);
  expect(m.clinic).toHaveBeenNthCalledWith(2, {where:{id:'clinic',userId:'owner',type:'CLINIC',status:'APPROVED'}});
  expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), {isolationLevel:'Serializable'});
});
it('refuses when ownership or approval changes after the route check', async () => {
  m.clinic.mockResolvedValueOnce({id:'clinic'}).mockResolvedValueOnce(null);
  expect((await PATCH(request({isAvailable:true}), context)).status).toBe(403);
  expect(m.pkg).not.toHaveBeenCalled();
  expect(m.upsert).not.toHaveBeenCalled();
});
it('cannot update a different clinic selected in context', async () => {
  m.context.mockResolvedValue({activePartner:{id:'other-clinic'}});
  m.clinic.mockImplementation(({where}) => Promise.resolve(where.userId === 'owner' && where.id === 'clinic' ? {id:'clinic'} : null));
  expect((await PATCH(request({isAvailable:true}), context)).status).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
  expect(m.upsert).not.toHaveBeenCalled();
});
it('preserves the explicitly authenticated Admin availability route', async () => {
  m.session.mockResolvedValue({user:{id:'admin',role:'ADMIN'}});
  expect((await adminPATCH(request({clinicId:'clinic',isAvailable:false}),context)).status).toBe(200);
  expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({update:{isAvailable:false}}));
});
it('does not let a Partner use the Admin participation route', async () => {
  expect((await adminPATCH(request({clinicId:'other-clinic',isAvailable:true}),context)).status).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
});
it.each(['collectionInstructions','appointmentInformation'])('rejects removed field %s through Admin participation too',async field=>{
  m.session.mockResolvedValue({user:{id:'admin',role:'ADMIN'}});
  expect((await adminPATCH(request({clinicId:'clinic',isAvailable:true,[field]:'changed'}),context)).status).toBe(400);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("forbids deleting a definition", async () => {
  expect((await DELETE(request({}), context)).status).toBe(403);
});
it("rejects a historical package", async () => {
  m.pkg.mockResolvedValue(null);
  expect((await PATCH(request({ isAvailable: true }), context)).status).toBe(
    404,
  );
});
it("requires an approved owned clinic", async () => {
  m.clinic.mockResolvedValue(null);
  expect((await PATCH(request({ isAvailable: true }), context)).status).toBe(
    403,
  );
});
it.each(['CUSTOMER','ADMIN',null])('denies %s clinic mutations before service transaction',async role=>{
  m.session.mockResolvedValue(role?{user:{id:'other',role}}:null);
  expect([401,403]).toContain((await PATCH(request({isAvailable:true}),context)).status);
  expect(m.transaction).not.toHaveBeenCalled(); expect(m.upsert).not.toHaveBeenCalled();
});
