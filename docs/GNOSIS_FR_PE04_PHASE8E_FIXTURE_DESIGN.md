# Phase 8E: non-booking health fixture design

16 December 2026. **DESIGN READY WITH CONDITIONS.** Design only; nothing below
is implemented, enabled or permission to write data.

## 1. Decision summary

A safe design is possible using the existing four-record graph, a persisted
fixture discriminator on both User and Order, database invariants, explicit
application exclusions, and an authenticated local creation gate. A manifest
supports recovery and cleanup; it is not the security boundary.

**A Prisma schema change, SQL migration and application guards are required for
the selected design.** A script-only change or TEST ONLY notes are insufficient.
Normal booking, payment and clinical rules remain unchanged for ordinary records.
The fixture has no commercial entitlement, even though its item has a package FK.

Proposed candidate reference: Comprehensive Health Screening Package,
`cmx4a4qxg0005mzp0ghrchss8`. Approval is still needed for this reference-only use,
zero non-commercial numeric placeholders and null purchase snapshots. If that
policy is rejected, stop; there is no alternative package invented by this design.

Source audit used [Phase 8D](GNOSIS_FR_PE04_PHASE8D_FIXTURE_FEASIBILITY.md),
[Phase 8C](GNOSIS_FR_PE04_PHASE8C_DATABASE_RUNTIME_VERIFICATION.md), the
[blocker report](GNOSIS_FR_PE04_LOCAL_TEST_FIXTURE_BLOCKER.md), current Prisma
schema/migration source and the consumer inventory below. No database, browser,
runtime or environment inspection was performed in Phase 8E. Earlier process,
clinic and package findings are historical evidence, not fresh preflight results.

## 2. Architecture selection

| Approach | Schema / migration | Application guards | Assessment |
| --- | --- | --- | --- |
| Notes or ID prefix only | No | Every consumer must parse strings | Descriptive alone; editable or omitted values allow laundering. Reject as sole boundary. |
| Local manifest only | No | Consumers would need filesystem access | Absent after copying DB, unreliable for reports/webhooks. Reject as sole boundary. |
| Order discriminator only | Yes / yes | Yes | Contains order paths but misses user-only checkout attempts, authentication and customer metrics. Insufficient. |
| User + Order discriminators, DB guards, manifest | Yes / yes | Yes | Selected: contains both entry points, survives reload/copy, supports exact cleanup. |

Propose nullable unique `localFixtureKey String?` on User and Order, default NULL.
The only supported non-null value is `FRPE04_HEALTH_V1`; SQL CHECKs reject other
values. Each table can contain at most one such row. NULL means ordinary data;
never set markers on existing ordinary rows. Existing rows remain NULL without
reclassification. IDs and email have bidirectional checks: reserved fixture
IDs/email cannot be inserted with NULL marker, nor can marked rows use other IDs.
This prevents an ordinary API from preemptively creating the reserved identity.

OrderItem and ClinicVisit inherit classification through Order. The User marker
also blocks a new ordinary order/payment attempt under the fixture patient.
Do not add redundant mutable flags to every child. Require exact parent linkage
and fixed child IDs through constraints/triggers. Unknown or inconsistent markers
fail closed; never reinterpret them as ordinary data.

Fixture keys, parent associations and immutable identity fields cannot be changed
or cleared. SQL cross-table guards must coordinate on the fixture User/Order to
prevent races. A deferred end-of-transaction graph check requires exactly one
order, one item and one visit for the marked user, or complete absence during
authorized cleanup. The optional health row is allowed; history is not selected
for v1. SQL implementation and deployed-constraint tests need separate approval.

Fixture records are always excluded from commercial paths, including when local
mode is OFF or the database is copied elsewhere. Local mode only grants access
to the special creation UI and existing health workflow; it never makes payments
or lab actions permissible. With mode OFF, fixture list/detail/health access is
denied or excluded. A caller-supplied flag never enables mode.

