# FR-PE04 local test fixture eligibility investigation

15 December 2026. Read-only database investigation; documentation is the only change.

## Finding

Poliklinik Wangsa Maju is eligible as a clinic, but none of the six persisted
packages satisfies both current booking eligibility and this clinic's participation
requirements. The four official definitions exist; all are inactive, have zero
linked laboratory tests and have no link to this clinic. The two existing clinic
links refer to an unsupported legacy package and the explicitly retired test package.

No existing active official package is available to associate. Adding a clinic
link alone would not resolve the activation and laboratory-readiness blockers.

## Evidence and safety boundary

The local development configuration used by `dev:local` was consumed in memory
solely to initialize the connection; credential components were not inspected,
displayed, copied into this report or changed. Before connection, the protocol,
loopback hostname, port, database and permitted query parameters were checked;
localhost resolution was checked for loopback addresses only. No fallback target
was used. Runtime identity was then verified in a Repeatable Read transaction
with `SET TRANSACTION READ ONLY` before any catalogue query:

| Check | Observed result |
| --- | --- |
| Server address | `::1` (permitted loopback) |
| Server port | `5432` |
| Database | `firxt_dev` |
| `transaction_read_only` | `on` |

Queries selected clinic eligibility and all six package definitions with their
laboratory links and target-clinic links. No patient, order, payment or health
records were queried. Laboratory codes were used only for a nonblank boolean,
not printed or interpreted as Gnosis mappings. This is point-in-time evidence,
not a reservation against subsequent changes. No app login, booking, webhook,
fixture, seed or catalogue configuration operation was executed.

## Clinic eligibility

| Property | Observed value |
| --- | --- |
| ID | `cmx49kp80000omzcgescqvu46` |
| Name | Poliklinik Wangsa Maju |
| Type/status | `CLINIC` / `APPROVED` |
| Owning account role | `PARTNER` |

The clinic passes `eligibleClinic`. Actual API access additionally requires an
authenticated PARTNER session, selected active business and current ownership
checks through `requireClinic`; a database role observation is not a verified
browser session. No owner identity or credentials are included here.

## All persisted package candidates

All six rows are `APPROVED`. Approval alone does not establish bookability.

| Package and ID | Classification and observed state | Target-clinic link | Exact result |
| --- | --- | --- | --- |
| Comprehensive Health Screening Package — `cmx4a4qxg0005mzp0ghrchss8` | Active, PRIVATE, owned by this clinic; slot and catalogue version null; zero definition labels, four linked active coded labs | Available; `cmx4a4qxl000cmzp0othou1i8` | Clinic/link pass. Fails official slot, null-owner and current-version predicates. Empty definition labels also fail `packageReady`. Active/approved does not override these failures. PRIVATE is descriptive here, not a separate predicate in `availableCatalogue`. |
| TEST ONLY – Basic Blood Screening — `cmx5ppw7m0001mz2880xkvigk` | Inactive, SHARED, owner null; slot/version null; zero definition labels, four linked active coded labs; exact `RETIRED_TEST_PACKAGE_ID` | Available; `cmx5pqfp9000amz28bkkdqcfj` | Fails official slot/version, active and readiness requirements. Retained historical link is not permission to book or reactivate. |
| The "Heart and Stroke" Silent Killer — `cmx8jfslg0001mzq8vu9s4kyd` | Official slot 1; inactive; 10 definition labels, zero lab links | Absent | Official identity passes. Fails active, `packageReady` and available clinic association. |
| Essentials — `cmx8jfslp0003mzq80l6f2xzz` | Official slot 2; inactive; 24 definition labels, zero lab links | Absent | Official identity passes. Fails active, `packageReady` and available clinic association. |
| The "Sweet Control" — `cmx8jfsls0005mzq89iitgks1` | Official slot 3; inactive; 5 definition labels, zero lab links | Absent | Official identity passes. Fails active, `packageReady` and available clinic association. |
| Bundle: Total Package — `cmx8jfslv0007mzq8sa0gngi7` | Official slot 4; inactive; 28 definition labels, zero lab links | Absent | Official identity passes. Fails active, `packageReady` and available clinic association. |

All four official rows have owner null, SHARED visibility and version
`workbook-suggest-2026-12-03-abo-excluded`. Their readiness failure is established
by their empty linked-test sets; this investigation does not claim that no usable
laboratory records exist elsewhere. The four legacy linked lab names are
Full Blood Count (FBC), HbA1c (Glycated Haemoglobin), Lipid Profile and Liver
Function Test (LFT). Similar names are not authority to map them to official
definition labels or infer equivalence of panels and individual tests.

## Source of truth and association rules

- [Approved definitions](../src/lib/approved-blood-test-catalogue.ts) pin the
  four workbook-derived slots and the reviewed ABO exclusion. They also identify
  the retired test row. These are definitions, not automatically active offers.
- [Catalogue predicates and mutation validation](../src/lib/blood-test-catalogue.ts)
  define `officialCatalogue`: slot in 1–4, owner null and exact current version.
  `availableCatalogue` adds active=true and APPROVED. Visibility is set SHARED by
  the official writer but is not an additional read predicate in these objects.
