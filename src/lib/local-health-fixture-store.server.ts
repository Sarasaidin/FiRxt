import { PrismaClient, Prisma } from "@prisma/client";
import { HEALTH_FIXTURE as F, FixtureDenied } from "./local-health-fixture";
import { digest, pinnedLocalTarget, verifyClinic, verifyDatabase } from "./local-health-fixture-runtime.server";
import { FixturePlan, validPlan } from "./local-health-fixture-plan.server";
import { healthSchema } from "./appointment-health";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
export type FixtureTx = Prisma.TransactionClient;

/** Only the dedicated future local workflow uses this unfiltered client. Never at module load. */
export async function localFixtureClient() {
  const url = await pinnedLocalTarget(process.env.DATABASE_URL);
  return new PrismaClient({ datasourceUrl: url, log: [],
    // Prisma 6 runtime option: prevent discovery of any environment file.
    __internal: { configOverride: (config: Record<string, unknown>) => ({ ...config, relativeEnvPaths: {} }) },
  } as Prisma.PrismaClientOptions);
}
export async function checkFixtureDatabase(tx: FixtureTx) {
  verifyDatabase(await tx.$queryRaw`SELECT host(inet_server_addr()) AS server_address, inet_server_port() AS server_port, current_database() AS database_name`);
  const source = await readFile("prisma/migrations/20261216090000_local_health_fixture/migration.sql", "utf8");
  const checksum = createHash("sha256").update(source).digest("hex");
  const migration = await tx.$queryRaw<{ checksum:string }[]>`SELECT checksum FROM _prisma_migrations WHERE migration_name='20261216090000_local_health_fixture' AND finished_at IS NOT NULL AND rolled_back_at IS NULL`;
  if (migration.length !== 1 || migration[0].checksum !== checksum) throw new FixtureDenied();
  const functions = await tx.$queryRaw<{name:string; body:string}[]>`SELECT p.proname AS name, p.prosrc AS body FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('frpe04_contains_reserved','frpe04_guard_v1','frpe04_graph_v1') ORDER BY p.proname`;
  if (functions.length !== 3 || functions.some(f => {
    const start = source.indexOf(`CREATE FUNCTION ${f.name}(`);
    const bodyStart = source.indexOf("AS $$", start) + 5;
    const bodyEnd = source.indexOf("$$;", bodyStart);
    // Windows psql can store CRLF for LF migration input. Compare the same SQL
    // text, tolerating only newline encoding; do not collapse other whitespace.
    const sqlText = (text: string) => text.replace(/\r\n/g, "\n").trim();
    return start < 0 || bodyStart < 5 || bodyEnd < 0 || sqlText(source.slice(bodyStart, bodyEnd)) !== sqlText(f.body);
  })) throw new FixtureDenied();
  const guards = await tx.$queryRaw<{name:string; definition:string}[]>`
    SELECT t.tgname AS name, pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t
    WHERE t.tgname LIKE '%_frpe04_%' AND NOT t.tgisinternal AND t.tgenabled = 'O' ORDER BY t.tgname`;
  const constraints = await tx.$queryRaw<{name:string; definition:string}[]>`
    SELECT conname AS name, pg_get_constraintdef(oid) AS definition FROM pg_constraint
    WHERE conname IN ('users_frpe04_v1','orders_frpe04_v1','order_items_frpe04_v1','clinic_visits_frpe04_v1') ORDER BY conname`;
  if (guards.length !== 21 || constraints.length !== 4) throw new FixtureDenied();
  const columns = await tx.$queryRaw`SELECT table_name,column_name,data_type,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position`;
  return digest({ guards, constraints, functions, columns, checksum });
}
export async function fixtureReference(tx: FixtureTx) {
  const pkg = await tx.bloodTestPackage.findUnique({ where: { id: F.package }, include: {
    packageTests: { orderBy: { sortOrder: "asc" }, include: { labTest: true } },
    clinicLinks: { where: { clinicId: F.clinic } },
  } });
  if (!pkg || pkg.id === F.retired || pkg.name !== F.packageName || pkg.ownerPartnerId !== F.clinic ||
      pkg.approvalStatus !== "APPROVED" || pkg.visibility !== "PRIVATE" || !pkg.isActive ||
      pkg.catalogueSlot !== null || pkg.defaultCatalogueVersion !== null || pkg.definitionTestLabels.length !== 0 ||
      pkg.packageTests.length !== 4 || pkg.clinicLinks.length !== 1 || !pkg.clinicLinks[0].isAvailable) throw new FixtureDenied();
  return digest(pkg);
}
export function fixtureRows(visitAt: string) {
  return {
    user: { id: F.user, localFixtureKey: F.key, name: F.name, email: F.email, role: "CUSTOMER" as const,
      nric: null, phone: null, passwordHash: null, emailVerified: null, image: null },
    order: { id: F.order, localFixtureKey: F.key, orderNumber: F.number, userId: F.user, partnerId: F.clinic,
      status: "PENDING_PAYMENT" as const, paymentStatus: "PENDING" as const, fulfillmentType: "IN_STORE_VISIT" as const,
      subtotal: 0, total: 0, discountAmount: 0, deliveryFee: 0, tax: 0, visitAt: new Date(visitAt), notes: F.note,
      addressId: null, addressSnapshot: null, promotionId: null, pickupAt: null, stripePaymentIntentId: null,
      stripeSessionId: null, paymentProvider: null, providerTransactionId: null },
    item: { id: F.item, orderId: F.order, itemType: "BLOOD_TEST_PACKAGE" as const, bloodTestPackageId: F.package,
      quantity: 1, unitPrice: 0, totalPrice: 0, productId: null, serviceId: null, packageNameSnapshot: null,
      includedTestsSnapshot: null, preparationInstructionsSnapshot: null },
    visit: { id: F.visit, visitNumber: F.number, orderId: F.order, status: "REGISTERED" as const, notes: F.note,
      checkedInAt: null, sampleCollectedAt: null, sampleSentToLabAt: null, labReportReceivedAt: null,
      aiReportReadyAt: null, consultationCompletedAt: null },
  };
}
export function exactFixtureRows(actual: Record<string, unknown>[], visitAt: string) {
  const expected = Object.values(fixtureRows(visitAt));
  if (actual.length !== 4 || actual.some((row,i) => Object.entries(expected[i]).some(([k,v]) => digest(row[k]) !== digest(v)))) throw new FixtureDenied();
}
export async function inspectFixtureGraph(tx: FixtureTx, visitAt: string) {
  const [users, orders, items, visits] = await Promise.all([
    tx.user.findMany({ where: { OR: [{ id: F.user }, { email: { equals: F.email, mode: "insensitive" } }, { localFixtureKey: { not: null } }] } }),
    tx.order.findMany({ where: { OR: [{ id: F.order }, { userId: F.user }, { orderNumber: F.number }, { localFixtureKey: { not: null } }] } }),
    tx.orderItem.findMany({ where: { OR: [{ id: F.item }, { orderId: F.order }] } }),
    tx.clinicVisit.findMany({ where: { OR: [{ id: F.visit }, { orderId: F.order }, { visitNumber: F.number }] } }),
  ]);
  const counts = await Promise.all([
    tx.account.count({ where: { userId: F.user } }), tx.session.count({ where: { userId: F.user } }),
    tx.address.count({ where: { userId: F.user } }), tx.review.count({ where: { userId: F.user } }),
    tx.partner.count({ where: { userId: F.user } }),
    tx.behaviorLog.count({ where: { OR: [{ userId: F.user }, { entityId: { in: [F.user,F.order,F.item,F.visit] } }] } }),
    tx.paymentAttempt.count({ where: { OR: [{ userId: F.user }, { orderId: F.order }] } }),
    tx.laboratoryRequisition.count({ where: { OR: [{ orderItemId: F.item }, { createdById: F.user }, { updatedById: F.user }, { submittedById: F.user }] } }),
    tx.orderStatusHistory.count({ where: { orderId: F.order } }),
    tx.passwordResetToken.count({ where: { userId: F.user } }),
    tx.emailVerification.count({ where: { email: { equals: F.email, mode: "insensitive" } } }),
    tx.verificationToken.count({ where: { identifier: F.email } }),
    // No reliable recovery FK: any recovery requires investigation before lifecycle work.
    tx.paymentRecovery.count(),
  ]);
  const hidden = await tx.$queryRaw<{count:bigint}[]>`SELECT count(*) FROM behavior_logs WHERE metadata::text LIKE '%local-frpe04-health-v1-%' OR metadata::text LIKE '%FRPE04_HEALTH_V1%' OR metadata::text LIKE '%frpe04.test.patient@example.invalid%'`;
  if (hidden.some(row => Number(row.count) !== 0) || counts.some(Boolean)) throw new FixtureDenied();
  const health = await tx.clinicVisitHealthRecord.findUnique({ where: { visitId: F.visit } });
  if ([users,orders,items,visits].every(rows => rows.length === 0) && !health) return "absent" as const;
  if ([users,orders,items,visits].some(rows => rows.length !== 1)) throw new FixtureDenied();
  exactFixtureRows([users[0],orders[0],items[0],visits[0]], visitAt);
  if (health && (health.visitId !== F.visit || !healthSchema.safeParse(health.data).success || digest(healthSchema.parse(health.data)) !== digest(health.data))) throw new FixtureDenied();
  return "exact" as const;
}
export async function executeFixture(tx: FixtureTx, plan: FixturePlan, actor: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(148807,804)`;
  if (await checkFixtureDatabase(tx) !== plan.schemaFingerprint) throw new FixtureDenied();
  await tx.$queryRaw`SELECT id FROM partners WHERE id=${F.clinic} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM blood_test_packages WHERE id=${F.package} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM users WHERE id=${F.user} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM orders WHERE id=${F.order} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM clinic_visits WHERE id=${F.visit} FOR UPDATE`;
  validPlan(plan); // Recheck after waiting for locks; no stale approval renewal.
  verifyClinic(await tx.partner.findUnique({ where: { id: F.clinic } }), actor);
  if (await fixtureReference(tx) !== plan.packageFingerprint) throw new FixtureDenied();
  const state = await inspectFixtureGraph(tx, plan.visitAt);
  if (plan.intent === "cleanup") {
    if (state !== "exact") throw new FixtureDenied();
    await tx.$executeRaw`SELECT set_config('firxt.fixture_cleanup','FRPE04_HEALTH_V1',true)`;
    await tx.clinicVisitHealthRecord.deleteMany({ where: { visitId: F.visit } });
    await tx.clinicVisit.delete({ where: { id: F.visit } });
    await tx.orderItem.delete({ where: { id: F.item } });
    await tx.order.delete({ where: { id: F.order } });
    await tx.user.delete({ where: { id: F.user } });
    if (await inspectFixtureGraph(tx, plan.visitAt) !== "absent") throw new FixtureDenied();
    return "removed" as const;
  }
  if (state === "exact") return "existing" as const;
  const rows = fixtureRows(plan.visitAt);
  await tx.user.create({ data: rows.user });
  await tx.order.create({ data: { ...rows.order, addressSnapshot: Prisma.DbNull } });
  await tx.orderItem.create({ data: { ...rows.item, includedTestsSnapshot: Prisma.DbNull } });
  await tx.clinicVisit.create({ data: rows.visit });
  if (await inspectFixtureGraph(tx, plan.visitAt) !== "exact") throw new FixtureDenied();
  return "created" as const;
}