Threat boundary: application requests, stale workers, ordinary ORM/raw writers
and accidental downstream processing. A database superuser disabling triggers,
manual code edits or arbitrary host compromise are outside the guarantee. Database
invariants do not prevent arbitrary SQL reads; application/report exclusions and
deployment review are still necessary. Do not describe this as tamper-proof.

## 3. Package-reference contract

The candidate ID above is a **relationship anchor only**, required by the existing
OrderItem FK and appointment predicate. It does not assert official eligibility,
purchase, laboratory acceptance or access to any test. Phase 8D found it active,
APPROVED, PRIVATE and owned by the target clinic, with null slot/version, no
definition labels, four lab links and an available clinic association. Those
attributes must be rechecked, not assumed current.

Pin that exact candidate and expected ownership/name/type-related properties in
the versioned fixture plan. Record a non-secret fingerprint of the reviewed package
and link metadata; if it changes between plan, preflight and commit, abort for
review. Do not update it back. No fallback to slot 1, another package or a retired
row. Explicitly reject `cmx5ppw7m0001mz2880xkvigk` regardless of its current flags.
Never alter activation, approval, price, visibility, labels, mappings or links.

For the fixture item, `packageNameSnapshot`, `includedTestsSnapshot` and
`preparationInstructionsSnapshot` remain SQL NULL. No lab names/codes are copied.
Null means no purchase evidence, not an empty purchased test set. Fixture display
must branch on the trusted discriminator **before** the current package-name
fallback and display `TEST ONLY — health form exercise; no laboratory entitlement`.
Hide package tests, preparation and commercial price, not just the action buttons.

Required integer amounts on Order and OrderItem are proposed as **0 storage
placeholders**, with an invariant limiting this policy to marked fixture rows.
They are not a free offer, discount, price quote or paid amount. UI says
`Not applicable — non-booking test`, never `Free`, `MYR 0 purchase` or `Paid`.
Schema/migration source inspected has integer amount columns without an order/item
positive CHECK; checkout independently rejects nonpositive totals. No checkout
validation is relaxed. Future preflight must verify deployed constraints; if zero
is prohibited, abort rather than invent RM 1 or copy a commercial price.

Normal package predicates do not authorize this fixture. Only the dedicated
approved non-booking creation path may construct it; ordinary checkout continues
to reject the legacy package as before. The package remains usable according to
its existing rules for other users; do not globally blacklist its ID.

## 4. Consumer inventory and required containment

Repository searches covered direct Prisma/transaction delegates, nested relations,
raw SQL, recovery utilities, UI pages and scripts. This is a current-source
inventory, not a promise about future code. Repeat it before release and require
review of every new Order/User consumer. No separate statement generator or
laboratory worker was found in the inspected source; future ones must use the
same exclusion and mutation guards.

