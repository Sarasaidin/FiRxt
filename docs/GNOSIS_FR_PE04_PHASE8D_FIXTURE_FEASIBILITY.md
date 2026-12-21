# Phase 8D: local synthetic fixture feasibility

16 December 2026, Asia/Kuala_Lumpur. Read-only investigation.

## 1. Executive conclusion: BLOCKED

**There is no currently verified, safe, reusable fixture path that meets all of
the requested conditions.** The existing application can list an unpaid visit
and save its health information without a ready package or payment. That proves
technical reachability, not booking validity or sufficient test isolation.

No current package passes normal booking eligibility. A local-only health fixture
script exists, but its incomplete target checks, weak idempotency and absence of
an enforced test-record boundary make it unsuitable for this exact request as-is.
The authenticated clinic selection is also UNVERIFIED.

This does **not** mean health-form testing intrinsically requires activating an
official package or paying. A separately approved, purpose-built non-booking
fixture could potentially use an existing non-retired package solely as a
relationship reference. Its permitted package choice, representation and isolation
must first be defined and implemented. No such exception or mapping is inferred
from a permissive listing query. No patient, appointment or health data was created.

## 2. Runtime and database baseline

Fresh Windows read-only inspection confirmed the same process chain as Phase 8C:

| Evidence | Current observation |
| --- | --- |
| Application listener | PID 29760, `::1:3000` |
| Next parent | PID 29300; listener and parent classified as Next/workspace processes |
| Local launcher ancestor | PID 9088, `scripts/local.cjs` classification |
| Existing application sockets | Five established connections to `::1:5432`, source ports 54244–54247 and 56872 |
| Independent SQL identity | `::1`, port 5432, database `firxt_dev` |
| Independent transaction mode | Repeatable Read, `transaction_read_only = on` |

No runtime difference from the completed Phase 8C baseline was observed.
[Phase 8C](GNOSIS_FR_PE04_PHASE8C_DATABASE_RUNTIME_VERIFICATION.md) additionally
correlated those application sockets with PostgreSQL database names; that
server-session correlation was not rerun in Phase 8D.

The diagnostic consumed `.env.development.local` in memory, the source used by
[local.cjs](../scripts/local.cjs). Before connecting it required PostgreSQL
protocol, exact `localhost:5432/firxt_dev`, no query parameters other than
`schema=public`, and exclusively loopback localhost DNS results. It pinned its
own connection to `::1`, disabled Prisma environment discovery/logging, used an
explicit datasource, and set the transaction READ ONLY before SELECTs. Identity
was validated before other queries. The independent client was disconnected.
No URL or credentials were displayed. This separate client is not the running
application's Prisma singleton. No launcher, fixture or test utility was executed.

## 3. Clinic context

Fresh local database evidence, restricted to the requested fields:

| Business ID | Name | Type | Approval status |
| --- | --- | --- | --- |
| `cmx49kp80000omzcgescqvu46` | Poliklinik Wangsa Maju | CLINIC | APPROVED |

**Currently authenticated selected business: UNVERIFIED.** Browser discovery for
the existing localhost dashboard returned `The browser access host is unavailable`.
No cookie/token extraction, replacement login, browser navigation or impersonated
request was attempted. The database row does not prove browser selection.

[getPartnerContext](../src/lib/active-partner.ts) resolves owned businesses using
the authenticated user and active selection, with a single-business fallback only
when no selection exists. [requireClinic](../src/lib/catalogue-api.ts) additionally
requires PARTNER role, ownership and APPROVED CLINIC. The existing
`GET /api/partner/active` can establish selected ID/name/status through the existing
session; its response does not include type. Type can then be joined by the exact
returned ID to a read-only local lookup. Return only those four fields. A 200 alone
does not establish identity. This evidence remains required before UI verification.

## 4. Current package and catalogue readiness

