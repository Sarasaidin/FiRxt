-- Additive migration: legacy packages and Stripe references are retained.
ALTER TABLE "blood_test_packages" ADD COLUMN "catalogueSlot" INTEGER;
CREATE UNIQUE INDEX "blood_test_packages_catalogueSlot_key" ON "blood_test_packages"("catalogueSlot");
ALTER TABLE "blood_test_packages" ADD CONSTRAINT "official_catalogue_slot_check"
  CHECK ("catalogueSlot" IS NULL OR ("catalogueSlot" BETWEEN 1 AND 4 AND "ownerPartnerId" IS NULL AND "approvalStatus" = 'APPROVED' AND "visibility" = 'SHARED'));

ALTER TABLE "clinic_packages" ADD COLUMN "collectionInstructions" TEXT,
  ADD COLUMN "appointmentInformation" TEXT;
ALTER TABLE "orders" ADD COLUMN "paymentProvider" TEXT,
  ADD COLUMN "providerTransactionId" TEXT;
UPDATE "orders" SET "paymentProvider" = 'STRIPE'
  WHERE "stripeSessionId" IS NOT NULL OR "stripePaymentIntentId" IS NOT NULL;
CREATE UNIQUE INDEX "orders_paymentProvider_providerTransactionId_key"
  ON "orders"("paymentProvider", "providerTransactionId");

CREATE TABLE "payment_attempts" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "orderId" TEXT,
  "provider" TEXT NOT NULL DEFAULT 'AMBANK',
  "idempotencyKey" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'MYR',
  "providerTransactionId" TEXT,
  "failureCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_attempts_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "payment_attempts_status_check" CHECK ("status" IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'UNSUPPORTED', 'REFUNDED')),
  CONSTRAINT "payment_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_attempts_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payment_attempts_userId_idempotencyKey_key" ON "payment_attempts"("userId", "idempotencyKey");
CREATE UNIQUE INDEX "payment_attempts_provider_providerTransactionId_key" ON "payment_attempts"("provider", "providerTransactionId");
CREATE INDEX "payment_attempts_orderId_idx" ON "payment_attempts"("orderId");
