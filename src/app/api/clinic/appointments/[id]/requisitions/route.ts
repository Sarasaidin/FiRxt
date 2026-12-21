import { requireOrdinaryIdentity, FixtureDenied } from "@/lib/local-health-fixture";
import { requireClinic } from "@/lib/catalogue-api";
import { CatalogueError } from "@/lib/blood-test-catalogue";
import { appointmentScope, privateJson } from "@/lib/clinic-appointments";
import { validateHistoricalTests } from "@/lib/laboratory-requisition-snapshot";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const clinic = await requireClinic();
    const { id } = await context.params;
    requireOrdinaryIdentity(id);
    if (typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 128)
      return privateJson({ error: "Invalid appointment ID" }, 400);
    const visit = await prisma.clinicVisit.findFirst({
      where: { id, ...appointmentScope(clinic.id) },
      select: {
        id: true,
        order: { select: { paymentStatus: true, status: true, items: {
          where: { itemType: "BLOOD_TEST_PACKAGE" },
          orderBy: { id: "asc" },
          select: {
            id: true, packageNameSnapshot: true, quantity: true,
            unitPrice: true, totalPrice: true, includedTestsSnapshot: true,
            preparationInstructionsSnapshot: true,
            laboratoryRequisition: { select: {
              status: true, revision: true, createdAt: true,
              updatedAt: true, submittedAt: true,
            } },
          },
        } } },
      },
    });
    if (!visit) return privateJson({ error: "Appointment not found" }, 404);
    return privateJson({
      appointmentId: visit.id,
      items: visit.order.items.map(item => {
        const snapshot = validateHistoricalTests(item.includedTestsSnapshot);
        const packageName = item.packageNameSnapshot?.trim() ? item.packageNameSnapshot : null;
        const requisition = item.laboratoryRequisition;
        return {
          orderItemId: item.id, packageName, quantity: item.quantity,
          canCreate: !requisition && visit.order.paymentStatus === "PAID" &&
            !["PENDING_PAYMENT", "CANCELLED", "REFUNDED"].includes(visit.order.status) &&
            snapshot.status === "VALID" && !!packageName &&
            Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
            Number.isSafeInteger(item.unitPrice) && item.unitPrice >= 0 &&
            Number.isSafeInteger(item.totalPrice) && item.totalPrice >= 0,
          unitPrice: item.unitPrice, totalPrice: item.totalPrice,
          preparationInstructions: item.preparationInstructionsSnapshot,
          includedTests: snapshot.tests, snapshotStatus: snapshot.status,
          blockers: [...snapshot.blockers, ...(!packageName ? [{
            code: "PACKAGE_NAME_MISSING", message: "Historical package name is missing.",
          }] : [])],
          requisition: requisition ? {
            status: requisition.status, revision: requisition.revision,
            createdAt: requisition.createdAt, updatedAt: requisition.updatedAt,
            submittedAt: requisition.submittedAt,
          } : null,
        };
      }),
    });
  } catch (error) {
    if (error instanceof FixtureDenied) return privateJson({ error: "Non-booking health fixture has no laboratory entitlement." }, 403);
  if (error instanceof CatalogueError)
      return privateJson({ error: error.message }, error.status);
    return privateJson({ error: "Unable to retrieve appointment requisitions." }, 500);
  }
}