All six persisted package rows were freshly queried with definition labels,
linked laboratory status and target-clinic links. All six have APPROVED status.
Lab codes were reduced to nonblank booleans; no code was printed or interpreted
as a Gnosis mapping.

| Package / ID | Current identity and state | Labs / target-clinic participation | Booking result |
| --- | --- | --- | --- |
| Comprehensive Health Screening Package / `cmx4a4qxg0005mzp0ghrchss8` | Active, PRIVATE, target-clinic-owned; slot/version null; zero definition labels | Four active labs with nonblank codes; available link `cmx4a4qxl000cmzp0othou1i8` | Fails official slot, null-owner, current-version and packageReady requirements. Clinic link alone passes. |
| TEST ONLY – Basic Blood Screening / `cmx5ppw7m0001mz2880xkvigk` | Inactive, SHARED, owner null; slot/version null; zero labels; explicitly retired | Four active coded labs; available link `cmx5pqfp9000amz28bkkdqcfj` | Fails official identity, activation and readiness; retirement independently excludes reuse. Do not activate or use it. |
| The "Heart and Stroke" Silent Killer / `cmx8jfslg0001mzq8vu9s4kyd` | Slot 1, inactive, SHARED, owner null, current version; 10 labels | Zero lab links; no clinic link | Official identity passes; activation, readiness and participation fail. |
| Essentials / `cmx8jfslp0003mzq80l6f2xzz` | Slot 2, inactive, SHARED, owner null, current version; 24 labels | Zero lab links; no clinic link | Same three failures. |
| The "Sweet Control" / `cmx8jfsls0005mzq89iitgks1` | Slot 3, inactive, SHARED, owner null, current version; 5 labels | Zero lab links; no clinic link | Same three failures. |
| Bundle: Total Package / `cmx8jfslv0007mzq8sa0gngi7` | Slot 4, inactive, SHARED, owner null, current version; 28 labels | Zero lab links; no clinic link | Same three failures. |

Current version is `workbook-suggest-2026-12-03-abo-excluded`. The legacy and
retired rows link Full Blood Count (FBC), HbA1c (Glycated Haemoglobin), Lipid Profile
and Liver Function Test (LFT). These names do not authorize equivalence with the
official labels. No global laboratory mapping audit or inference was performed.
The results match the earlier blocker report; no eligible package appeared.

[officialCatalogue / availableCatalogue](../src/lib/blood-test-catalogue.ts)
require slots 1–4, null owner and current version, then active and APPROVED.
Visibility is not a separate read predicate, although the official writer sets
SHARED. [packageReady](../src/lib/catalogue-readiness.ts) requires nonempty unique
labels, an exact-name match to one active coded linked lab per label, no excluded
ABO label, equal lab/label counts and unique lab IDs. Empty labels or lab links
therefore fail without needing to guess any mapping.

[quoteCheckout](../src/lib/payments/quote.ts) requires that eligible package,
readiness, an explicit approved clinic with available ClinicPackage, one package
item of quantity one, official price and a positive bounded total. It rejects
blood-test promotions. Participation can be configured independently of activation
by authorized admin/owner operations, but it does not confer booking readiness.
No catalogue or participation operation was invoked.

Fresh read-only counts: **0** appointments matching this clinic's listing scope;
**0** users with `frpe04.test.patient@example.invalid`. Counts establish absence
at inspection time, not a reservation against later changes.

## 5. Appointment and health API requirements

| Operation | Current requirements and boundaries |
| --- | --- |
| List | `requireClinic`; ClinicVisit → Order for selected clinic, IN_STORE_VISIT, at least one BLOOD_TEST_PACKAGE item with non-null package FK. No PAID, current catalogue, participation or visit-status filter. Date then ID order; 20 rows per page. |
| Open/detail GET | Same scoped visit and authorization; returns health plus nullable healthRevision. Existing patient name/NRIC comes through Order.user. No payment gate. |
| Save health PATCH | Same scope; strict `{expectedRevision,data}` envelope; parent visit lock, transactional clinic reauthorization, revision equality, Serializable transaction and conditional update/create. No payment or catalogue readiness gate. |
| Requisition creation/edit | Separate paid/state and historical snapshot guards; unpaid creation returns 422. A visible visit is not permission to create a draft. |
| Finalization/printing | Existing readiness restrictions remain blocked and outside this objective. |

