import { requireOrdinaryIdentity, FixtureDenied } from "@/lib/local-health-fixture";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireClinic } from "@/lib/catalogue-api";
import { CatalogueError } from "@/lib/blood-test-catalogue";
import { appointmentScope, privateJson } from "@/lib/clinic-appointments";
import { validateHistoricalTests } from "@/lib/laboratory-requisition-snapshot";
import { verifiedGnosisTemplate } from "@/lib/laboratory-requisition-template";
import { prisma } from "@/lib/prisma";
import { readRequisitionDraftData, requisitionPatchSchema } from "@/lib/laboratory-requisition-draft-data";
import { appendDraftVersion } from "@/lib/requisition-versioning";
import { healthSchema, calculateBmi } from "@/lib/appointment-health";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const paramsSchema = z.object({
  id: z.string().min(1).max(128).refine(v => v.trim() === v),
  orderItemId: z.string().min(1).max(128).refine(v => v.trim() === v),
});
const metadata = {
  orderItemId: true, status: true, revision: true, formCode: true,
  formRevision: true, templateHash: true, createdAt: true, updatedAt: true,
} satisfies Prisma.LaboratoryRequisitionSelect;
type Context = { params: Promise<{ id: string; orderItemId: string }> };

async function scopedDraft(tx: Prisma.TransactionClient, clinic: Awaited<ReturnType<typeof requireClinic>>, id: string, orderItemId: string) {
  const approved = await tx.partner.findFirst({ where: {
    id: clinic.id, userId: clinic.authenticatedUserId, type: "CLINIC", status: "APPROVED",
  }, select: { id: true } });
  if (!approved) throw new CatalogueError("Select an approved clinic", 403);
  const visit = await tx.clinicVisit.findFirst({
    where: { id, ...appointmentScope(clinic.id) },
    select: { healthRecord: { select: { data: true, updatedAt: true } }, order: { select: {
      user: { select: { name: true } },
      paymentStatus: true, status: true,
      items: { where: { id: orderItemId, itemType: "BLOOD_TEST_PACKAGE" }, select: {
        laboratoryRequisition: { select: { ...metadata, data: true, updatedById: true } },
      } },
    } } },
  });
  const requisition = visit?.order.items[0]?.laboratoryRequisition;
  if (!visit || !requisition || requisition.orderItemId !== orderItemId)
    throw new CatalogueError("Requisition not found", 404);
  return { requisition, order: visit.order, health: visit.healthRecord };
}
function editableOrder(order: { status: string; paymentStatus: string }) {
  return order.paymentStatus === "PAID" && !["CANCELLED", "REFUNDED", "PENDING_PAYMENT"].includes(order.status);
}
function publicDraft(requisition: Prisma.LaboratoryRequisitionGetPayload<{ select: typeof metadata & { data: true } }>) {
  return {
    orderItemId: requisition.orderItemId, status: requisition.status, revision: requisition.revision,
    formCode: requisition.formCode, formRevision: requisition.formRevision, templateHash: requisition.templateHash,
    createdAt: requisition.createdAt, updatedAt: requisition.updatedAt, data: publicData(requisition.data),
  };
}
function publicData(value: unknown) {
  const data = readRequisitionDraftData(value);
  if (!data) throw new CatalogueError("Unsupported requisition data", 409);
  return { purchase: data.purchase, clinical: data.clinical,
    ...(data.formDataVersion ? { formDataVersion: data.formDataVersion } : {}),
    ...(data.versions ? { versions: data.versions.map(({ revision, recordedAt, kind, clinical }) => ({ revision, recordedAt, kind, clinical })) } : {}) };
}
function draftError(error: unknown) {
  if (error instanceof FixtureDenied) return privateJson({ error: "Non-booking health fixture has no laboratory entitlement." }, 403);
  if (error instanceof CatalogueError) return privateJson({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError) return privateJson({ error: "Invalid requisition request" }, 400);
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
    return privateJson({ error: "Requisition changed concurrently. Reload before editing." }, 409);
  return privateJson({ error: "Unable to load or update requisition." }, 500);
}

export async function GET(request: Request, context: Context) {
  try {
    const clinic = await requireClinic();
    const { id, orderItemId } = paramsSchema.parse(await context.params);
    requireOrdinaryIdentity(id); requireOrdinaryIdentity(orderItemId);
    return await prisma.$transaction(async tx => {
      const { requisition, order, health } = await scopedDraft(tx, clinic, id, orderItemId);
      const data = readRequisitionDraftData(requisition.data);
      if (!data) return privateJson({ error: "Unsupported requisition data" }, 409);
      const document = new URL(request.url).searchParams.get("document") === "1";
      if (document) {
        if (requisition.status !== "DRAFT" || !editableOrder(order)) return privateJson({ error: "Draft document unavailable." }, 409);
        const template = await verifiedGnosisTemplate();
        if (requisition.templateHash !== template.templateHash || requisition.formCode !== template.formCode || requisition.formRevision !== template.formRevision) return privateJson({ error: "Template changed." }, 409);
        const parsed = healthSchema.safeParse(health?.data ?? {});
        if (!parsed.success) return privateJson({ error: "Unsupported health information." }, 409);
        return privateJson({ requisition: publicDraft(requisition), readOnly: false, document: {
          patientName: order.user.name, health: parsed.data, healthRevision: health?.updatedAt.toISOString() ?? null,
          bmi: calculateBmi(parsed.data.weight, parsed.data.height),
        } });
      }
      return privateJson({ requisition: publicDraft(requisition), readOnly: requisition.status !== "DRAFT" || !editableOrder(order) });
    }, { isolationLevel: "Serializable" });
  } catch (error) { return draftError(error); }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const clinic = await requireClinic();
    const { id, orderItemId } = paramsSchema.parse(await context.params);
    requireOrdinaryIdentity(id); requireOrdinaryIdentity(orderItemId);
    const patch = requisitionPatchSchema.parse(await request.json());
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) return privateJson({ error: "Invalid request origin" }, 400);
    return await prisma.$transaction(async tx => {
      const { requisition, order } = await scopedDraft(tx, clinic, id, orderItemId);
      if (requisition.status !== "DRAFT" || requisition.revision !== patch.expectedRevision || !editableOrder(order))
        return privateJson({ error: "Requisition is no longer editable at this revision." }, 409);
      const existing = readRequisitionDraftData(requisition.data);
      if (!existing) return privateJson({ error: "Unsupported requisition data" }, 409);
      let data;
      try { data = appendDraftVersion(existing, patch.data.clinical, requisition, clinic.authenticatedUserId); }
      catch { return privateJson({ error: "Draft history requires review; no changes saved." }, 409); }
      const result = await tx.laboratoryRequisition.updateMany({
        where: { orderItemId, status: "DRAFT", revision: patch.expectedRevision },
        data: { data, revision: { increment: 1 }, updatedById: clinic.authenticatedUserId },
      });
      if (result.count !== 1) return privateJson({ error: "Requisition changed concurrently. Reload before editing." }, 409);
      const saved = await tx.laboratoryRequisition.findUniqueOrThrow({ where: { orderItemId }, select: { ...metadata, data: true } });
      return privateJson({ requisition: publicDraft(saved), readOnly: false });
    }, { isolationLevel: "Serializable" });
  } catch (error) { return draftError(error); }
}