| Consumers / source paths | Risk and required implementation |
| --- | --- |
| `src/app/api/checkout/session/route.ts`, `src/lib/payments/quote.ts` | Current checkout takes cart items, not an existing order ID, and can upsert an UNSUPPORTED AmBank PaymentAttempt before any order. Reject fixture users before quote/upsert/provider calls. Reject fixture order/item IDs if future checkout accepts them. Preserve ordinary cart rules. |
| `src/app/api/checkout/verify/route.ts`, customer checkout result page | Existing verification retrieves Stripe session first. Reject fixture users before provider access; filter fixture orders from results and enforce no fixture identifier linkage. |
| `src/app/api/webhooks/stripe/route.ts` | Guard completed-session metadata user ID and existing resolved order before line retrieval, writes, fulfilment, or recovery. Filter failed/refunded updates; reject fixture associations inside transactions too. Fixture denial must not become RecoverableFulfillmentError and flow into refund recovery. No forged event is executed in this phase. |
| `src/lib/payment-recovery.ts`, claim/ownership/lock helpers | Recovery has no Order FK and can create recovery rows and call refunds. Require a validated non-fixture context before entry/upsert/provider calls, including direct invocations; resolve trusted provider metadata when needed, not a browser boolean. A fixture-origin denial must stop without recovery/refund. Existing ordinary recovery behavior must pass regression tests. |
| `src/app/api/payments/[id]/route.ts`, admin/customer payment pages | No fixture attempt may be created, even with null orderId. Exclude by user and order defensively; corrupted fixture-linked records trigger investigation, not repair. |
| `src/app/api/orders/route.ts`, `[id]/route.ts`, `src/lib/payments/order-transitions.ts` | Exclude from general lists and deny commercial detail/update paths. Deny before mutation even if a forged PAID state is presented. DB guard forbids state/payment/association laundering. |
| Admin/customer order list/detail pages; partner-dashboard/orders page | Exclude fixture rows and reject direct IDs. Do not show commercial order cards/invoices/history for this graph. |
| `src/app/api/clinic/appointments/route.ts`, `[id]/route.ts`, `src/lib/clinic-appointments.ts`, appointment page/components | Explicit local-only fixture allowance after unchanged clinic authorization; classify/validate exact graph, return synthetic display metadata and suppress commercial fallback. Reuse HealthForm, revision controller and parent-lock protocol. Add visible test banner in list and detail. Ordinary results unchanged. |
| Clinic requisition list/item/review routes; `RequisitionDrafts`, `CoordinatedReview` | Fixture list returns fixed unavailable reason, no purchase assembly or create permission. Deny direct GET/PATCH/POST item/review requests for fixture before template/purchase processing. Render health-only section for fixture; no requisition/review/sign/print action. DB trigger also rejects any requisition on its item. Existing production readiness gates remain. |
| Admin dashboard, analytics page, `api/analytics`, partner dashboard KPIs | Add exclusion to counts, sums, groupBy, recent orders and raw SQL. Current unpaid status excludes some revenue but not status breakdowns/new-user counts. Exclude fixture User as well. |
| Admin partners page `_count.orders`, admin customers page, admin package detail order history | Filter nested counts and histories, and exclude fixture customer from ordinary customer lists. Do not count the reference as demand/purchase of the candidate package. |
| Admin/partner promotion details and `api/admin/promotions/[id]/export` | Add exclusion before totals/pagination/export even though fixture promotionId must be null. Do not silently rely on that current null. |
| `api/recommendations` | Exclude fixture user/orders in purchased-item and nested none/some filters. Current product-only query happens to skip this package item; make boundary explicit. |
| BehaviorLog, PartnerAnalytic, future exports/jobs | Do not emit purchase/customer/revenue analytics from fixture activity or create patient-linked behavior records. Operational non-sensitive test diagnostics, if needed, are separate from business metrics. All future aggregators must exclude marker. |
| `src/lib/catalogue-configuration.ts`, `catalogue-legacy-baseline.ts` | These inspect historical relations. Preserve all physical FK relations during maintenance; do not hide fixtures from safety/integrity counts. Distinguish them from commercial history; never recopy mappings into fixture snapshots. |
| `src/lib/auth.ts`, registration, both password reset/forgot route families, email verification, profile, delete-user | No sign-in/account-link/session/reset/verification/profile mutation or generic deletion for fixture identity. Null password alone does not cover OAuth or reset flows. Reserve fixed email; suppress outbound mail for it. Enforce adapter/DB child guards, not only credentials provider checks. |
| Existing local-health-fixture and other fixture/test scripts | Do not reuse old create/cleanup path. New reserved IDs/markers must fail old writers. Test runners that write rolled-back fixtures are still DB writers and need separate authorization. Offline mock UI remains independent and unchanged. |

Raw analytics currently references snake_case names whereas Prisma maps these
fields differently in schema source; do not assume that query is operational.
Review its actual schema compatibility when adding the fixture exclusion. Do not
expand Phase 8E into unrelated query repairs or claim runtime verification.

Shared server helpers should provide ordinary-order/user predicates and a strict
fixture classifier, but helpers are not a global interception guarantee. Audit
every consumer above, including raw SQL and nested counts. Allowlist only the
local clinic list/detail/health and dedicated lifecycle commands for fixture
access. Commercial reads may use scope-preserving 404; mutation denials use a
fixed non-sensitive error, never disclose hidden fixture/patient details.

## 5. Exact proposed graph and database invariants