Sources: [appointment scope](../src/lib/clinic-appointments.ts),
[listing](../src/app/api/clinic/appointments/route.ts),
[detail/health](../src/app/api/clinic/appointments/[id]/route.ts),
[health schema](../src/lib/appointment-health.ts), and
[requisition route](../src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts).
The appointment page mounts both HealthForm and RequisitionDrafts; it is not a
dedicated test-only health page. Opening it does not authorize draft creation.

Health supports the existing 11 fields only: weight, height, systolic, diastolic,
healthConditions, gender, smokingStatus, alcoholConsumption, maritalStatus,
workingStatus and race. Measurements are positive finite numbers up to 1000;
blood pressures are positive integers up to 500; narrative is trimmed and limited
to 5000 characters; choices use listed values. Fields may be omitted or null.
BMI is derived, not accepted input. First save asserts null revision; stale saves
conflict and require explicit reload. This phase supplied no observations.

The discovered production visit creation paths are in the
[Stripe webhook](../src/app/api/webhooks/stripe/route.ts); paid fulfillment and its
recovery checks cannot be invoked as an unpaid fixture mechanism. No supported
production unpaid-appointment creation endpoint was found in the inspected paths.

Three distinct cases must remain separate:

1. A directly inserted graph can satisfy list/health predicates while failing
   normal booking eligibility. Database acceptance alone is insufficient.
2. A production booking must satisfy quote, participation and payment/fulfillment
   rules. Current packages fail; paying is also outside this test objective.
3. An explicitly isolated synthetic fixture is a separate test mechanism, not a
   production booking. A CLI with local checks exists, but adequate safeguards for
   this requested scenario have not yet been established.

## 6. Existing fixture script assessment

[local-health-fixture.ts](../scripts/local-health-fixture.ts) was read, never run,
including its default check mode. **Needs hardening; do not reuse as-is.**

Useful existing safeguards include a loopback-target check, server identity query,
synthetic IDs and manifest, unpaid markers, one transaction, no initial health or
requisition, and parent locking during cleanup. However:

- Selects slot 1 and tests null owner/APPROVED/SHARED, but does not enforce current
  version, activation, readiness or participation, inside or outside transaction.
  Its check-success message therefore does not establish booking eligibility.
- Resolves clinic by name rather than requiring the independently verified ID
  and current authenticated clinic match.
- Uses a random email/name rather than the requested fixed identity; no scheduled
  `visitAt`; omits includedTestsSnapshot. Snapshot omission is not a health/list
  blocker, but must be explicitly defined for a non-clinical fixture, not silently
  treated as a genuine purchased entitlement.
- Existing-visit shortcut verifies only limited IDs/scope and returns before
  checking the full graph, patient identity, payment state and target eligibility.
- Manifest validation checks a prefix, not a strict unique role-to-ID graph;
  concurrency, fixed-email collisions and interrupted-manifest recovery need tests.
- Local URL validation does not itself validate DNS, pin the diagnostic target,
  or explicitly suppress Prisma environment discovery. Strengthen these guards.
- TEST ONLY notes are descriptive; no dedicated persisted test discriminator or
  enforced exclusion from downstream production workflows was found. Unpaid state
  blocks current requisition creation but is not immutable test isolation.
- Cleanup deletes health/visit/history/item/order/user. It checks several exact
  markers and payment fields, but does not establish a complete no-extra-relations
  invariant or explicitly assess every requisition and user relation before deletion.
  Foreign keys may reject deletion; they are not a substitute for safe cleanup design.

