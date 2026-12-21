# Phase 8A: actual local clinic dashboard inspection

15 December 2026. Read-only inspection and proposed plan. No database records
were created, updated or deleted. Only this document was added.

## 1. Environment and database identity

The user reported a running application at `http://localhost:3000/partner-dashboard`.
During this inspection, neither `127.0.0.1:3000` nor `[::1]:3000` accepted a TCP
connection. A Windows listener query found no port 3000 listener. Sanitized Node
process inspection found no identifiable Next server or local runner for this
workspace. Initial restricted process inspection was denied; an approved
read-only process/listener inspection succeeded without printing command lines.

Consequently, **the database of the user's running application and its selected
clinic session could not be verified**. This does not establish that the earlier
browser session used a remote database, nor that it used the local one. No server
was started/restarted and no HTTP dashboard/API/auth request was issued. This
avoids accidentally causing an unverified application to contact a remote database.

The separate guarded inspection connection was verified as follows:

| Evidence | Result |
| --- | --- |
| Configuration source | `.env.development.local`, the explicit source used by `scripts/local.cjs` |
| Before connection | PostgreSQL protocol, permitted loopback hostname, port 5432, exact `/firxt_dev`, only public-schema parameter; localhost DNS results restricted to loopback |
| Runtime server address | `::1` |
| Runtime port | `5432` |
| Runtime database | `firxt_dev` |
| Transaction mode | Repeatable Read, `SET TRANSACTION READ ONLY`; `transaction_read_only = on` verified before data reads |

Configuration was consumed in memory for connection initialization. No credentials
or connection strings were printed, requested, copied into a file or changed.
Remote/Neon connections were never attempted. This connection's identity must not
be presented as proof of an unavailable application's effective configuration.

### Application environment sources

[Prisma schema](../prisma/schema.prisma) uses `DATABASE_URL`; the
[Prisma singleton](../src/lib/prisma.ts) constructs its client from that runtime
configuration. `NODE_ENV` controls development logging and client caching.
`package.json` distinguishes plain `dev` (`next dev`) from `dev:local`
(`node scripts/local.cjs next dev`). The latter reads `.env.development.local`,
validates its local target, explicitly supplies DATABASE_URL to the child, and
binds Next to localhost. It does not itself run the SQL identity check used here.

Inspection of the installed `@next/env` loader shows plain development startup
preserves existing process values first, then resolves `.env.development.local`,
`.env.local`, `.env.development`, `.env` in that order. Production startup uses
the corresponding production filenames. Files on disk alone therefore cannot
prove an already-running process's values. No alternate environment file was
opened and no remote target was tested.

Authentication uses `NEXTAUTH_SECRET` and optionally `GOOGLE_CLIENT_ID` /
`GOOGLE_CLIENT_SECRET`; the local wrapper supplies `NEXTAUTH_URL` and
`NEXT_PUBLIC_APP_URL`. Other routes reference Stripe, Brevo, Resend and mail
configuration, but those values are unrelated to listing eligibility and were not
inspected or exercised. No credential provisioning or authentication change is
needed or authorized by this phase.

## 2. Dashboard retrieval and exact empty-list finding

[Dashboard](../src/app/(partner)/partner-dashboard/page.tsx) resolves the active
owned partner, redirects if not approved and renders `Appointments` for CLINIC.
Its separate PAID/last-30-days KPI query does **not** filter the appointment list.

[Partner context](../src/lib/active-partner.ts) uses the authenticated user's
owned businesses and `firxt-active-partner` cookie. With no cookie and exactly
one owned business it selects that business; an invalid/foreign cookie does not
fall back to another business. [requireClinic](../src/lib/catalogue-api.ts)
requires a PARTNER session and rechecks ownership, CLINIC type and APPROVED status.

[Appointments](../src/components/clinic/appointments.tsx) requests
`GET /api/clinic/appointments?page=1`. The
[API](../src/app/api/clinic/appointments/route.ts) applies
[appointmentScope](../src/lib/clinic-appointments.ts):

```text
ClinicVisit.order.partnerId = selected clinic
ClinicVisit.order.fulfillmentType = IN_STORE_VISIT
ClinicVisit.order.items contains an item with:
  itemType = BLOOD_TEST_PACKAGE
  bloodTestPackageId IS NOT NULL
```

