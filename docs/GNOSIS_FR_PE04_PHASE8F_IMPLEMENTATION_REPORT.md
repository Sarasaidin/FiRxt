# Phase 8F — isolated non-booking health fixture implementation

16 December 2026. Offline implementation only. **Ready for implementation review; not authorized
for database execution.** No patient or appointment has been created by this phase.
The migration is source-only and unapplied. Final validation results are recorded
below; SQL enforcement and actual application integration remain untested.

## Implementation and containment

The approved legacy package is a fixed relationship anchor, not a purchased test.
The dedicated transaction creates only the deterministic User, Order, OrderItem
and ClinicVisit. Both roots carry `FRPE04_HEALTH_V1`; all required amounts are zero
storage placeholders, purchase snapshots are SQL NULL, and the order stays
PENDING_PAYMENT/PENDING. No initial health, status history, payment or requisition
row is created. Existing exact graphs are no-ops; partial or conflicting graphs
abort. No repair, retry or failure-cleanup path was added.

The nullable unique User/Order columns require the new migration before this
application version can query them. **Do not deploy this source against an
unmigrated database or use older code against a database containing the fixture.**
Disabled fixture mode prevents special access; it is not schema compatibility
with the pre-migration application. The current development server was not
restarted, stopped, browsed or tested against PostgreSQL in this phase.

### Database guard inventory — source reviewed, not executed

`prisma/migrations/20261216090000_local_health_fixture/migration.sql` contains:

- Collision checks before adding columns; no UPDATE/backfill of ordinary records.
- Two nullable unique discriminators and four graph CHECK constraints, including
  reserved identity/marker consistency, fixed foreign keys, amounts, NULL purchase
  and provider fields, notes, REGISTERED state and NULL lifecycle timestamps.
- Seventeen BEFORE triggers covering roots, health, accounts, sessions, addresses,
  reviews, partners, behavior logs, payment attempts, requisitions, status history,
  reset tokens and both verification mechanisms. Standalone email/user references
  and known behavior metadata are included. Root updates/relinking are forbidden.
- Four deferred constraint triggers requiring a complete four-row graph or complete
  absence. Existing foreign keys and unique constraints remain enabled.
- Cleanup intent permits only the dedicated exact deletion sequence; it is a
  transaction setting, not a secret authorization capability. Application approval,
  manifest validation and relation inspection remain mandatory.

Lifecycle lock order is advisory `(148807,804)`, clinic, package, user, order, then
visit. Health keeps its existing visit parent lock and does not acquire the
advisory lock. Actual lock scheduling, rollback, constraint execution and race
behavior require separately authorized disposable-database tests.

Preflight checks the applied migration checksum, enabled trigger/constraint
inventory, stored function bodies against migration source, and a fingerprint of
guard definitions and deployed columns. Missing/mismatched evidence aborts.
This code was not connected to a database. These checks do not substitute for
reviewing the initial deployment or testing SQL enforcement.

### Application consumer inventory

The shared Prisma query extension applies ordinary-user/order predicates to root
reads, aggregates, unique reads and conditional mutations. It also traverses DMMF
relations for nested lists, filtered counts and some/none/every predicates.
It copies query arguments before transformation. Mutation inputs reject reserved
identities and unknown markers, including nested account/session operations.
Database triggers remain necessary for indirect/nested writers and raw SQL.