Required changes depend on the chosen mode: a booking-eligible fixture must enforce
all package predicates, while an approved non-booking fixture needs an explicit
different package-reference contract and enforced containment. Do not silently
weaken checks and call that hardening. Both modes need fixed-email collision
handling, scheduled date, exact graph validation on reruns, transactional rechecks,
safe recovery and a separate cleanup command requiring explicit authorization.
No dedicated tests for this CLI were found in the repository search.

The [Playwright mock](../e2e/requisition-ui/mock-patient.spec.ts) retains state in
test-process memory with intercepted APIs. Its synthetic PAID value is not persisted
payment. Vite disables environment discovery; it cannot create an actual dashboard
record. Other local database checks perform writes even when rolled back, and are
not permissible read-only diagnostics or persistent UI fixtures. None was run.

## 7. Minimum candidate graph (not an approved executable fixture)

Schema source: [schema.prisma](../prisma/schema.prisma). No package ID is selected
for creation. The existing active legacy row is a possible subject of a future
non-booking-reference decision only; it is not an eligible official offer.

| Record | Required fields, proposed values and constraints |
| --- | --- |
| User: exactly one | Unique email `frpe04.test.patient@example.invalid`; name `FR-PE04 TEST PATIENT`; CUSTOMER; nric/phone/passwordHash/emailVerified/image null. ID has cuid default; timestamps generated. No Account, Session or credentials. Unique nullable NRIC must remain null. |
| Order: exactly one | Unique synthetic orderNumber; userId and existing clinic partnerId FKs; required integer subtotal/total; PENDING_PAYMENT/PENDING; IN_STORE_VISIT; explicit synthetic scheduled visitAt in an agreed timezone. Required ID/timestamps generated or exact manifest IDs. discountAmount/deliveryFee/tax default zero. Price policy remains unresolved until the fixture contract is chosen; no invented paid amount. |
| OrderItem: exactly one | orderId FK; BLOOD_TEST_PACKAGE; existing non-retired bloodTestPackageId FK; quantity 1; required integer unitPrice/totalPrice; productId/serviceId null. Snapshot name/preparation/tests policy explicitly approved; never fabricate included tests. |
| ClinicVisit: exactly one | Unique visitNumber and unique orderId FK; REGISTERED; TEST ONLY notes. No separate clinic or patient FK: both are reached through Order. All collection/report/consultation/check-in timestamps null. |
| OrderStatusHistory: optional at schema level, proposed one | orderId, PENDING_PAYMENT, fixed test marker; generated id/createdAt; createdBy null unless an approved attributable source exists. Existing script creates this fifth row. It is not payment evidence. |
| ClinicVisitHealthRecord: none initially | First authorized UI save creates one row with visitId primary/FK, JSON object data and updatedAt. No health record generated by fixture. |
| Payment/requisition and unrelated records | None. Stripe/provider identifiers null; no PaymentAttempt, LaboratoryRequisition, addresses, promotions or other patient records. |

The minimal core is four rows, plus the proposed history row and a later health
row only after an approved manual save. Existing clinic/package/lab/link rows must
not be modified. Order/visit notes and identity should explicitly state TEST ONLY,
NOT A CONFIRMED BOOKING, NO PAYMENT, NOT A LAB REQUEST; notes alone are not a guard.
Do not copy unrelated package entitlements or invent a replacement package name
that masquerades as a historical purchase.

Migration source adds an exactly-one-item-reference CHECK consistent with
BLOOD_TEST_PACKAGE → package FK and null product/service references. Health JSON
must be an object and its visit FK is restrictive. Package slot and clinic/package
uniqueness constraints also exist. These were inspected as source; deployed
constraint/trigger parity was not independently audited in Phase 8D. Validate that
parity before any later write. Optional snapshots/dates in schema do not imply
they are sufficient for booking or requisition validation.

## 8. Exact unresolved blockers and smallest decision