Results sort by visitAt ascending (null last), then visit ID. Each page displays
20 rows; an extra row determines hasMore. There is no payment, visit-status,
current package-activation, clinic-link or requisition filter in this read query.
API authorization/fetch failures produce an error display, not the empty-list
message. A later empty page can also show that message; initial load uses page 1.

Read-only counts for `cmx49kp80000omzcgescqvu46`:

| Observation | Count |
| --- | --- |
| Orders belonging to this clinic | 0 |
| ClinicVisit rows whose order belongs to this clinic | 0 |
| Visits matching the exact listing predicate | 0 |
| Users with `frpe04.test.patient@example.invalid` | 0 |

The clinic is Poliklinik Wangsa Maju, CLINIC / APPROVED, with an owning PARTNER
account. **There are no persisted visits to retrieve for this clinic in the
verified local database.** This is the exact local data reason, not a payment
filter or a frontend rendering failure. If the reported browser session targets
this database and clinic, it explains its empty list. That live-session premise
remains unverified. The Playwright mock exists only in its test process and
cannot populate this database or ordinary dashboard.

## 3. Required models, fields and constraints

The relationship is User -> Order <- Partner; Order -> OrderItem ->
BloodTestPackage; Order -> ClinicVisit -> optional HealthRecord. A requisition
belongs to an OrderItem, reaching the patient/clinic/visit through its order.
There is no direct patient or item foreign key on ClinicVisit.

Below, defaulted IDs/timestamps refer to Prisma's cuid()/now()/@updatedAt behavior;
raw SQL must not assume every Prisma-generated value has a database default.

| Model | Required values and relevant constraints |
| --- | --- |
| User | ID, unique email, role (default CUSTOMER), createdAt/updatedAt. Name, phone, NRIC and passwordHash optional; NRIC unique when present. No DOB/passport field in this model. Use name for a recognizable fixture; omit login credentials. |
| Partner (reuse only) | ID, userId FK, unique slug, name, type, status, addressLine1/city/state/postcode/country, tags and defaulted verification/location/timestamp fields. Listing access requires current approved clinic ownership, not merely an existing FK. |
| BloodTestPackage (reuse only) | ID, name, integer price, defaulted definition labels/approval/visibility/active/timestamps. catalogueSlot unique when present; owner optional FK. Official eligibility additionally requires the current version, slot and ownership policy. |
| BloodTestPackageTest | ID, packageId/labTestId FKs, sortOrder default; unique packageId+labTestId. Existing lab records need reviewed exact-name/code/active readiness, not invented mappings. |
| ClinicPackage | ID, clinicId/packageId FKs, isAvailable default and timestamps; unique clinicId+packageId. Price override optional. Current booking requires available participation. |
| Order | ID, unique orderNumber, userId/partnerId FKs, integer subtotal/total; status defaults PENDING_PAYMENT and paymentStatus PENDING; discount/delivery/tax default zero; timestamps. fulfillmentType/visitAt optional in schema but IN_STORE_VISIT required for listing. Address/promotion/payment references optional. Stripe intent/session identifiers are unique when present; provider+transaction pair also unique. |
| OrderItem | ID, orderId FK, integer quantity/unitPrice/totalPrice, itemType. For BLOOD_TEST_PACKAGE, package FK required and productId/serviceId null. SQL CHECK enforces exactly the reference appropriate to itemType. Historical package name/test/preparation snapshots optional in schema but validated by draft creation. |
| ClinicVisit | ID, unique visitNumber, unique orderId FK, status default REGISTERED, timestamps. Clinical-stage timestamps and notes optional. Exactly one visit per order; no clinical timestamps should be fabricated. |
| ClinicVisitHealthRecord | visitId PK/FK, data JSON object, updatedAt. At most one per visit; FK deletion restricted. Not needed to display an appointment; health save creates it. |
| LaboratoryRequisition | ID, unique orderItemId FK, nonblank formCode/formRevision/templateHash, data JSON object, revision >=1, status, timestamps and createdById/updatedById actor FKs. Defaults DRAFT/revision 1/data {}. Submission requires nonempty object snapshot/time/actor; DRAFT requires all submission fields null. Do not insert one as part of this fixture. |
| OrderStatusHistory (optional here) | ID, orderId FK, status and createdAt; note/createdBy optional. Not required by appointment list. Creating one would be an additional explicitly planned fixture row, not payment evidence. |