| Consumer | Implemented boundary |
| --- | --- |
| Checkout, quote and checkout verification | Explicit fixed-identity denial before quote, attempt upsert or provider retrieval; ordinary cart/payment predicates retained. |
| Stripe completion, failed-payment and refund events | Metadata rejection; resolved fixture order IDs rejected before visit recovery; ordinary update predicates exclude fixtures. Fixture denials do not enter recoverable fulfillment handling. |
| Recovery/refund entry and claim helpers | Require ordinary server metadata at entry. Async-local recovery context binds the resolved recovery ID; direct unbound claim/update/release calls fail before SQL. No provider calls occur for denied fixture entry. |
| Order/payment APIs and customer/admin/partner order pages | Shared root/nested predicates exclude fixture rows; explicit fulfillment transition denial rejects a forged paid fixture. |
| Analytics, customers, partner counts, package history, promotions/exports, recommendations | Shared aggregate/nested/quantifier filters. The one raw order revenue query adds exclusion and uses the schema's camelCase column names; its existing snake_case names could not support this query. No unrelated analytics redesign. |
| Authentication and account adapters | Sign-in/JWT/session identity checks plus guarded Prisma adapter create/link/session/token operations. Reset, verification and profile delegates reject reserved identity; SQL covers standalone reset/email references. Generic user deletion explicitly denies the fixture. |
| Behavior and future analytics | Reserved mutations denied and behavior metadata inspected by SQL/preflight. No business-event emitter for fixture activity was added. Future raw writers/aggregators still need explicit review. |
| Catalogue safety utilities | Existing transaction-parameter utilities and their independent maintenance runner retain physical relation reads. Their original bytes were preserved; no commercial filtering was inserted into those maintenance checks. |
| Clinic list/detail/health | Narrow server-controlled local scope after normal clinic authorization. Exact graph, original manifest, schema, package and ownership validation precede fixture exposure/save. Mode off excludes/denies fixture access. |
| Requisition list/item/review | Direct fixture denial before template/purchase assembly or transaction work; fixed unavailable response. No laboratory action is authorized by hiding its UI. |
| Finalization/printing | Existing readiness blockers remain unchanged; no production finalizer/printer exists or was enabled. |

Current application ORM consumers use the guarded singleton. The dedicated local
factory is the only added unfiltered application client and is never instantiated
at module import. A new client, new raw query, old application build or future
consumer could bypass application filtering: code review and SQL integration
tests remain release conditions. This is not a universal interception claim.

## Preparation, control and cleanup

The new CLI accepts only `prepare --local-only --fixture FRPE04_HEALTH_V1
--visit-at <ISO-with-offset>` or `cleanup-plan --local-only --fixture
FRPE04_HEALTH_V1`. Importing it does not run its entry point. It requires the local
launcher, validates/pins a loopback datasource, disables Prisma environment-file
discovery/logging, and performs a read-only transaction before preparing a plan.
No CLI create/delete fallback exists. Neither operation was executed here.

`.local-frpe04/` is ignored and denied by the isolated Vite server. Paths are fixed;
symlinks, oversized/malformed files and changed file identity are rejected. Plans
are written through exclusive temporary files and atomic hard links. Active plans
cannot be overwritten; explicitly preparing again archives an expired plan.
Five-minute expiry, strict fields, plan digest and an exclusive per-plan claim
prevent duplicate consumption. The digest is a consistency assertion, not a login
token. The original manifest is retained before commit for uncertain-response
recovery; it contains no credentials or health payload.

The local control page is `/partner-dashboard/local-health-fixture`; GET/POST use
`/api/local/health-fixture`. Explicit launcher flag `--local-health-fixture` is
supported only for the workspace's Next development command on localhost:3000.
No environment file was changed and mode was not enabled in this phase. Runtime
checks require the server-owned flag, launcher classification, workspace Next
process path and valid local datasource. An independent read-only identity check
precedes authentication queries. Existing `requireClinic` then verifies the actual
session; transaction reauthorization checks exact clinic/name/type/approval/owner.
Origin, JSON content type, Fetch Metadata and strict digest/intent body are required.

POST consumes the plan before its Serializable transaction, rechecks expiry after
locking, and performs read-only reconciliation afterward. Unknown commit outcome
is reported as unconfirmed; no blind retry or automatic deletion occurs. A new
read-only preparation can examine the deterministic graph before a later no-op.

Cleanup requires a separate cleanup plan linked to the original manifest and an
explicit authenticated cleanup confirmation. It checks all listed relations,
standalone tokens, behavior metadata and recovery uncertainty. Because recovery
has no reliable fixture FK, **any recovery row blocks fixture lifecycle/health
validation pending investigation**; no recovery row is deleted or inferred safe.
Cleanup locks the visit and deletes only health (if present), visit, item, order,
then user. Any history/extra relation aborts. Complete absence is reconciled and a
non-sensitive tombstone retained. No cleanup operation ran.