Plan version `FRPE04_HEALTH_V1`; fixed deterministic IDs:

| Record | Proposed fields |
| --- | --- |
| User `local-frpe04-health-v1-patient` | localFixtureKey=FRPE04_HEALTH_V1; name=`FR-PE04 TEST PATIENT`; email=`frpe04.test.patient@example.invalid`; role=CUSTOMER; nric, phone, passwordHash, emailVerified, image NULL. |
| Order `local-frpe04-health-v1-order` | Same key; orderNumber=`TEST-ONLY-FRPE04-HEALTH-V1`; userId above; partnerId=`cmx49kp80000omzcgescqvu46`; PENDING_PAYMENT/PENDING; IN_STORE_VISIT; subtotal,total,discountAmount,deliveryFee,tax=0; visitAt required by plan although nullable in schema. |
| Item `local-frpe04-health-v1-item` | orderId above; BLOOD_TEST_PACKAGE; candidate FK `cmx4a4qxg0005mzp0ghrchss8`; quantity=1; unitPrice,totalPrice=0; productId/serviceId NULL; all three purchase snapshots NULL. |
| Visit `local-frpe04-health-v1-visit` | visitNumber=`TEST-ONLY-FRPE04-HEALTH-V1`; orderId above (unique); REGISTERED; all lifecycle timestamps NULL; exact fixed note. |
| Health record (later only) | visitId above is primary/FK; data is validated JSON object; updatedAt is produced by normal health API. No initial row. |

Order/visit notes: `TEST ONLY — FRPE04_HEALTH_V1 — NON-BOOKING HEALTH EXERCISE — NO PAYMENT — NO LAB ENTITLEMENT`.
No OrderStatusHistory row in v1: schema does not require one, and no business
transition occurred. A local manifest records creation metadata without implying
a clinical audit trail. If history is later required, revise graph/version and
cleanup/tests before execution; do not add it opportunistically.

All remaining optional Order commercial fields are NULL: addressId,
addressSnapshot, promotionId, pickupAt, stripePaymentIntentId, stripeSessionId,
paymentProvider, providerTransactionId. Mandatory createdAt/updatedAt fields are
generated by Prisma/defaults. No health/collection/report/consultation time is
invented. The future operator supplies an explicit ISO scheduled test time with
offset, normalized to UTC and shown in Asia/Kuala_Lumpur; the plan freezes it.
It labels a UI exercise time, not clinical collection or a confirmed booking.

Existing schema guarantees include unique email, nullable unique NRIC, unique
order/visit numbers, unique visit.orderId, restrictive package FK, exactly one
item reference consistent with itemType, and health JSON-object/visit constraints.
New deferred guards enforce exact child counts and no relinking; existing FK
and uniqueness constraints remain intact. The plan does not permit FK disabling.

New DB invariants for fixture roots and children:

- User identity/marker and all associations immutable; no other orders, partners,
  reviews, addresses, accounts, sessions, reset tokens, email verification or
  patient-linked behavior logs. Guard standalone userId/email tables too.
- Order stays unpaid PENDING_PAYMENT/PENDING with zero amounts and null provider,
  address and promotion fields; no history and no second item/visit. Any normal
  order referencing the marked user is rejected. Any marked order referencing a
  normal user is rejected.
- PaymentAttempt insert/update denied when user OR order is fixture, including
  null orderId and reparenting. LaboratoryRequisition insert/update denied for
  fixture item; visit lifecycle advancement denied. Health is the only allowed
  ongoing data mutation through the authorized UI.
- Marker removal and changing fixed IDs/FKs to escape guards are denied. Child
  guards lock roots in a documented common order. Immutable package reference
  does not lock the catalogue forever; package drift blocks future fixture reuse
  pending review, never triggers a catalogue repair.
- Cleanup is the only supported deletion path; generic delete APIs reject.
  Transaction-local cleanup intent can coordinate triggers but is not a secret
  capability or defense against arbitrary privileged SQL. Deferred graph checks
  permit only full approved absence, never a surviving partial graph.

