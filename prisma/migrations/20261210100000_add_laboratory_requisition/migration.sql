-- CreateEnum
CREATE TYPE "LaboratoryRequisitionStatus" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateTable
CREATE TABLE "laboratory_requisitions" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "formCode" TEXT NOT NULL,
    "formRevision" TEXT NOT NULL,
    "templateHash" TEXT NOT NULL,
    "status" "LaboratoryRequisitionStatus" NOT NULL DEFAULT 'DRAFT',
    "data" JSONB NOT NULL DEFAULT '{}',
    "submittedSnapshot" JSONB,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "submittedById" TEXT,

    CONSTRAINT "laboratory_requisitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "laboratory_requisitions_orderItemId_key" ON "laboratory_requisitions"("orderItemId");

-- CreateIndex
CREATE INDEX "laboratory_requisitions_status_createdAt_idx" ON "laboratory_requisitions"("status", "createdAt");

-- CreateIndex
CREATE INDEX "laboratory_requisitions_createdById_idx" ON "laboratory_requisitions"("createdById");

-- CreateIndex
CREATE INDEX "laboratory_requisitions_updatedById_idx" ON "laboratory_requisitions"("updatedById");

-- CreateIndex
CREATE INDEX "laboratory_requisitions_submittedById_idx" ON "laboratory_requisitions"("submittedById");

-- AddForeignKey
ALTER TABLE "laboratory_requisitions" ADD CONSTRAINT "laboratory_requisitions_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "laboratory_requisitions" ADD CONSTRAINT "laboratory_requisitions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "laboratory_requisitions" ADD CONSTRAINT "laboratory_requisitions_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "laboratory_requisitions" ADD CONSTRAINT "laboratory_requisitions_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Additional integrity rules not expressible in Prisma schema syntax.
ALTER TABLE "laboratory_requisitions"
    ADD CONSTRAINT "laboratory_requisitions_revision_check" CHECK ("revision" >= 1),
    ADD CONSTRAINT "laboratory_requisitions_template_check" CHECK (
        length(btrim("formCode")) > 0 AND length(btrim("formRevision")) > 0
        AND length(btrim("templateHash")) > 0
    ),
    ADD CONSTRAINT "laboratory_requisitions_data_check" CHECK (jsonb_typeof("data") = 'object'),
    ADD CONSTRAINT "laboratory_requisitions_submission_check" CHECK (
        ("status" = 'DRAFT' AND "submittedSnapshot" IS NULL
            AND "submittedAt" IS NULL AND "submittedById" IS NULL)
        OR
        ("status" = 'SUBMITTED' AND "submittedSnapshot" IS NOT NULL
            AND jsonb_typeof("submittedSnapshot") = 'object'
            AND "submittedSnapshot" <> '{}'::jsonb
            AND "submittedAt" IS NOT NULL AND "submittedById" IS NOT NULL)
    );

-- Retain every requisition once created. No correction/reopening/deletion
-- workflow is authorized in Phase 1. This function never changes other tables.
CREATE FUNCTION "guard_laboratory_requisition_history"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Laboratory requisition history cannot be deleted'
            USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW."status" <> 'DRAFT' OR NEW."revision" <> 1 THEN
            RAISE EXCEPTION 'Requisitions must start as DRAFT at revision 1'
                USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;

    IF OLD."status" = 'SUBMITTED' THEN
        RAISE EXCEPTION 'Submitted laboratory requisitions are immutable'
            USING ERRCODE = '23514';
    END IF;
    IF NEW."id" IS DISTINCT FROM OLD."id"
        OR NEW."orderItemId" IS DISTINCT FROM OLD."orderItemId"
        OR NEW."createdById" IS DISTINCT FROM OLD."createdById"
        OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
        RAISE EXCEPTION 'Requisition identity and creation audit cannot change'
            USING ERRCODE = '23514';
    END IF;
    IF NEW."formCode" IS DISTINCT FROM OLD."formCode"
        OR NEW."formRevision" IS DISTINCT FROM OLD."formRevision"
        OR NEW."templateHash" IS DISTINCT FROM OLD."templateHash" THEN
        RAISE EXCEPTION 'Requisition form and template identity cannot change'
            USING ERRCODE = '23514';
    END IF;
    -- The application must compare the expected revision in its UPDATE predicate.
    -- This checks the increment only, including the DRAFT -> SUBMITTED update.
    -- Leave updatedAt to Prisma @updatedAt; do not assign or freeze it here.
    IF NEW."revision" <> OLD."revision" + 1 THEN
        RAISE EXCEPTION 'Requisition updates must increment revision by one'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "laboratory_requisitions_history_guard"
BEFORE INSERT OR UPDATE OR DELETE ON "laboratory_requisitions"
FOR EACH ROW EXECUTE FUNCTION "guard_laboratory_requisition_history"();