## Appointment and HealthForm behavior

The server emits trusted fixture display metadata only after validation, removes
package items from that response, and branches before commercial package fallback.
List/detail show TEST ONLY, NON-BOOKING HEALTH EXERCISE, NO PAYMENT and NO LAB
ENTITLEMENT. Payment display reads “Not applicable — non-booking test”.

`AppointmentContent` contains the existing presentation shared by the server page
and offline harness. The fixture branch mounts only the existing HealthForm;
ordinary appointments retain the coordinator, page navigation and requisition
components. No second health form or clinical schema was introduced. Eleven fields,
derived BMI, expectedRevision, Serializable saves, visit lock, monotonic revision,
conflict behavior and unsaved-edit handling remain in their existing implementation.

The isolated harness tests this shared presentation, not the Next server page's
real session/layout. Its new fixture test starts with absent health, saves through
an intercepted API and reloads test-process memory. It proves UI behavior, not
PostgreSQL persistence or an actual booked patient.

## Validation and threat coverage

Final command results are recorded below. Initial failures
were retained as limitations/evidence, not counted as passes:

- The initial Git whitespace wrapper missed subprocess-start errors. Exit/error
  handling was corrected; the authorized read-only rerun verified all 54 files.
- Restricted Vitest startup failed with spawn EPERM; authorized offline subprocess
  execution succeeded. No database/provider modules were allowed to connect.
- The initial UI run passed six existing scenarios and failed the three new fixture
  scenarios due to a banner dash being written as `?`. The source encoding was
  corrected; all three fixture viewport retests passed.
- A new cleanup mock lacked the required original-manifest digest and correctly
  failed. The mock was corrected without relaxing the production check.
- An initial TypeScript test fixture assignment was corrected. Production schema
  field-name mistakes were corrected against Prisma source before final validation.
- Prisma validation initially needed an explicit non-secret offline placeholder.
  The checked-in offline config now supplies that placeholder and explicitly skips
  environment loading. It must never be used for database commands.
- `prisma generate --config prisma.offline.config.ts` returned EPERM replacing the
  loaded Windows engine DLL. Generated TypeScript/JS include the new fields, but
  the command did **not** complete successfully. No server was stopped to unlock
  it. A complete generation in an approved execution window remains required.

| Phase 8E cases | Offline evidence | What remains unproven |
| --- | --- | --- |
| 1–4 | URL, DNS/pinning and SQL-identity result validation mocks | Actual server identity and DNS/runtime behavior |
| 5–7 | Missing/wrong/revoked clinic and handler denial tests | Real session and revocation cutoff |
| 8–12 | Retired reference, fingerprint drift, collision, exact no-op and partial graph tests | Deployed data and constraints |
| 13–14 | Concurrent manifest claim, serialized delegate simulation, insertion failure and no-retry tests | SQL concurrency, rollback and uncertain network commit |
| 15–18 | Mutation policy, direct requisition API, checkout/verification, webhook/recovery zero-call tests | Deployed triggers and signed provider integration |
| 19–20 | Lifecycle denial; root/nested/count/quantifier predicate assertions and raw-query review | Actual report totals/query plans |
| 21–22 | Existing health API/controller stale/invalid-data suites retained | Real simultaneous health writers |
| 23–25 | Extra-relation cleanup denials, identity/digest drift, immutable input checks; SQL static review | Actual deferred completeness and raw SQL rejection |
| 26–28 | Prisma adapter/reset guards, disabled mode, workspace process, origin/body/path/symlink/expiry tests | Real OAuth/session handling and Windows filesystem races |
| 29–30 | Health-only browser save/reload, exact graph tests and existing ordinary regressions | Real health persistence and integrated ordinary behavior |
| 31–32 | Visit lock/deletion ordering assertions and child-trigger source inspection | Live cleanup/save contention and direct SQL child guards |

No database integration case is marked passed. Structural predicate tests are not
an assertion that every generated Prisma query has run successfully in PostgreSQL.

## Separate Phase 8G prerequisites

1. Review this full diff, SQL guard bodies and broad query-extension behavior;
   retain the workspace baseline and existing unrelated work.
