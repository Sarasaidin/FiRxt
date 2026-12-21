import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { APPROVED_PACKAGES, RETIRED_TEST_PACKAGE_ID, approvedDefinition, requireAboDecision } from './approved-blood-test-catalogue';
import { DEFAULT_CATALOGUE_VERSION, resolvePackageTests } from './catalogue-readiness';
import { LEGACY_BASELINE } from './catalogue-legacy-baseline';

export function localCatalogueUrl(raw: string) {
  const u = new URL(raw);
  if (!['postgres:', 'postgresql:'].includes(u.protocol) || u.hostname !== 'localhost' ||
      u.port !== '5432' || u.pathname !== '/firxt_dev' ||
      [...u.searchParams.keys()].some(k => k !== 'schema')) throw new Error('Local database guard rejected target');
  u.hostname = '127.0.0.1';
  return u.toString();
}
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function preserved(tx: Prisma.TransactionClient) {
  const pkg = await tx.bloodTestPackage.findUniqueOrThrow({
    where: { id: RETIRED_TEST_PACKAGE_ID },
    include: { packageTests: { orderBy: { id: 'asc' } }, clinicLinks: { orderBy: { id: 'asc' } }, orderItems: { orderBy: { id: 'asc' } } },
  });
  const orders = await tx.order.findMany({
    where: { items: { some: { bloodTestPackageId: pkg.id } } }, orderBy: { id: 'asc' },
    include: { items: { orderBy: { id: 'asc' } }, history: { orderBy: { id: 'asc' } }, paymentAttempts: { orderBy: { id: 'asc' } }, clinicVisit: { include: { healthRecord: true } } },
  });
  return { pkg, orders };
}
function historyHash(value: Awaited<ReturnType<typeof preserved>>) {
  const { catalogueSlot, isActive, updatedAt, ...pkg } = value.pkg;
  void catalogueSlot; void isActive; void updatedAt;
  return digest({ pkg, orders: value.orders });
}

function assertLegacyCounts(value: Awaited<ReturnType<typeof preserved>>) {
  const { pkg, orders } = value;
  if (!LEGACY_BASELINE.reference?.trim() || Object.values(LEGACY_BASELINE.counts).some(n =>
    n === null || !Number.isSafeInteger(n) || n < 0))
    throw new Error('Reviewed legacy relationship counts are incomplete; no provisioning permitted');
  if (![pkg.packageTests, pkg.clinicLinks, pkg.orderItems, orders].every(Array.isArray) ||
      orders.some(o => ![o.items, o.history, o.paymentAttempts].every(Array.isArray) ||
        o.clinicVisit === undefined || (o.clinicVisit !== null && o.clinicVisit.healthRecord === undefined)))
    throw new Error('Missing historical relationship data');
  const actual = { packageTests: pkg.packageTests.length, clinicLinks: pkg.clinicLinks.length,
    packageOrderItems: pkg.orderItems.length, orders: orders.length,
    orderItems: orders.reduce((n,o) => n + o.items.length, 0),
    history: orders.reduce((n,o) => n + o.history.length, 0),
    paymentAttempts: orders.reduce((n,o) => n + o.paymentAttempts.length, 0),
    clinicVisits: orders.filter(o => o.clinicVisit !== null).length,
    healthRecords: orders.filter(o => o.clinicVisit !== null && o.clinicVisit.healthRecord !== null).length };
  for (const key of Object.keys(actual) as (keyof typeof actual)[])
    if (actual[key] !== LEGACY_BASELINE.counts[key]) throw new Error(`Unexpected historical count: ${key}`);
  for (const item of pkg.orderItems) {
    const matches = orders.flatMap(o => o.items).filter(i => i.id === item.id && i.orderId === item.orderId && i.bloodTestPackageId === pkg.id);
    if (matches.length !== 1) throw new Error('Historical order item relationship mismatch');
  }
}

