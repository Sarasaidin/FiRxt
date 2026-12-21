-- SOURCE ONLY: Phase 8F. Never applied by the fixture runner.
-- Lock order: lifecycle advisory (148807, 804), clinic, package, user, order,
-- then visit. Health uses only the existing visit parent lock, never advisory.
-- No trigger is a security capability against a privileged database operator.
BEGIN;
DO $$ DECLARE t text; collision boolean; BEGIN
 FOR t IN SELECT unnest(ARRAY['users','orders','order_items','clinic_visits','accounts','sessions','addresses','reviews','partners','behavior_logs','payment_attempts','laboratory_requisitions','password_reset_tokens','email_verifications','verification_tokens','order_status_history']) LOOP
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I r WHERE EXISTS (SELECT 1 FROM jsonb_each_text(to_jsonb(r)) e WHERE lower(e.value) = ANY($1)))', t)
    INTO collision USING ARRAY(SELECT lower(x) FROM unnest(ARRAY['local-frpe04-health-v1-patient','local-frpe04-health-v1-order','local-frpe04-health-v1-item','local-frpe04-health-v1-visit','FRPE04_HEALTH_V1','frpe04.test.patient@example.invalid','TEST-ONLY-FRPE04-HEALTH-V1']) x);
  IF t='behavior_logs' AND EXISTS (SELECT 1 FROM behavior_logs WHERE metadata::text LIKE '%local-frpe04-health-v1-%' OR metadata::text LIKE '%FRPE04_HEALTH_V1%' OR lower(metadata::text) LIKE '%frpe04.test.patient@example.invalid%') THEN collision:=true; END IF;
  IF collision THEN RAISE EXCEPTION 'Reserved fixture identity collision'; END IF;
 END LOOP;
END $$;
ALTER TABLE users ADD COLUMN "localFixtureKey" text;
ALTER TABLE orders ADD COLUMN "localFixtureKey" text;
CREATE UNIQUE INDEX "users_localFixtureKey_key" ON users("localFixtureKey");
CREATE UNIQUE INDEX "orders_localFixtureKey_key" ON orders("localFixtureKey");
ALTER TABLE users ADD CONSTRAINT "users_frpe04_v1" CHECK (("localFixtureKey" IS NULL AND id <> 'local-frpe04-health-v1-patient' AND lower(email) <> 'frpe04.test.patient@example.invalid') OR
 ("localFixtureKey" IS NOT DISTINCT FROM 'FRPE04_HEALTH_V1' AND id = 'local-frpe04-health-v1-patient' AND email = 'frpe04.test.patient@example.invalid' AND name IS NOT DISTINCT FROM 'FR-PE04 TEST PATIENT' AND role = 'CUSTOMER' AND nric IS NULL AND phone IS NULL AND "passwordHash" IS NULL AND "emailVerified" IS NULL AND image IS NULL));
ALTER TABLE orders ADD CONSTRAINT "orders_frpe04_v1" CHECK (("localFixtureKey" IS NULL AND id <> 'local-frpe04-health-v1-order' AND "userId" <> 'local-frpe04-health-v1-patient' AND "orderNumber" <> 'TEST-ONLY-FRPE04-HEALTH-V1') OR
 ("localFixtureKey" IS NOT DISTINCT FROM 'FRPE04_HEALTH_V1' AND id = 'local-frpe04-health-v1-order' AND "userId" = 'local-frpe04-health-v1-patient' AND "orderNumber" = 'TEST-ONLY-FRPE04-HEALTH-V1' AND "partnerId" = 'cmx49kp80000omzcgescqvu46' AND status = 'PENDING_PAYMENT' AND "paymentStatus" = 'PENDING' AND "fulfillmentType" IS NOT DISTINCT FROM 'IN_STORE_VISIT' AND "visitAt" IS NOT NULL AND notes IS NOT DISTINCT FROM 'TEST ONLY — FRPE04_HEALTH_V1 — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT' AND subtotal=0 AND total=0 AND "discountAmount"=0 AND "deliveryFee"=0 AND tax=0 AND "addressId" IS NULL AND "addressSnapshot" IS NULL AND "promotionId" IS NULL AND "pickupAt" IS NULL AND "stripePaymentIntentId" IS NULL AND "stripeSessionId" IS NULL AND "paymentProvider" IS NULL AND "providerTransactionId" IS NULL));