2. Separately authorize a disposable local database and migration/integration/race
   test plan. Test all 32 cases at their real boundaries, including ordinary
   analytics, nested Prisma queries, auth adapters, rollback and concurrent cleanup.
3. Complete Prisma generation in an approved process window; verify engine/client
   artifacts, schema/checksum compatibility and safe deployment order. No fixture
   or mixed old/new runtime is allowed before that.
4. Separately approve migration application and actual fixture creation. Freshly
   verify loopback server/database identity, process/socket evidence and the real
   authenticated Poliklinik Wangsa Maju context. Historical Phase 8C findings are
   not refreshed by these offline tests.
5. Recheck the exact package/clinic/graph and relation absence, choose the scheduled
   exercise time, enable local mode through an explicitly approved launcher run,
   prepare the plan and confirm it in the authenticated UI. Synthetic health inputs
   and later cleanup need their own operator approval.

The fixture remains unavailable for payment, laboratory requests, clinical review,
finalization and printing. Shared database schema and query filtering have a wider
maintenance surface than four rows. No production release or actual patient
visibility is claimed by Phase 8F.

No intentionally omitted current consumer guard remains in the audited inventory.
The remaining enforcement gaps are **unverified runtime behavior**, not permission
to use mocks as SQL/session evidence. Do not run the old local-health-fixture script
as an alternative. Its legacy graph is not this approved discriminator workflow.

## No-database-write confirmation

No PostgreSQL/Neon connection, migration application, seed, reset, fixture command,
cleanup, real health save, payment/provider/webhook request, patient/order/visit
creation, server restart, commit, push or deployment was performed. No environment
file or credential was read/changed. The official PDF was untouched; its existing
template verification suite passed. Existing unrelated changes were preserved.
Only source/documentation and ignored offline test/generated artifacts changed.

## Exact Phase 8F files and final commands

The file inventory below is compared with the pre-implementation SHA-256 baseline,
not with Git HEAD, because the earlier Gnosis work was already modified/untracked.

- `.gitignore`
- `docs/GNOSIS_FR_PE04_PHASE8F_IMPLEMENTATION_REPORT.md`
- `docs/GNOSIS_FR_PE04_VERIFICATION_MATRIX.md`
- `docs/PHASE8F_WORKSPACE_BASELINE.json`
- `e2e/requisition-ui/local-health-fixture.spec.ts`
- `e2e/requisition-ui/main.tsx`
- `e2e/requisition-ui/vite.config.ts`
- `prisma.offline.config.ts`
- `prisma/migrations/20261216090000_local_health_fixture/migration.sql`
- `prisma/schema.prisma`
- `scripts/local-frpe04-health-fixture.ts`
- `scripts/local.cjs`
- `src/app/(admin)/admin/analytics/page.tsx`
- `src/app/(partner)/partner-dashboard/appointments/[id]/page.tsx`
- `src/app/(partner)/partner-dashboard/local-health-fixture/page.tsx`
- `src/app/api/checkout/session/route.test.ts`
- `src/app/api/checkout/session/route.ts`
- `src/app/api/checkout/verify/fixture.test.ts`
- `src/app/api/checkout/verify/route.ts`
- `src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts`
- `src/app/api/clinic/appointments/[id]/items/[orderItemId]/review/route.ts`
- `src/app/api/clinic/appointments/[id]/requisitions/route.ts`
- `src/app/api/clinic/appointments/[id]/route.ts`
- `src/app/api/clinic/appointments/fixture-denial.test.ts`
- `src/app/api/clinic/appointments/route.ts`
- `src/app/api/local/health-fixture/route.test.ts`
- `src/app/api/local/health-fixture/route.ts`
- `src/app/api/webhooks/stripe/route.test.ts`
- `src/app/api/webhooks/stripe/route.ts`
- `src/components/clinic/appointment-content.tsx`
- `src/components/clinic/appointments.tsx`
- `src/components/clinic/health-form.tsx`
- `src/components/clinic/local-health-fixture-control.tsx`
- `src/lib/auth.ts`
- `src/lib/clinic-appointments.ts`
- `src/lib/delete-user.ts`
- `src/lib/fixture-auth-adapter.test.ts`
- `src/lib/fixture-prisma-policy.server.ts`
- `src/lib/fixture-recovery-context.server.ts`
- `src/lib/fixture-recovery-context.test.ts`
- `src/lib/local-health-fixture-clinic.server.ts`
- `src/lib/local-health-fixture-manifest.test.ts`
- `src/lib/local-health-fixture-plan.server.ts`
- `src/lib/local-health-fixture-runtime.server.ts`
- `src/lib/local-health-fixture-store.server.ts`
- `src/lib/local-health-fixture.test.ts`
- `src/lib/local-health-fixture.ts`
- `src/lib/payment-recovery-claim-ownership.ts`
- `src/lib/payment-recovery-claim.ts`
- `src/lib/payment-recovery.test.ts`
- `src/lib/payment-recovery.ts`
- `src/lib/payments/order-transitions.ts`
- `src/lib/payments/quote.ts`
- `src/lib/prisma.ts`

