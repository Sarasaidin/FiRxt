-- PREPARED ONLY: no data provisioning, retirement or activation in this migration.
ALTER TABLE "blood_test_packages"
  ADD COLUMN "definitionTestLabels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "defaultCatalogueVersion" TEXT;
-- Existing package identities, relationships and the four-slot check remain unchanged.