- [Readiness](../src/lib/catalogue-readiness.ts) requires nonempty unique labels,
  exact-name resolution to one active lab with a nonblank code per label, no
  excluded ABO label, matching linked-lab count and unique linked lab IDs.
  `packageReady` checks the package's linked labs. Admin editing resolves against
  the lab catalogue and refuses activation when resolution fails.
- [Booking quote](../src/lib/payments/quote.ts) requires an available official
  package, `packageReady`, one blood-test item of quantity one, an explicit clinic
  selection and an available `ClinicPackage` for an approved CLINIC.
- `setParticipation` allows an authenticated ADMIN or the owning PARTNER to
  associate an official package with an approved clinic. The schema enforces a
  unique `(clinicId, packageId)`. Association does not require activation or
  readiness at that moment; checkout does. Thus an official inactive definition
  can legitimately be associated, but doing so does not make it bookable.
- [Catalogue provisioning](../src/lib/catalogue-configuration.ts) deliberately
  creates inactive definitions without clinic links and preserves historical
  relationships when retiring the test package. The observed state is consistent
  with that design; current rows alone do not prove who ran it or when. Its
  already-provisioned branch does not populate tests or transfer participation.
  Rerunning provisioning is not the remedy and was not attempted.

## Appointment creation versus listing

The existing production visit writer in
[Stripe webhook handling](../src/app/api/webhooks/stripe/route.ts) belongs to paid
fulfillment. Its `ensureClinicVisit` recovery path requires PAID, a CLINIC order,
IN_STORE_VISIT and a service or blood-test item. This code's existence does not
establish that the gateway is configured or operational. It must not be invoked
with fabricated payment evidence for testing.

[Appointment scope](../src/lib/clinic-appointments.ts) is intentionally broader:
the visit's order must belong to the selected clinic, be IN_STORE_VISIT and have
a BLOOD_TEST_PACKAGE item with a non-null package ID. The
[listing API](../src/app/api/clinic/appointments/route.ts) applies that scope after
authorization, orders by appointment date then ID, and paginates 20 rows.
It does not require PAID, an active/official package, current participation,
a health record, a requisition or a particular visit status. This supports
historical visibility and does not authorize a new booking.

At schema level, the patient and clinic are reached through the visit's unique
order; the package item belongs to that order. There is no separate visit-to-item
foreign key. A limited local fixture could directly create an explicitly unpaid
PENDING_PAYMENT/PENDING order and REGISTERED visit, with a marked synthetic date,
without changing listing or payment rules. That is not production fulfillment.
For the previously requested fixture, current package/association eligibility
must still be preserved, which the present data cannot satisfy.

## Requisition payment guard is separate

[Draft POST](../src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts)
reauthorizes the clinic inside a transaction, scopes the visit/item, verifies the
pinned template and validates the historical purchase snapshot. Cancelled or
refunded orders are rejected; paymentStatus other than PAID returns 422
`Paid order required`; PAID combined with PENDING_PAYMENT returns 409. Submitted
requisitions cannot be recreated. A valid historical test snapshot and package
name/quantity/prices are required even after payment checks pass.

An unpaid visible appointment therefore cannot create or edit a requisition
draft. A current catalogue link cannot satisfy this payment guard. No paid flag,
fake transaction, pre-created draft or shared-code bypass is an acceptable fix.

## Existing test mechanisms and minimum next action

[local-health-fixture.ts](../scripts/local-health-fixture.ts) provides a local-only
unpaid health-form fixture with a manifest, transaction and explicit no-payment
marker. It creates no requisition or initial health row. However, it checks slot 1,
owner/approval/visibility only: it does not enforce current catalogue version,
activation, `packageReady` or clinic participation. It also omits historical test
snapshots and a scheduled date, uses a generated email rather than the requested
fixed email, and its existing-visit shortcut does not fully validate an incomplete
fixture graph. It has a destructive cleanup mode. It was inspected, never run;
its `check` success would not establish the requested eligibility.

The [isolated browser harness](../playwright.requisition-offline.config.ts) uses
synthetic intercepted APIs and Vite with environment discovery disabled. It can
exercise requisition UI states without database writes or payment fabrication in
persisted records. Its mock PAID response is test data, not proof of real payment
or integrated workflow success. This existing alternative needs no production
business-rule changes; no harness test was run during this investigation.

To create the requested database fixture safely, obtain separately scoped local
authorization to complete one existing official package's reviewed lab linkage,
validate readiness and activate it, then create an available clinic association
through the authorized participation workflow. Prefer a suitable existing
definition; selecting the shortest definition is not clinical approval. Do not
invent codes, weaken exact-match checks, modify the legacy package or reactivate
the retired row. If verified laboratory mappings cannot be supplied, stop there.

Separately authorize hardening/replacing the local fixture utility to enforce
these predicates, fixed-email idempotency, full existing-graph validation,
transactional rechecks and post-write listing verification. A future explicitly
unpaid fixture can then test appointment/health visibility without changing
production business rules, but requisition draft creation remains unavailable
without legitimate payment or an isolated mock harness. The present read-only
request authorizes none of these data or implementation changes.

Only this report was created. No database records, application code, environment,
packages, associations, schema or migrations changed. No Neon/remote connection,
payment operation, clinical data creation, commit, push or deployment occurred.

**Recommendation: REQUIRES APPROVAL.** The requested database fixture is currently
blocked by package readiness and participation. Use the existing isolated mock
harness for UI testing while the separately scoped local prerequisites are reviewed.