The local database metadata query confirmed the relevant FK/CHECK constraints,
including order-item reference exclusivity, health JSON object shape and
requisition data/template/revision/submission checks. Uniqueness above is also
declared in Prisma; standalone unique indexes were not separately inventoried.
The requisition migration source includes no-delete and submitted-immutability
triggers and revision/identity guards. Trigger deployment was not independently
queried here; any future cleanup must treat requisition history as protected,
not attempt to delete it. No schema change or migration is proposed.

## 4. Catalogue and normal booking blockers

The earlier [blocker investigation](GNOSIS_FR_PE04_LOCAL_TEST_FIXTURE_BLOCKER.md)
remains applicable. Current rows were re-read, not assumed unchanged:

| Candidate | Current failure |
| --- | --- |
| Comprehensive Health Screening Package (`cmx4a4qxg0005mzp0ghrchss8`) | Active/APPROVED and linked, but clinic-owned with null slot/version: outside official catalogue. Four linked tests do not repair those predicates. |
| Retired TEST ONLY package (`cmx5ppw7m0001mz2880xkvigk`) | Inactive, null slot/version, explicitly retired; historical available link is not activation permission. |
| Slot 1 (`cmx8jfslg0001mzq8vu9s4kyd`) | Official/APPROVED, inactive, zero linked tests, no clinic link. |
| Slot 2 (`cmx8jfslp0003mzq80l6f2xzz`) | Same three blockers. |
| Slot 3 (`cmx8jfsls0005mzq89iitgks1`) | Same three blockers. |
| Slot 4 (`cmx8jfslv0007mzq8sa0gngi7`) | Same three blockers. |

Official rows have owner null and version
`workbook-suggest-2026-12-03-abo-excluded`. The booking quote requires official
slot 1–4/current version/null owner, APPROVED and active, `packageReady`, and an
available association with an approved clinic. Readiness requires complete,
unique, exact-name linked active labs with nonblank codes, excluding ABO; it does
not infer panel equivalence from similar names. No active official package can
simply be selected today. Association alone cannot resolve missing tests/inactivity.

Normal production visit creation is in paid fulfillment, not a public unpaid
appointment-create endpoint. The existing Stripe recovery path checks PAID,
CLINIC, IN_STORE_VISIT and qualifying service/blood-test items. Its existence is
not proof of an operational gateway. No fake payment/webhook may be used to
create a visit. The local fixture would be an explicitly authorized test insertion,
not a claim to have completed normal booking.

## 5. Separate operation requirements

| Operation | Requirements and limits |
| --- | --- |
| Display | Authorized clinic plus the listing graph/predicate above. Unpaid orders allowed. A retired package FK might technically satisfy the filter, but using it for a new valid fixture would violate this task's package boundary. |
| Save health | Same scoped visit, clinic reauthorization, strict supported health fields and expectedRevision from GET (null for absent row). Parent visit lock, Serializable transaction, monotonic timestamp and conditional update/create. No payment prerequisite. Conflict must reload explicitly. No initial clinical values needed. |
| Create/edit draft | Explicit clinic action, scoped item, verified template, valid historical snapshot; paymentStatus PAID; no PENDING_PAYMENT, cancelled or refunded order. Unpaid POST returns 422. Existing DRAFT/revision required for edits. Listing success cannot bypass this. |
| Read-only review | Saved source consistency and expected health/draft revisions, authorized scope; no dirty/busy/conflicted sources. It needs an existing draft and does not create one or prove clinical acceptance. |
| Finalization/printing | Production implementation and readiness are unavailable; BR01–BR20 and technical proof/session/audit/concurrency/rendering prerequisites remain blocked. No fixture changes this. |

## 6. Proposed minimum fixture and safe creation plan

**Plan only; do not execute until separately approved and all prerequisites pass.**

1. Confirm the actual application process, selected clinic and effective local
   target. Reverify loopback/5432/firxt_dev before any connection and runtime
   identity inside the eventual write transaction. Reject unknown/remote targets.
