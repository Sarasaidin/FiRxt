-- Nullable for existing accounts and partner registrations.
ALTER TABLE "users" ADD COLUMN "nric" TEXT;

-- PostgreSQL unique indexes allow multiple NULLs for existing accounts.
CREATE UNIQUE INDEX "users_nric_key" ON "users"("nric");