PaymentRecovery has no reliable fixture FK, so its prevention needs application
entry checks; do not pretend a relational trigger can infer unknown Stripe
metadata. Ordinary signed webhook errors must retain existing recovery semantics;
fixture denials take a separate branch with no provider/refund calls.

## 6. Runtime and authenticated-clinic preflight

Creation is prohibited until all checks pass, even when a matching DB clinic row
exists. Historical expected clinic is ID `cmx49kp80000omzcgescqvu46`, name
Poliklinik Wangsa Maju, type CLINIC, status APPROVED. Current browser selection
remains UNVERIFIED in prior evidence; Phase 8E does not change that result.

The dedicated local runner and handler must verify:

1. Workspace-bound Next dev process at localhost:3000 and approved launcher;
   development mode plus explicit local fixture enablement. No client body flag,
   Host header alone, NODE_ENV alone or forwarded header grants this mode.
2. Parse effective datasource in memory before any connection: PostgreSQL,
   loopback only, port 5432, exact firxt_dev, only approved schema parameter.
   Reject overrides, service files, alternate hosts and fallback URLs. Resolve
   all localhost addresses and require loopback; pin client to validated literal
   address with explicit datasource and disabled implicit env discovery/logging.
3. Read-only SQL identity transaction verifies server address, port and database.
   If the application datasource has not passed local-target validation, do not
   call auth/clinic code that might query it. Failed/unavailable checks abort.
4. Through the existing browser session, server calls requireClinic/getPartnerContext
   and verifies exact ID/name/type/approval and ownership. Return/display only
   those four fields. Reauthorize on final request and recheck clinic ownership/
   approval in the write transaction. Cookie changes before submission cannot
   be hidden by a prior CLI observation. Follow existing revocation cutoff rules;
   do not claim instantaneous cancellation of already committed operations.
5. Validate exact package/reference fingerprint, graph absence or exact match,
   schema/guard version, fixed email collision and foreign relations. Preflight
   is not a reservation; repeat relevant checks under transaction locks.

No process-memory secret extraction, cookie copying, sign-in impersonation or
diagnostic endpoint is needed. A typed `--clinic-id` or screenshot is not proof
of active authentication. Missing browser access means abort, not CLI fallback.

## 7. Future dedicated command and authenticated commit

Proposed new script name: `scripts/local-frpe04-health-fixture.ts`, separate from
the old fixture and booking/payment workflows. Exact proposed interface:

```text
node scripts/local.cjs tsx scripts/local-frpe04-health-fixture.ts prepare --local-only --fixture FRPE04_HEALTH_V1 --visit-at <ISO-with-offset>
```

This is a design example, not an available command. `prepare` performs only
read-only preflight and writes an ignored local plan/manifest under a fixed
workspace path. It cannot commit records. Reject unknown args, arbitrary paths,
package/user IDs, prices and clinical payloads. The manifest contains version,
fixed IDs, clinic/reference identity, scheduled time, guard version and package
fingerprint; never credentials, cookies or health values. Use strict allowlists,
atomic file creation and safe path resolution; reject symlink/path escape.

To bind the final operation to the authenticated clinic without exporting its
session, propose a **new local-only fixture control page and authenticated POST
handler** (for example `/partner-dashboard/local-health-fixture` and
`/api/local/health-fixture`). This is additional application scope requiring
approval, not an existing endpoint or a diagnostic endpoint. The page only
reviews the fixed plan; it is not a duplicate health form.

The running server reads the fixed manifest path, never a client-supplied path.
Require server-local enablement, loopback access, same-origin/CSRF protection and
current approved clinic session. The request includes only expected plan digest
and intent; digest is a consistency assertion, not authorization. Any local
arming state is bounded (proposed 5 minutes), one-operation and server-owned;
expiry requires explicit preparation again. It is never a transferable login
token and must not be logged. The server builds all row values itself. Reject
requests outside the prepared plan or from another clinic. GET performs no writes.

