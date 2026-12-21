import { z } from "zod";
import { Prisma } from "@prisma/client";
const required = z.string().trim().min(1).max(200);
export const addressFields = z.object({ line1: required,
  line2: z.string().trim().max(200).optional(), city: required, state: required,
  postcode: required, country: required }).strict();
export const addressUpdate = z.union([addressFields, z.object({ isDefault: z.literal(true) }).strict()]);
export async function updateCustomerAddress(tx: Prisma.TransactionClient, userId: string, id: string, body: unknown) {
  const data = addressUpdate.parse(body);
  // Serialize default changes per customer, including concurrent requests.
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  const address = await tx.address.findFirst({ where: { id, userId } });
  if (!address) return null;
  if ("isDefault" in data) {
    await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    return tx.address.update({ where: { id }, data: { isDefault: true } });
  }
  return tx.address.update({ where: { id }, data: { ...data, line2: data.line2 || null, latitude: null, longitude: null } });
}