### Final executed checks

| Check | Actual final result |
| --- | --- |
| Offline Vitest selection below | **23 files / 629 tests passed**, zero failed |
| Full isolated Playwright run | **9 passed**, zero failed, 2.6 minutes; desktop/tablet/mobile |
| TypeScript, no emit/incremental cache | **Passed**, exit 0 |
| ESLint over all changed TS/TSX/CJS/MJS files | **Passed**, exit 0, no diagnostics |
| Prisma schema validate with offline config | **Passed**; CLI explicitly reported skipped environment loading |
| Migration SQL | Static/manual inventory and source assertions only; **not executed** |
| Task-file whitespace | **54 files passed**, including untracked files |
| Prisma generate with offline config | **Blocked/failed**, EPERM replacing loaded engine DLL; not a pass |
| PostgreSQL migration/integration/race tests, actual Next/auth, actual fixture/health/cleanup | **Not run**; prohibited in this phase |

Commands executed (the final complete Vitest selection):

```text
node node_modules/vitest/vitest.mjs run --config vitest.catalogue-offline.config.ts src/lib/local-health-fixture.test.ts src/lib/local-health-fixture-manifest.test.ts src/lib/fixture-recovery-context.test.ts src/lib/fixture-auth-adapter.test.ts src/app/api/local/health-fixture/route.test.ts src/lib/payment-recovery.test.ts src/app/api/checkout src/app/api/webhooks/stripe/route.test.ts src/app/api/clinic/appointments src/components/clinic src/lib/requisition-readiness.test.ts src/lib/review-snapshot.test.ts src/lib/appointment-health.test.ts src/lib/laboratory-requisition-snapshot.test.ts src/lib/laboratory-requisition-template.test.ts
node node_modules/@playwright/test/cli.js test --config playwright.requisition-offline.config.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/prisma/build/index.js validate --config prisma.offline.config.ts
node node_modules/prisma/build/index.js generate --config prisma.offline.config.ts
```

Scoped lint used Node `spawnSync(process.execPath, ['node_modules/eslint/bin/eslint.js',
...changedSourceFiles], {stdio:'inherit'})`, with the exact changed source paths
from the inventory above. Whitespace checks used `git diff --no-index --check --
NUL <each-task-file>` and inspected each result. The baseline inventory is retained
in `docs/PHASE8F_WORKSPACE_BASELINE.json`; the generated task-path list is ignored
at `test-results/phase8f-changes.json`.

Earlier intermediate Vitest selections passed 53, 600, 621 and 624 tests; they are
superseded by the final 629-test run, not additional distinct tests. The isolated
fixture-only retest passed 3 tests before the final full 9-test run. Existing Vite
configuration, Browserslist age and deprecated Prisma package-config warnings
remain; no dependencies were installed or updated to silence them.

Browser evidence: `playwright-report/requisition-offline/index.html` and ignored
`test-results/requisition-offline/`. Prisma CLI/client installed version observed:
6.19.3. The current engine lock was not bypassed, and complete client generation
must be repeated in the separately approved Phase 8G process window.

**Recommendation:** consider Phase 8G review and disposable local integration
validation under separate approval. Do not approve immediate fixture creation
on the strength of these offline results alone.