The browser's final create action starts a short Serializable transaction. Acquire
a fixed fixture advisory lock for duplicate serialization, then lock/recheck
clinic, candidate and relevant graph roots in a documented order. Read identity
inside the transaction too. Enforce all guards; create the four rows atomically
or return exact-existing-graph no-op. Existing saved health is allowed only when
valid and linked to this visit, and is never overwritten. Any partial graph,
unexpected relation, conflicting email, schema drift or package mismatch aborts.

Unique fixture keys/email/IDs make concurrent duplicates impossible. Serialization
or unique conflicts return a safe conflict, with no automatic write retry. A
fresh read may classify a committed exact graph as no-op. Failure rolls back all
inserts. A lost response or failed post-commit manifest update never implies
rollback: reconcile read-only from deterministic IDs. Never auto-delete or repair.
Confirm one scoped visit and zero forbidden relations before commit and afterward.

This two-stage command design intentionally has **no unauthenticated CLI create**.
If adding a local authenticated handler is not approved, implementation remains
blocked rather than weakening the clinic preflight. Do not auto-open URLs or
restart the application as part of preparation. Runtime-mode provisioning is a
separate reviewed launcher change; no environment changes occur in Phase 8E.

## 8. Health-form workflow

After separately authorized creation, the existing clinic list/detail uses a
permanent TEST ONLY banner, synthetic patient name and non-booking label. It must
not present the live package name through fallback or commercial prices. Display
only the existing HealthForm for this fixture; suppress lab/requisition/review
sections and also deny their direct APIs.

Reuse normal clinic authorization, strict health schema, expectedRevision,
Serializable transaction, visit parent lock and monotonic updatedAt. Fixture
allowance adds validation; it removes no existing check. Existing fields: weight,
height, systolic/diastolic pressure, health conditions, gender, smoking, alcohol,
marital/working status and race. BMI remains calculated and read-only.

Future operator-approved synthetic test input may use, for example, weight 70 kg
and height 175 cm (BMI 22.86), pressures 120/80, and a narrative explicitly stating
`Synthetic software test; not clinical history`. Choose valid existing options
or permitted unknown/null values for the other fields. These are proposed software
test values, not observations, and are not inserted by the fixture command.

GET must initially return no health row/null revision. Enter data in the actual
UI and save with that revision; then reload and compare all submitted fields and
derived BMI. A separate pinned read-only query must verify the exact visitId,
JSON and returned timestamp. Confirm unchanged four-row graph and zero payment,
history, requisition and lifecycle activity. Test stale/invalid submissions retain
edits without writes; no direct SQL health insert or automatic conflict merge.

## 9. Separately authorized cleanup

Proposed `cleanup-plan --local-only --fixture FRPE04_HEALTH_V1` only produces a
reviewable exact-ID deletion plan. Execution requires a distinct explicit approval
and local authenticated confirmation, never a creation-failure fallback. Require
the original strict manifest and expected graph version. Missing/corrupt manifest
aborts; do not reconstruct authority by name/email search.

Revalidate local identity and clinic; acquire the same fixture serialization lock
and coordinate health cleanup through `SELECT ... FOR UPDATE` on the exact visit.
Document lock order compatible with health saves; conflicts/deadlocks abort without
retry. Validate every fixed ID, marker, FK, zero amount, unpaid state, null payment
identifier and lifecycle timestamp. Allow only the optional approved synthetic
health row; inspect all other relations, not only FK enforcement:

- User: accounts, sessions, orders, reviews, behavior logs, partners, addresses,
  payment attempts, requisitions in creator/editor/submitter roles.
- Order: item/visit counts, history, payment attempts, address/promotion references.
- Item: requisition; visit: exact health row.
- Non-FK references: PasswordResetToken.userId, EmailVerification.email,
  BehaviorLog entity references/known fixture metadata and payment recovery
  identifiers where resolvable. PaymentRecovery cannot be exhaustively linked by
  schema; any suspected linkage or external side effect blocks automatic cleanup.
- No new schema relation may be ignored; schema fingerprint drift aborts.