ALTER TABLE order_items ADD CONSTRAINT "order_items_frpe04_v1" CHECK ((id <> 'local-frpe04-health-v1-item' AND "orderId" <> 'local-frpe04-health-v1-order') OR
 (id='local-frpe04-health-v1-item' AND "orderId"='local-frpe04-health-v1-order' AND "itemType"='BLOOD_TEST_PACKAGE' AND "bloodTestPackageId" IS NOT DISTINCT FROM 'cmx4a4qxg0005mzp0ghrchss8' AND quantity=1 AND "unitPrice"=0 AND "totalPrice"=0 AND "productId" IS NULL AND "serviceId" IS NULL AND "packageNameSnapshot" IS NULL AND "includedTestsSnapshot" IS NULL AND "preparationInstructionsSnapshot" IS NULL));
ALTER TABLE clinic_visits ADD CONSTRAINT "clinic_visits_frpe04_v1" CHECK ((id <> 'local-frpe04-health-v1-visit' AND "orderId" <> 'local-frpe04-health-v1-order' AND "visitNumber" <> 'TEST-ONLY-FRPE04-HEALTH-V1') OR
 (id='local-frpe04-health-v1-visit' AND "orderId"='local-frpe04-health-v1-order' AND "visitNumber"='TEST-ONLY-FRPE04-HEALTH-V1' AND status='REGISTERED' AND notes IS NOT DISTINCT FROM 'TEST ONLY — FRPE04_HEALTH_V1 — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT' AND "checkedInAt" IS NULL AND "sampleCollectedAt" IS NULL AND "sampleSentToLabAt" IS NULL AND "labReportReceivedAt" IS NULL AND "aiReportReadyAt" IS NULL AND "consultationCompletedAt" IS NULL));

