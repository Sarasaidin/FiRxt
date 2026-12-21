-- Fail safely if existing defaults conflict; do not silently choose for customers.
CREATE UNIQUE INDEX "addresses_one_default_per_user" ON "addresses" ("userId") WHERE "isDefault" = true;
ALTER TABLE "orders" ADD COLUMN "addressSnapshot" JSONB;
UPDATE "orders" o SET "addressSnapshot" = jsonb_build_object(
  'line1', a."line1", 'line2', a."line2", 'city', a."city", 'state', a."state",
  'postcode', a."postcode", 'country', a."country")
FROM "addresses" a WHERE o."addressId" = a.id;

-- Capture at order creation regardless of which existing order writer is used.
CREATE FUNCTION firxt_order_address_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."addressSnapshot" IS NOT NULL THEN
    NEW."addressSnapshot" := OLD."addressSnapshot";
  ELSIF NEW."addressId" IS NOT NULL THEN
    SELECT jsonb_build_object('line1', a."line1", 'line2', a."line2", 'city', a."city",
      'state', a."state", 'postcode', a."postcode", 'country', a."country")
    INTO NEW."addressSnapshot" FROM "addresses" a WHERE a.id = NEW."addressId" FOR SHARE;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "orders_preserve_address_snapshot" BEFORE INSERT OR UPDATE ON "orders"
FOR EACH ROW EXECUTE FUNCTION firxt_order_address_snapshot();