Unexpected data is an investigation, not something to delete to make checks pass.
On approval, atomically delete exact health row if present, visit, item, order,
then user. No history is expected; if one exists, abort. No cascades relied upon,
no broad email/name/date deletions. Deferred guards accept only complete absence.
After commit verify exact absence and unchanged shared clinic/catalogue data.
Retain non-sensitive manifest/tombstone locally. Health deletion is explicitly
part of cleanup approval; no implied authorization from creating the fixture.

## 10. Threat and regression matrix (design cases, not executed)

For denial cases, zero DB/provider changes is required unless explicitly stated.
Evidence includes before/after graph counts or mocked calls as applicable; mocks
alone do not prove SQL enforcement.

| # | Setup | Expected result / abort? | Permitted changes | Required pass evidence |
| --- | --- | --- | --- | --- |
| 1 | Remote/Neon URL | Abort before DNS/connection | None | Connection factory not called |
| 2 | localhost returns any non-loopback | Abort before connection | None | Mixed IPv4/IPv6 DNS tests; pin assertion |
| 3 | Wrong URL DB or SQL current_database | Abort before writes | None | Preflight rejection and zero writes |
| 4 | Wrong configured/actual port | Abort | None | Port mismatch tests |
| 5 | Authenticated different clinic | Abort even if CLI plan matches | None | Real handler auth mocked to wrong owned clinic |
| 6 | Missing/expired session | Deny; no fallback | None | 401/403 and zero write/provider calls |
| 7 | Clinic unapproved/revoked after prepare | Abort final transaction | None | Transaction recheck and rollback |
| 8 | Retired package supplied/aliased | Abort | None | Exact retired ID rejection regardless of flags |
| 9 | Reference metadata changes after preflight | Abort; no repair | None | Fingerprint mismatch/lock race test |
| 10 | Fixed email belongs to unrelated user | Abort, never adopt | None | User unchanged including credentials |
| 11 | Exact existing full fixture graph | Success no-op | None | Stable IDs/timestamps/health; no upsert updates |
| 12 | Missing child or extra relation | Abort | None | All partial/extra graph permutations |
| 13 | Concurrent creates | One winner; loser conflict or later no-op | One four-row graph only | Real authorized SQL concurrency test + unique constraints |
| 14 | Failure before commit / lost response after commit | Rollback before commit; reconcile after uncertain commit | None or one complete graph, never partial | Fault injection at each insert/commit boundary |
| 15 | Attempt PaymentAttempt with fixture user and null orderId, or fixture order | Abort independent of status | None | Application denial + DB trigger rejection |
| 16 | Attempt requisition on fixture item | Abort even with forged PAID context | None | Route and SQL tests |
| 17 | Checkout as fixture user / fixture ID | Abort before quote/attempt/provider | None | Zero calls to upsert/provider; ordinary checkout regression |
| 18 | Signed-event-shaped webhook refers to fixture | Deny processing before fulfillment/recovery | None | Offline Stripe mock: zero order/visit/recovery/refund calls |
| 19 | Lab/visit lifecycle advancement | Abort | None | Direct API/ORM attempts rejected; timestamps stay null |
| 20 | Mixed normal+fixture analytics/list/export dataset | Exclude fixture, no query failure | Read only | Exact totals/counts and no fixture rows across raw/nested queries |
| 21 | Health stale expectedRevision | 409, abort save; preserve UI edits | None | API predicate/controller assertions; persisted row unchanged |
| 22 | Health invalid/unknown field/BMI input | 400, abort save | None | Validator and DB snapshots |
| 23 | Cleanup extra related record | Abort entire cleanup | None | Full graph preserved, including unexpected row |
| 24 | Cleanup identity/marker/manifest modified | Abort | None | Exact-ID checks; no delete delegates |
| 25 | Clear marker/reparent item or marked user to ordinary order | Abort | None | SQL UPDATE/INSERT and immutable-key tests |
| 26 | Login/reset/OAuth link/verification for fixture identity | Deny without mail/session | None | Auth/adapter/standalone-table guard tests |
| 27 | Local mode off or DB copied to nonlocal runtime | No fixture exposure or writes | None | Handler unavailable; commercial exclusions still active |
| 28 | Forged origin/plan digest/client enable flag/path traversal | Abort | None | CSRF/allowlist/path/arming tests |
| 29 | Valid authorized health save/reload | Success | Exact health row only | Values/revision/BMI persistence; zero forbidden relations |
| 30 | Normal record through each modified consumer | Preserve prior behavior | Existing authorized behavior only | Before/after ordinary booking/payment/auth/report regression |
| 31 | Cleanup races health save | Serialize or conflict; never orphan | Approved full cleanup or valid health save | Authorized real SQL lock test; no partial graph |
| 32 | Address/behavior/reset/second item insertion using raw SQL | Reject fixture relation | None | Deferred/child trigger tests and concurrent parent locks |