1. Safe authenticated browser access and selected clinic ID/name/type/status proof.
2. No eligible current booking package; retired package excluded absolutely.
3. No sufficiently hardened, explicitly accepted non-booking fixture mechanism
   for this exact graph. Existing CLI markers do not enforce containment.
4. No chosen package-reference, snapshot/amount representation or test-isolation
   contract; no approved scheduled test time or health test inputs.

The smallest scope-preserving decision is whether the technical/product owner
authorizes designing a **local-only, non-booking health fixture** that references
an identified existing non-retired row without representing purchased lab
entitlement, together with safeguards against payment, fulfillment and lab use.
That decision could avoid official mapping/activation changes entirely. It is not
yet an implemented capability. If adequate containment requires application/schema
changes, obtain separate scope approval; do not hide them in a fixture script.

Alternatively, approved lab mappings, activation and participation can establish a
normal eligible package, but those changes are expressly outside this task and
are not the minimum prerequisite inherent to saving health. No Gnosis clinical
decision is invented merely to advance UI testing.

## 9. Phase 8E plan: gated, not ready to execute

Because the current path is blocked, there is no authorized insertion recipe.
After the decision above and separate implementation/write approval:

1. Review and test the chosen local fixture implementation offline, including
   invalid target, wrong clinic, retired package, graph drift, duplicate/concurrent
   runs, existing fixed email, interrupted manifest, and containment failures.
2. Revalidate `localhost:5432/firxt_dev`, loopback resolution and live server
   identity; verify the authenticated clinic against the exact ID above. Re-read
   the selected package and any approved eligibility predicates. Stop on mismatch.
3. Choose exact synthetic IDs/unique order and visit numbers, the fixed identity,
   explicit visitAt and approved price/snapshot policy. Record these in a strict
   local manifest. No copying real patient data or inventing lab mappings.
4. Create only the four core rows and approved history row in one Serializable
   transaction. Recheck targets inside it and use unique email/IDs to prevent
   duplicates. An existing exact full graph is a no-op; any partial/conflicting
   graph aborts without repairs. Validate scope/counts before commit. Errors roll
   back all inserts; a lost response requires read-only reconciliation, not blind
   retry or automatic cleanup. Preserve any existing saved health on reruns.
5. Post-commit read-only checks: exact-ID graph and count one; correct clinic,
   package, scheduled date and unpaid states; null payment identifiers; zero
   attempts/requisitions; no initial health; unchanged catalogue. Query the actual
   appointmentScope and verify list/detail through the authenticated UI. Do not
   delete unrelated appointments to force the overall dashboard count to one.
6. Under separately authorized test input, open only the synthetic visit, enter
   the existing health form, and save using its returned revision. Reload and
   verify UI values and exact visit health JSON/updatedAt in a read-only transaction.
   Verify BMI derivation and that payment/requisition counts remain zero. No direct
   SQL health write, checkout, webhook or requisition POST belongs in this test.
7. Cleanup requires separate explicit approval. Lock the exact visit using the
   health protocol; verify the full manifest graph, markers, unchanged unpaid
   states and all related-record counts. Abort on unexpected relations/payment/
   requisition or identity drift. Delete only approved fixture dependents and
   parents atomically in FK order, including synthetic health only if authorized.
   Never broad-delete by name/email or touch clinic/catalogue records. Retain a
   non-sensitive cleanup manifest and verify exact absence afterward.

These steps are requirements for a future concrete plan, not approval to run the
current script or to bypass any production predicate. Phase 8D ends here.

## 10. No-change confirmation

Only this report was created. No database records, application source, existing
scripts, environment/configuration, catalogue, associations, payment or production
data were changed. No migrations, seeds, resets, cleanup scripts, fixture commands,
tests, restarts, commits, pushes or deployments ran. SQL was limited to identity,
catalogue/clinic reads and aggregate counts in a verified read-only transaction.
No remote/Neon connection, secret disclosure, clinical input, patient creation,
appointment creation or health save occurred. Existing work was preserved.