// Caller must use one serializable transaction. This function never changes lab definitions or participation.
export async function configureCatalogue(tx: Prisma.TransactionClient, options: { apply: boolean; expectedHash?: string }) {
  requireAboDecision();
  const [identity] = await tx.$queryRawUnsafe<{ db: string; host: string; port: number }[]>(
    'SELECT current_database() db, host(inet_server_addr()) host, inet_server_port() port');
  if (identity?.db !== 'firxt_dev' || identity.host !== '127.0.0.1' || identity.port !== 5432)
    throw new Error('Local server identity mismatch');
  if (options.apply) await tx.$executeRawUnsafe(
    'LOCK TABLE blood_test_packages, blood_test_package_tests, clinic_packages, lab_tests, orders, order_items, order_status_history, clinic_visits, clinic_visit_health_records, payment_attempts IN SHARE ROW EXCLUSIVE MODE');
  const before = await preserved(tx);
  const official = await tx.bloodTestPackage.findMany({ where: { catalogueSlot: { not: null } }, orderBy: { id: 'asc' } });
  if (official.length === 4 && APPROVED_PACKAGES.every(p => official.some(row =>
    row.catalogueSlot === p.slot && row.id !== RETIRED_TEST_PACKAGE_ID &&
    row.defaultCatalogueVersion === DEFAULT_CATALOGUE_VERSION && row.ownerPartnerId === null)) &&
    before.pkg.catalogueSlot === null && !before.pkg.isActive) {
    // Reruns never reset Admin edits, recreate links, or transfer clinic participation.
    return { alreadyProvisioned: true, packagesToCreate: 0, retiredId: before.pkg.id };
  }
  if (official.length !== 1 || official[0].id !== RETIRED_TEST_PACKAGE_ID ||
      before.pkg.catalogueSlot !== 1 || before.pkg.name !== 'TEST ONLY – Basic Blood Screening' ||
      before.pkg.price !== 100 || before.pkg.ownerPartnerId !== null ||
      before.pkg.approvalStatus !== 'APPROVED' || before.pkg.visibility !== 'SHARED' || !before.pkg.isActive ||
      before.pkg.packageTests.length !== 4 || before.pkg.clinicLinks.length !== 2)
    throw new Error('Unexpected catalogue state; preserve records and obtain a fresh review');
  const definitions = APPROVED_PACKAGES.map(p => approvedDefinition(p.slot));
  assertLegacyCounts(before);
  const existingIds = (await tx.bloodTestPackage.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map(p => p.id);
  const labels = [...new Set(definitions.flatMap(p => p.labels))];
  const labs = await tx.labTest.findMany({ where: { name: { in: labels } }, orderBy: { id: 'asc' } });
  const readiness = definitions.map(p => ({ slot: p.slot, ...resolvePackageTests(p.labels, labs) }));
  const preflightHash = digest({ version: DEFAULT_CATALOGUE_VERSION, baseline: LEGACY_BASELINE, existingIds, before, official, labs, definitions });
  if (!options.apply) return { preflightHash, packagesToCreate: 4, retiredId: before.pkg.id,
    readiness: readiness.map(({ slot, ready, missing }) => ({ slot, ready, missing })) };
  if (options.expectedHash !== preflightHash) throw new Error('Preflight changed or missing; no writes permitted');
  await tx.bloodTestPackage.update({ where: { id: before.pkg.id }, data: { catalogueSlot: null, isActive: false } });
  const created: string[] = [];
  for (const p of definitions) {
    const pkg = await tx.bloodTestPackage.create({ data: {
      catalogueSlot: p.slot, name: p.name, price: p.price, ownerPartnerId: null,
      approvalStatus: 'APPROVED', visibility: 'SHARED', isActive: false,
      defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION, definitionTestLabels: p.labels,
      packageTests: { create: readiness.find(r => r.slot === p.slot)!.resolved.map((lab, sortOrder) => ({ labTestId: lab.id, sortOrder })) },
    } });
    if (!pkg.id || existingIds.includes(pkg.id) || pkg.id === before.pkg.id || created.includes(pkg.id)) throw new Error('New package identity violation');
    created.push(pkg.id);
  }
  const readback = await tx.bloodTestPackage.findMany({
    where: { OR: [{ id: { in: created } }, { catalogueSlot: { not: null } }] },
    include: { clinicLinks: true }, orderBy: { catalogueSlot: 'asc' },
  });
  if (created.length !== 4 || readback.length !== 4 || new Set(readback.map(p => p.id)).size !== 4 ||
      readback.some(p => !created.includes(p.id)) || definitions.some(d => {
        const rows = readback.filter(p => p.catalogueSlot === d.slot);
        const p = rows[0];
        return rows.length !== 1 || !p || p.defaultCatalogueVersion !== DEFAULT_CATALOGUE_VERSION ||
          p.name !== d.name || p.price !== d.price || digest(p.definitionTestLabels) !== digest(d.labels) ||
          p.isActive !== false || p.ownerPartnerId !== null || p.approvalStatus !== 'APPROVED' || p.visibility !== 'SHARED' ||
          !Array.isArray(p.clinicLinks) || p.clinicLinks.length !== 0;
      })) throw new Error('Created catalogue verification failed');
  const after = await preserved(tx);
  assertLegacyCounts(after);
  if (after.pkg.catalogueSlot !== null || after.pkg.isActive !== false || historyHash(before) !== historyHash(after))
    throw new Error('Historical preservation failed');
  return { preflightHash, created, retiredId: before.pkg.id, active: false };
}