## 11. Required changes and validation gates

Implementation requires: two nullable discriminator columns/unique constraints;
SQL identity, immutability, child containment and deferred graph guards; generated
Prisma client; shared server predicates/classifier; local launcher/runtime gate;
new preparation/control/cleanup mechanism; updates to every consumer in section 4;
fixture-aware list/detail rendering; unchanged HealthForm logic; regression tests.
No official package/schema fields are repurposed and no ordinary payment predicate
is weakened. Existing data must remain unmarked. Migration must refuse reserved
identity collisions, not overwrite/backfill users. Check locks and deployment
compatibility before applying anything; no migration approval is implied here.

Offline tests required in Phase 8F: strict plan/parser/DNS/identity mocks, graph
classifier and idempotency, exact denial ordering, all consumer allowlists,
auth and provider zero-side-effect assertions, report fixtures, UI banner/health
only behavior, and full existing health/requisition/readiness/mock regressions.
Use env-discovery-disabled test config and mocked DB/provider modules. No test may
import the executable fixture CLI's main routine or connect implicitly.

Offline tests cannot prove triggers, deferred constraints, serialization, rollback
or deployed schema compatibility. Before actual fixture creation, separately
authorize local disposable-database migration/integration/race tests. Do not use
firxt_dev as an unreviewed destructive test target. No DB-write scenarios ran here.

## 12. Outstanding approvals, risks and Phase 8F plan

Explicit decisions required:

1. Approve exact legacy package as reference-only, null snapshots, zero storage
   placeholders and non-commercial UI wording. Rejecting this blocks the design.
2. Approve User/Order markers, SQL guards/migration scope and broad consumer/auth/
   reporting changes. Approve omission of OrderStatusHistory in v1.
3. Approve local-only authenticated control page/handler and launcher gate, including
   proposed five-minute preparation lifetime and no CLI authentication bypass.
4. Approve offline implementation/test scope separately from migration application,
   disposable-DB tests, actual fixture creation and later cleanup.
5. Before execution, obtain safe authenticated clinic access, explicit scheduled
   test time and operator-approved synthetic health inputs.

Main risks: missed raw/nested/new consumers, auth adapter side effects, recovery
paths without FKs, fixture identity laundering, trigger concurrency, and database
copies read by older application versions. Mitigate with the inventory and SQL
tests; never run the fixture with an older/unreviewed application. Shared schema
changes have a wider maintenance cost than the four inserted rows. If that scope
is unacceptable, retain the existing isolated mock harness; do not run the old
fixture script as a shortcut.

Recommended Phase 8F, only after explicit approval: implement schema/migration
artifacts (do not apply them), discriminator helpers and containment guards;
implement local preparation/authenticated control and separate cleanup code;
update fixture rendering without duplicating HealthForm; add/run offline tests
and type checks; produce a reviewable migration/consumer diff and validation
report. Stop before database connections/writes, migration execution or fixture
creation unless those operations receive distinct explicit authorization.

**No-change confirmation:** Only this design document was created. No application
source, schema, migrations, existing scripts, environment, catalogue or database
records changed. No database connection, fixture/test execution, migration, seed,
reset, cleanup, provider/webhook call, payment, requisition, clinical data entry,
restart, commit, push or deployment occurred. No credentials were read or exposed.
The existing passing tests and workspace work were preserved; no new pass is claimed.