export async function POST(request: Request, context: Context) {
  try {
    let clinic = await requireClinic();
    const { id, orderItemId } = paramsSchema.parse(await context.params);
    requireOrdinaryIdentity(id); requireOrdinaryIdentity(orderItemId);
    z.object({}).strict().parse(await request.json());
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin)
      return privateJson({ error: "Invalid request origin" }, 400);
    const template = await verifiedGnosisTemplate();
    // A unique race is resolved in a NEW transaction; never reuse an aborted one.
    let readOnly = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await prisma.$transaction(async tx => {
          const approved = await tx.partner.findFirst({ where: {
            id: clinic.id, userId: clinic.authenticatedUserId, type: "CLINIC", status: "APPROVED",
          }, select: { id: true } });
          if (!approved) return privateJson({ error: "Select an approved clinic" }, 403);
          const visit = await tx.clinicVisit.findFirst({
            where: { id, ...appointmentScope(clinic.id) },
            select: { order: { select: {
              paymentStatus: true, status: true,
              items: { where: { id: orderItemId, itemType: "BLOOD_TEST_PACKAGE" }, select: {
                id: true, packageNameSnapshot: true, includedTestsSnapshot: true,
                preparationInstructionsSnapshot: true, quantity: true, unitPrice: true, totalPrice: true,
                laboratoryRequisition: { select: metadata },
              } },
            } } },
          });
          const item = visit?.order.items[0];
          if (!visit || !item) return privateJson({ error: "Appointment or item not found" }, 404);
          const order = visit.order;
          if (order.status === "CANCELLED" || order.status === "REFUNDED" || order.paymentStatus === "REFUNDED")
            return privateJson({ error: "Order is cancelled or refunded" }, 409);
          if (order.paymentStatus !== "PAID") return privateJson({ error: "Paid order required" }, 422);
          if (order.status === "PENDING_PAYMENT") return privateJson({ error: "Inconsistent order payment state" }, 409);
          if (item.laboratoryRequisition?.status === "SUBMITTED")
            return privateJson({ error: "Requisition already submitted" }, 409);
          const snapshot = validateHistoricalTests(item.includedTestsSnapshot);
          if (snapshot.status !== "VALID" || !item.packageNameSnapshot?.trim() ||
              !Number.isSafeInteger(item.quantity) || item.quantity < 1 ||
              !Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0 ||
              !Number.isSafeInteger(item.totalPrice) || item.totalPrice < 0)
            return privateJson({ error: "Invalid historical purchase snapshot", blockers: snapshot.blockers }, 422);
          if (item.laboratoryRequisition)
            return privateJson({ requisition: item.laboratoryRequisition }, 200);
          if (readOnly) return privateJson({ error: "Record changed concurrently. Retry the request." }, 409);
          const requisition = await tx.laboratoryRequisition.create({
            data: {
              orderItemId: item.id, ...template, status: "DRAFT", revision: 1,
              createdById: clinic.authenticatedUserId, updatedById: clinic.authenticatedUserId,
              data: { purchase: {
                packageName: item.packageNameSnapshot, quantity: item.quantity,
                unitPrice: item.unitPrice, totalPrice: item.totalPrice,
                preparationInstructions: item.preparationInstructionsSnapshot,
                includedTests: snapshot.tests,
              }, clinical: {} },
            }, select: metadata,
          });
          return privateJson({ requisition }, 201);
        }, { isolationLevel: "Serializable" });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
          if (attempt === 1) return privateJson({ error: "Record changed concurrently. Retry the request." }, 409);
          readOnly = error.code === "P2002";
          clinic = await requireClinic();
          continue;
        }
        throw error;
      }
    }
    return privateJson({ error: "Record changed concurrently. Retry the request." }, 409);
  } catch (error) {
    if (error instanceof FixtureDenied) return privateJson({ error: "Non-booking health fixture has no laboratory entitlement." }, 403);
  if (error instanceof CatalogueError) return privateJson({ error: error.message }, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return privateJson({ error: "Invalid requisition request" }, 400);
    return privateJson({ error: "Unable to create requisition draft." }, 500);
  }
}
