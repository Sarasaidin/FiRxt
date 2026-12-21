import { requireOrdinaryIdentity, rejectFixtureInput } from "@/lib/local-health-fixture";
import { z } from "zod";
import { prisma } from "../prisma";
import { packageReady } from '../catalogue-readiness';
import {
  availableCatalogue,
  eligibleClinic,
  packageIncludes,
  CatalogueError,
} from "../blood-test-catalogue";

export const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(["PHYSICAL", "SERVICE", "BLOOD_TEST_PACKAGE"]),
        quantity: z.number().int().min(1).max(100),
        partnerId: z.string().optional(),
      }).strict(),
    )
    .min(1)
    .max(100),
  addressId: z.string().trim().min(1).max(200).optional(),
  promoCode: z.string().max(100).optional(),
  fulfillmentType: z
    .enum(["HOME_DELIVERY", "IN_STORE_PICKUP", "IN_STORE_VISIT"])
    .optional(),
  appointmentInformation: z.string().trim().max(1000).optional(),
}).strict();
export async function quoteCheckout(body: unknown, userId: string) {
  requireOrdinaryIdentity(userId);
  rejectFixtureInput(body);
  const input = checkoutSchema.parse(body);
  let partnerId = "";
  let inPerson = false;
  const lines: {
    id: string;
    type: string;
    name: string;
    quantity: number;
    unitPrice: number;
    includedTests?: { code: string; name: string }[];
  }[] = [];
  const seen = new Set<string>();
  for (const item of input.items) {
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) throw new CatalogueError("Duplicate cart item");
    seen.add(key);
    let merchant = "";
    if (item.type === "BLOOD_TEST_PACKAGE") {
      if (item.quantity !== 1 || input.items.length !== 1)
        throw new CatalogueError("Book one blood test package at a time");
      const pkg = await prisma.bloodTestPackage.findFirst({
        where: { id: item.id, ...availableCatalogue },
        include: packageIncludes,
      });
      if (!pkg || !item.partnerId)
        throw new CatalogueError("Package unavailable");
      if (!packageReady(pkg)) throw new CatalogueError('Laboratory verification required before booking', 409);
      const offer = await prisma.clinicPackage.findFirst({
        where: {
          packageId: pkg.id,
          clinicId: item.partnerId,
          isAvailable: true,
          clinic: eligibleClinic,
        },
      });
      if (!offer)
        throw new CatalogueError(
          "Clinic does not currently offer this package",
        );
      merchant = offer.clinicId;
      lines.push({
        id: pkg.id,
        type: item.type,
        name: pkg.name,
        quantity: 1,
        unitPrice: pkg.price,
        includedTests: pkg.packageTests.map(({ labTest }) => ({
          code: labTest.code,
          name: labTest.name,
        })),
      });
      inPerson = true;
    } else if (item.type === "PHYSICAL") {
      const product = await prisma.product.findUnique({
        where: { id: item.id },
        include: { partner: true },
      });
      if (
        !product?.isActive ||
        product.partner.status !== "APPROVED" ||
        product.stock < item.quantity
      )
        throw new CatalogueError("Product unavailable or insufficient stock");
      merchant = product.partnerId;
      lines.push({
        id: product.id,
        type: item.type,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      });
    } else {
      const service = await prisma.service.findUnique({
        where: { id: item.id },
        include: { partner: true },
      });
      if (!service?.isActive || service.partner.status !== "APPROVED")
        throw new CatalogueError("Service unavailable");
      merchant = service.partnerId;
      lines.push({
        id: service.id,
        type: item.type,
        name: service.name,
        quantity: item.quantity,
        unitPrice: service.price,
      });
      inPerson = true;
    }
    if (partnerId && partnerId !== merchant)
      throw new CatalogueError("Checkout items from one merchant at a time");
    partnerId = merchant;
  }
  if (inPerson && input.fulfillmentType === "HOME_DELIVERY")
    throw new CatalogueError("Appointments require an in-person visit");
  if (input.addressId) {
    const address = await prisma.address.findFirst({
      where: { id: input.addressId, userId },
    });
    if (!address) throw new CatalogueError("Address not found", 404);
  }
  if (input.fulfillmentType === "HOME_DELIVERY" && !input.addressId)
    throw new CatalogueError("Choose a delivery address");
  const subtotal = lines.reduce(
    (sum, line) => sum + line.unitPrice * line.quantity,
    0,
  );
  let discountAmount = 0;
  if (input.promoCode) {
    if (lines.some((line) => line.type === "BLOOD_TEST_PACKAGE"))
      throw new CatalogueError("Blood test packages use the official price");
    const promotion = await prisma.promotion.findUnique({
      where: { code: input.promoCode },
    });
    const now = new Date();
    if (
      !promotion ||
      promotion.status !== "ACTIVE" ||
      promotion.startDate > now ||
      promotion.endDate < now ||
      (promotion.partnerId && promotion.partnerId !== partnerId) ||
      (promotion.usageLimit !== null &&
        promotion.usageCount >= promotion.usageLimit) ||
      (promotion.minOrderValue !== null && subtotal < promotion.minOrderValue)
    )
      throw new CatalogueError("Promotion is unavailable");
    discountAmount =
      promotion.type === "PERCENTAGE"
        ? Math.floor((subtotal * promotion.discountValue) / 100)
        : promotion.type === "FIXED_AMOUNT"
          ? promotion.discountValue
          : 0;
    discountAmount = Math.min(
      subtotal,
      discountAmount,
      promotion.maxDiscount ?? subtotal,
    );
  }
  const total = subtotal - discountAmount;
  if (!Number.isSafeInteger(total) || total <= 0 || total > 2147483647)
    throw new CatalogueError("Invalid checkout total");
  return {
    partnerId,
    lines,
    subtotal,
    discountAmount,
    total,
    currency: "MYR",
    fulfillmentType: inPerson
      ? "IN_STORE_VISIT"
      : (input.fulfillmentType ?? "IN_STORE_PICKUP"),
    addressId: input.addressId ?? null,
    appointmentInformation: input.appointmentInformation ?? null,
  };
}