CREATE FUNCTION frpe04_contains_reserved(j jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT EXISTS (SELECT 1 FROM jsonb_each_text(j) e WHERE lower(e.value) = ANY(ARRAY(SELECT lower(x) FROM unnest(ARRAY['local-frpe04-health-v1-patient','local-frpe04-health-v1-order','local-frpe04-health-v1-item','local-frpe04-health-v1-visit','FRPE04_HEALTH_V1','frpe04.test.patient@example.invalid','TEST-ONLY-FRPE04-HEALTH-V1']) x)))
 OR (j->>'localFixtureKey') IS NOT NULL
$$;
CREATE FUNCTION frpe04_guard_v1() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE oldj jsonb; newj jsonb; touched boolean; BEGIN
 oldj := CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
 newj := CASE WHEN TG_OP='DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
 touched := frpe04_contains_reserved(oldj) OR frpe04_contains_reserved(newj);
 -- Behavior metadata is not an authorized place to hide synthetic identity.
 IF TG_TABLE_NAME='behavior_logs' AND (oldj::text LIKE '%local-frpe04-health-v1-%' OR newj::text LIKE '%local-frpe04-health-v1-%' OR newj::text LIKE '%FRPE04_HEALTH_V1%' OR oldj::text LIKE '%FRPE04_HEALTH_V1%' OR lower(newj::text) LIKE '%frpe04.test.patient@example.invalid%' OR lower(oldj::text) LIKE '%frpe04.test.patient@example.invalid%') THEN touched:=true; END IF;
 IF NOT touched THEN RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END; END IF;
 IF TG_TABLE_NAME='clinic_visit_health_records' THEN
  IF TG_OP='UPDATE' AND oldj->>'visitId' IS DISTINCT FROM newj->>'visitId' THEN RAISE EXCEPTION 'Fixture association immutable'; END IF;
  IF TG_OP='DELETE' AND current_setting('firxt.fixture_cleanup',true) IS DISTINCT FROM 'FRPE04_HEALTH_V1' THEN RAISE EXCEPTION 'Fixture cleanup required'; END IF;
  IF TG_OP<>'DELETE' AND NOT EXISTS(SELECT 1 FROM clinic_visits v JOIN orders o ON o.id=v."orderId" WHERE v.id=newj->>'visitId' AND o."localFixtureKey"='FRPE04_HEALTH_V1') THEN RAISE EXCEPTION 'Invalid fixture health parent'; END IF;
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
 END IF;
 PERFORM pg_advisory_xact_lock(148807,804);
 IF TG_TABLE_NAME NOT IN ('users','orders','order_items','clinic_visits') THEN RAISE EXCEPTION 'Fixture relation forbidden'; END IF;
 IF TG_OP='UPDATE' THEN RAISE EXCEPTION 'Fixture identity and graph immutable'; END IF;
 IF TG_OP='DELETE' AND current_setting('firxt.fixture_cleanup',true) IS DISTINCT FROM 'FRPE04_HEALTH_V1' THEN RAISE EXCEPTION 'Fixture cleanup required'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE FUNCTION frpe04_graph_v1() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n integer; BEGIN
 SELECT (SELECT count(*) FROM users WHERE id='local-frpe04-health-v1-patient') + (SELECT count(*) FROM orders WHERE id='local-frpe04-health-v1-order') + (SELECT count(*) FROM order_items WHERE id='local-frpe04-health-v1-item') + (SELECT count(*) FROM clinic_visits WHERE id='local-frpe04-health-v1-visit') INTO n;
 IF n NOT IN (0,4) THEN RAISE EXCEPTION 'Incomplete fixture graph'; END IF;
 IF n=4 AND NOT EXISTS(SELECT 1 FROM users u JOIN orders o ON o."userId"=u.id JOIN order_items i ON i."orderId"=o.id JOIN clinic_visits v ON v."orderId"=o.id WHERE u.id='local-frpe04-health-v1-patient' AND u."localFixtureKey"='FRPE04_HEALTH_V1' AND o.id='local-frpe04-health-v1-order' AND o."localFixtureKey"='FRPE04_HEALTH_V1' AND i.id='local-frpe04-health-v1-item' AND v.id='local-frpe04-health-v1-visit') THEN RAISE EXCEPTION 'Inconsistent fixture graph'; END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER "users_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON users FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "orders_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON orders FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "order_items_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "clinic_visits_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON clinic_visits FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "clinic_visit_health_records_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON clinic_visit_health_records FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "accounts_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON accounts FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "sessions_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON sessions FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "addresses_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON addresses FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "reviews_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON reviews FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "partners_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON partners FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "behavior_logs_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON behavior_logs FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "payment_attempts_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON payment_attempts FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "laboratory_requisitions_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON laboratory_requisitions FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "password_reset_tokens_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON password_reset_tokens FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "email_verifications_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON email_verifications FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "verification_tokens_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON verification_tokens FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE TRIGGER "order_status_history_frpe04_guard" BEFORE INSERT OR UPDATE OR DELETE ON order_status_history FOR EACH ROW EXECUTE FUNCTION frpe04_guard_v1();
CREATE CONSTRAINT TRIGGER "users_frpe04_graph" AFTER INSERT OR UPDATE OR DELETE ON users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION frpe04_graph_v1();
CREATE CONSTRAINT TRIGGER "orders_frpe04_graph" AFTER INSERT OR UPDATE OR DELETE ON orders DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION frpe04_graph_v1();
CREATE CONSTRAINT TRIGGER "order_items_frpe04_graph" AFTER INSERT OR UPDATE OR DELETE ON order_items DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION frpe04_graph_v1();
CREATE CONSTRAINT TRIGGER "clinic_visits_frpe04_graph" AFTER INSERT OR UPDATE OR DELETE ON clinic_visits DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION frpe04_graph_v1();
COMMIT;