2. Obtain approved, verified lab linkage for one existing official package,
   establish readiness, activate it and establish clinic participation through
   separately authorized catalogue work. No new definitions or inferred codes;
   never repurpose the legacy row or reactivate the retired row. This inspection
   authorizes none of those changes. If a valid package remains unavailable, stop.
3. Prepare a narrow, no-cleanup-by-default fixture utility for review. Reuse
   guards/predicates, not the older utility's incomplete eligibility checks. Use
   fixed email `frpe04.test.patient@example.invalid`, name `FR-PE04 TEST PATIENT`,
   CUSTOMER role, null NRIC/phone and no password. Check email, deterministic
   TEST ONLY references and the entire expected graph before writing. Reuse only
   an exact complete fixture; incomplete/ambiguous or externally changed state
   must stop without repair, replacement or deletion.
4. In one Serializable transaction, recheck target clinic/package/available link
   and create exactly one User, one Order, one OrderItem and one ClinicVisit.
   Order: PENDING_PAYMENT/PENDING, IN_STORE_VISIT, a documented synthetic visitAt,
   unique TEST ONLY order reference and no-payment note. Amounts come from the
   selected package, not an invented paid charge. Item: quantity one, package FK,
   null product/service, exact existing name/tests/preparation snapshot; never
   infer lab codes. Visit: REGISTERED, unique TEST ONLY reference, same no-payment
   note, clinical-stage timestamps null. No health, requisition, payment attempt,
   Stripe/provider identifier, history or unrelated record is required initially.
5. Keep exact IDs and the non-sensitive fixture marker in a local manifest for
   audit/idempotency. Unique references and atomic creation prevent partial or
   duplicate graphs; concurrency errors stop without blind retries or upserts
   onto an unrelated account. Coordinate locks with existing writers.
6. Verify committed associations, exact row counts, unchanged payment fields,
   zero fixture payment attempts and retrieval using the real listing predicate.
   Then, with the app target verified, observe the authorized clinic UI and test
   health saving only under its separately approved scope. Do not describe the
   unpaid fixture as a confirmed paid booking or expect draft creation to succeed.

Technically the database/display graph can represent an unpaid synthetic visit
without changing production rules. **The currently available package data does
not satisfy the valid-fixture requirement**, so creation is not recommended now.

## 7. Cleanup proposal (separate approval required)

No cleanup runs automatically on failure or rerun. Prefer retaining the clearly
marked fixture unless removal is explicitly requested. A future cleanup review
must identify exact IDs, verify the reserved email/references/associations and
unchanged unpaid status, and inventory all dependent records. Stop for payments,
requisitions, outside references, unexpected edits or uncertain provenance.

If authorized and still disposable, use one transaction with the existing visit
parent-lock protocol, rechecking identity after locking. Only explicitly approved
synthetic health data may be removed first, followed by the exact visit, item,
order and user in FK-compatible order; any additional dependency requires fresh
review. Never delete by broad name/email pattern or cascade across unrelated data.
Never remove a requisition or weaken no-delete triggers to clean up a fixture.
Never delete clinic/package/lab/participation records as fixture cleanup. A failed
transaction must roll back completely. This is a proposal, not executable SQL
or authorization to delete anything.

## 8. Limitations and recommendation

Local SQL identity, counts and catalogue state are verified. The user's active
app configuration/session and the displayed page were not observable during
inspection; only source and loopback TCP availability were checked. No browser
flow, test suite, payment call, seed or migration ran. No patient information
was returned: only an exact reserved-email count and clinic-level aggregate
counts were used. Source inspection does not prove live trigger behavior or
concurrent transaction correctness. State must be rechecked before later writes.

Passing Playwright mock tests and all existing work were preserved. Only
`docs/GNOSIS_FR_PE04_PHASE8A_LOCAL_INSPECTION.md` was added. No environment,
application, schema, catalogue, package, association or payment code changed.
No PostgreSQL records were modified; no Neon connection, commit, push or
deployment occurred.

**Recommendation: BLOCKED — do not create the fixture yet.** First verify the
actual application target/session and resolve one official package's reviewed
lab readiness, activation and clinic participation under separate authorization.
Then obtain explicit approval for the exact four-record unpaid fixture and its
guarded utility. Payment-gated draft creation and finalization/printing remain
outside that approval.
