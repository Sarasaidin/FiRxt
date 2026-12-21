# Laboratory requisition Phase 2B-1

## Phase 2B-7 — isolated browser verification (15 December 2026)

Inspected the field-mapping/business-rules documents, Phase 2 notes, appointment
page, original HealthForm, draft view/controller/tests, list API/tests, existing
Playwright and offline Vitest configurations, package scripts, Tailwind/CSS and
lint configuration availability. Existing Playwright starts a database-backed
Next app through the environment-loading local runner, so it was not used.

Added a separate Playwright configuration using the already installed Microsoft
Edge and Vite. The harness imports the actual appointment page, original
HealthForm, requisition components and application CSS/Tailwind configuration.
Only next/link is replaced by a plain anchor. Vite envDir is false, publicDir is
false, and its file server denies environment files, Git and local fixture paths.
All browser API calls are intercepted with synthetic responses; non-loopback
browser requests are blocked. No Next server/auth backend/Prisma client runs.
Mock PAID/SUBMITTED values exercise UI branches only; no order, payment, visit or
requisition record is created. There are no database fixtures to clean up.

Rerun without the database-backed browser runner:

```text
node node_modules/@playwright/test/cli.js test --config playwright.requisition-offline.config.ts
```

Actual Edge results: **3 passed, 0 failed** (1.1 minutes final run):
- Desktop 1440x900, tablet 768x1024, mobile 390x844.
- Actual appointment components load synthetic patient details and one original
  HealthForm. Page anchors work, including keyboard Enter navigation.
- Eligible item offers explicit creation; ineligible item does not. Two immediate
  DOM button clicks produce one POST {}, with correct appointment/item path.
- Existing drafts load on refresh without POST or overwrite. Historical labels
  remain in order, purchase data is not editable and no catalogue call is made.
- Reference entry, keyboard Tab to Urgent, true/false/unknown selection, dirty-only
  PATCH and expectedRevision were exercised. Saved revision and status update.
- Mock 409 disables editing, prevents another save, and explicit reload obtains
  the newer server response. Submitted response is read-only with no save/create.
- List error/retry and empty-state behavior passed; no uncaught page errors or
  external browser requests were observed.
- Long unbroken package/test names wrap; final views have no horizontal overflow.
  Draft input widths fit each viewport. Associated labels, keyboard focus and
  computed visible select focus styling were checked.

Initial run: all three journeys failed at exact Urgent label lookup. The label
wrapped the select/options. The view now uses separate explicitly associated
labels and controls, and adds a fieldset legend. Controls have min-width-zero
wrappers. Draft action buttons now use existing brand-green-dark rather than
brand-green for white text contrast. No request/response, eligibility or payment
contract changed. The final three journeys passed after these scoped changes.

Evidence: playwright-report/requisition-offline/index.html. Six screenshots under
test-results/requisition-offline/drafts-actual-appointment--6eb08-isolation-and-accessibility-{desktop,tablet,mobile}/:
draft-editing.png and submitted-readonly.png. Mobile editing and tablet submitted
screenshots were visually inspected. Reports/screenshots are ignored artifacts.

Regression validation: **8 offline Vitest files / 193 tests passed** using the
existing envDir:false configuration and mocked DB/auth. Standalone TypeScript
`node node_modules/typescript/bin/tsc --noEmit --incremental false` passed.
Task-file whitespace checks passed (including untracked files).

Lint investigation: installed ESLint is 9.39.4; package lint script is next lint.
No repository legacy or flat ESLint configuration was found. Direct installed
ESLint invocation failed with missing eslint.config.js/mjs/cjs. No arbitrary
configuration, disabled rules, package changes or environment-loading Next lint
invocation was used. Lint remains blocked, not passed.

Limits: this is real browser component verification with mocked APIs, not a live
Next/Auth/database authorization test or a dashboard-shell integration test.
Mobile/tablet are Edge viewport emulations, not physical devices. No screen
reader or full automated accessibility audit was run. Original HealthForm styles
and behavior remain unchanged; no broader dashboard redesign was attempted.
Vite config-loader, Browserslist and color-environment warnings were non-blocking.

Exact changed files for this phase:
- src/components/clinic/requisition-drafts.tsx
- playwright.requisition-offline.config.ts (new)
- e2e/requisition-ui/index.html (new)
- e2e/requisition-ui/main.tsx (new)
- e2e/requisition-ui/link.tsx (new)
- e2e/requisition-ui/vite.config.ts (new)
- e2e/requisition-ui/drafts.spec.ts (new)
- docs/LABORATORY_REQUISITION_PHASE2.md

No database connection/write, environment/credential access, schema/migration,
dependency/package or payment/checkout change occurred. PDF bytes remain unchanged;
SHA-256 was checked and matches
bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923.
No commit, push or deployment occurred. No finalization, printing, new field
capture or external delivery was implemented.

## Phase 2B-6 — limited draft UI (15 December 2026)

Appointment detail now has anchor navigation and two sections. Page 1 mounts
the unchanged HealthForm with the same appointment ID; its API and validation
were not edited. Page 2 lists historical purchased blood-test items, preserves
test-label order, and displays quantity, purchase prices and preparation read-only.
It explicitly distinguishes a draft from a completed form and provides no
submission, printing, unresolved-field or electronic-delivery controls.

Inspection found the list API lacked enough information to hide creation for
ineligible orders. Its existing scoped GET now selects order status/paymentStatus
and returns an additive canCreate boolean per item using the current POST
eligibility checks (including valid purchase values and no existing requisition).
It does not expose new patient/actor data, perform writes or change payment rules.
POST remains authoritative and revalidates eligibility at action time.

Creation is explicit POST {} followed by GET; opening an appointment performs
only reads. Existing drafts are loaded, not overwritten. Editing sends only dirty
Your Reference/Urgent fields and expectedRevision. The shared existing validator
enforces reference bounds/control characters and nullable boolean semantics.
Unknown urgent is distinct from No. A 409 locks editing and requests explicit
reload; edits are never automatically retried. Submitted or server-readOnly
responses disable edits and have no recreate/delete/reopen controls. Local
SUBMITTED is explicitly not evidence of Gnosis receipt.

Synchronous request locking prevents concurrent create/save calls. Abort and
generation handling ignore late responses after unmount. Reload discards unsaved
edits, remounts item controllers and retrieves current server state. Reads use
no-store, errors are generic, and no sensitive payload logging was added. Existing
Partner layout authorization/revalidation remains in place. Responsive grids,
wrapping text, associated labels, fieldsets and status/alert messages are used.

Validation actually executed:
- Focused offline Vitest: 8 files / 193 tests passed. Database/authentication
  dependencies and UI network calls were mocked; envDir:false was used.
  Covers existing requisition/appointment/health tests, eligibility flags,
  appointment integration, rendered draft/read-only/loading/empty/error markup,
  controller creation/editing, dirty fields, revision conflicts, duplicate calls
  and late-response cancellation. These are controller and static-render tests,
  not browser interactions or visual desktop/mobile verification.
- Initial restricted-shell test startup failed with spawn EPERM before tests;
  the permitted offline subprocess rerun passed.
- node node_modules/typescript/bin/tsc --noEmit --incremental false: passed.
- Direct installed ESLint invocation: blocked by absent eslint.config.js/mjs/cjs
  for ESLint 9. No configuration/dependency was added. The next lint wrapper was
  not used because environment-file access is prohibited. Lint is not passing.
- Git whitespace checks, including new/untracked task files: passed.
- Actual PDF SHA-256 still matches
  bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923.

Files changed for this phase only:
- src/app/(partner)/partner-dashboard/appointments/[id]/page.tsx
- src/components/clinic/requisition-drafts.tsx (new)
- src/components/clinic/requisition-draft-state.ts (new)
- src/components/clinic/requisition-drafts.test.ts (new)
- src/app/api/clinic/appointments/[id]/requisitions/route.ts
- src/app/api/clinic/appointments/[id]/requisitions/route.test.ts
- docs/LABORATORY_REQUISITION_PHASE2.md

Inspected the four required design/audit documents, appointment page/HealthForm,
health and requisition APIs, supporting snapshot/draft/template/authorization
modules, existing test conventions and package/Vitest configuration. No database
connection/write, environment/credential access, schema/migration/PDF change,
dependency/package change, payment/checkout change, commit, push or deployment
occurred. No build or live browser test was run. Finalization/printing remain
outside scope, as do all unresolved field mappings in the business-rules audit.

## Phase 2B-3 — existing draft retrieval and editing (15 December 2026)

The actual one-page FR-PE04 Rev 05 PDF was rendered with Windows' installed PDF
renderer and visually inspected. No dependency was installed and the PDF was not
modified. SHA-256 was rechecked and still matches
`bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.
Comparison with appointment-health.ts confirmed that lifestyle and health fields
remain in ClinicVisitHealthRecord, not a duplicate patient/health model.

Both methods use the existing item endpoint:
`/api/clinic/appointments/[id]/items/[orderItemId]/requisition`.

GET returns `{ requisition: { orderItemId, status, revision, formCode,
formRevision, templateHash, createdAt, updatedAt, data }, readOnly }`.
Data contains the existing server-controlled purchase and the allowed clinical
request fields. Actor IDs, submittedSnapshot and unrelated patient records are
excluded by an explicit select and response projection. Missing/inaccessible
visit, item or requisition returns 404. It never creates a record. Submitted
records are readable but readOnly=true. Ineligible payment/order states also
make the response read-only without preventing historical reads.

PATCH example (synthetic):

```json
{
  "expectedRevision": 2,
  "data": { "clinical": { "yourReference": "CLINIC-REF-001", "urgent": true } }
}
```

The successful 200 response has the same envelope as GET, readOnly=false, the
saved data and revision 3. Existing omitted fields remain unchanged. Purchase
data is never accepted from the client. No template/audit/submission fields are
client-editable. Unknown fields are rejected at every request nesting level.

Exact editable allowlist:

| JSON field | Actual PDF field | Validation |
| --- | --- | --- |
| data.clinical.yourReference | Your Reference, patient-information section | String up to 100 characters, no ASCII control characters, or null |
| data.clinical.urgent | URGENT checkbox, specimen-note header | Boolean or null |

The reference is clinic-entered request text, not a replacement for patient or
order identity. The 100-character bound is an application storage/input limit,
not a Gnosis-published length or print-layout guarantee. Empty string is allowed;
null explicitly clears a field to unknown. Urgent=false is different from null.
Urgent does not trigger transmission, contact, billing or a service-level promise.
No values are inferred. At least one field is required in a patch. A successful
nonempty patch increments once even if its supplied value equals the old value.
expectedRevision must be an integer from 1 through 2147483646 to allow a safe
PostgreSQL integer increment; revision exhaustion returns validation failure.

Deliberately excluded pending confirmed mappings:
- Patient name/IC, DOB/age, gender and ethnic fields: patient identity and existing
  health sources remain authoritative; no NRIC-derived age or checkbox inference.
- Clinical History / Indication / Drug Therapy: do not duplicate healthConditions
  or infer diagnoses/medications. Mapping/confirmation policy remains unresolved.
- Collection date/time, fasting, specimen tubes/types/counts/sites and specimen
  notes: exact data ownership, formats, time zone and validation not established.
- Doctor name, registration, signature, stamp and clinic code: no verified source.
- Result-delivery contact/channel, second-copy recipients and billing options:
  no approved consent/delivery/billing mapping.
- Test checkboxes/codes and histology/cytology selections: cannot alter purchased
  tests or infer Gnosis codes/clinical equivalences.
- Reserved barcode area and Lab Office Use date/time/remarks/registered-by:
  laboratory-owned, never clinic-editable.

Authorization reuses requireClinic and appointmentScope. Both methods resolve the
requested blood-test item within its scoped appointment order and verify the
requisition's item relationship. The serializable transaction rechecks clinic
ownership/approval. PATCH retains Phase 2B-2 paid/noncancelled/nonrefunded order
requirements; it does not introduce visit-stage requirements. No role or health
API behavior changed. Supplied foreign Origin is rejected like existing POST.

PATCH requires DRAFT and matching revision. The atomic updateMany predicate is
`{orderItemId, status: DRAFT, revision: expectedRevision}`; unique orderItemId
limits it to one requisition. It updates only data, revision increment 1 and
session-derived updatedById; Prisma handles updatedAt. Submitted state, stale
revision, zero-row update, lost eligibility or serialization conflict returns
409. Edits are not automatically retried. Unexpected saved JSON is rejected with
409 instead of exposing or overwriting unknown properties. No delete, upsert,
revision reset or mutation of submitted snapshots is performed.

All responses use private/no-store. Anonymous requests return 401, wrong role or
unavailable clinic 403, invalid input 400, and unexpected errors generic 500.
Raw database errors and patient data are not logged.

Validation: 7 focused offline suites / 164 tests passed; standalone TypeScript
`node node_modules/typescript/bin/tsc --noEmit --incremental false` passed.
Coverage includes own/foreign/missing reads, no GET mutations, response redaction,
submitted read-only behavior, strict fields/null/length/type/revision validation,
purchase protection, omitted fields, actor derivation, approval revocation,
payment eligibility, stale/zero-row/serialization conflicts and two mocked
same-revision requests with exactly one successful update. Existing 113 tests
also passed. Existing Vite config-loader warning remains non-blocking.

Files changed in this phase:
- src/lib/laboratory-requisition-draft-data.ts (new)
- src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts
- src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/editing.test.ts (new)
- docs/LABORATORY_REQUISITION_PHASE2.md

No live database, browser or PostgreSQL trigger/concurrency test was performed.
No database connection/write, environment/credential access, schema/migration
change, payment change, dependency change, commit, push or deployment occurred.
Frontend, remaining field mappings, submission, printing and external delivery
remain outside this phase. Earlier sections below record their original scope.

## Phase 2B-2 — explicit draft creation (15 December 2026)

The approved asset `public/templates/gnosis/FR-PE04-Rev05.pdf` was independently
hashed from its bytes and matched SHA-256
`bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.
Server identity: FR-PE04 / Rev 05 (approved January 2025 form). The asset was not
modified. Its hash is rechecked on every POST; missing/mismatched assets produce
a generic 500 before any creation transaction.

Endpoint: `POST /api/clinic/appointments/[id]/items/[orderItemId]/requisition`.
Request body must be exactly `{}`. Unknown/protected fields are rejected with
400. A supplied cross-origin Origin header is also rejected. Responses are
private/no-store. GET and appointment opening remain read-only.

Authorization reuses requireClinic and appointmentScope. The serializable
transaction rechecks current ownership/approval and selects only the requested
blood-test item within the appointment's order. Missing/foreign/non-blood-test
items return 404; anonymous users get 401, wrong roles/unavailable clinics 403.
Actor fields come from authenticatedUserId, never browser fields.

Eligibility uses order.paymentStatus === PAID. Cancelled/refunded order or payment
states return 409; other unpaid states return 422. PAID payment combined with
PENDING_PAYMENT order is treated as inconsistent state (409), not silently
repaired. No additional visit-status requirement is introduced; paid orders at
later fulfillment stages remain eligible. Future visit/cancellation policy is
outside this phase.

Historical tests reuse the Phase 2B-1 validator. Missing/blank historical package
name, invalid tests, nonpositive/noninteger quantity or invalid/negative stored
prices return 422. No current catalogue is queried or used as fallback.

New draft: status DRAFT, revision 1, approved template identity, server actor IDs.
Draft JSON is `{ purchase: { packageName, quantity, unitPrice, totalPrice,
preparationInstructions, includedTests }, clinical: {} }`. This is a
server-controlled creation-time purchase copy, not a new patient/health model or
a submitted snapshot. Existing health data stays in its existing record. No
clinical values are invented. Quantity does not multiply requisitions.

201 returns `{ requisition: { orderItemId, status, revision, formCode,
formRevision, templateHash, createdAt, updatedAt } }`; an existing eligible DRAFT
returns the same metadata with 200 and is not changed. SUBMITTED returns 409.
Patient identity, actor IDs and health data are not returned. Existing drafts
still require current authorization/payment/snapshot eligibility on repeated POST.

P2002 unique races trigger a fresh, read-only serializable transaction after
reauthentication, using the same scoped lookup and eligibility checks. The failed
transaction is never reused; no record is deleted/replaced. No winner found
returns 409. P2034 gets one bounded retry with reauthorization; repeated conflict
returns 409. Unexpected errors are generic and are not logged with patient data.

Changed files for this phase:
- src/lib/laboratory-requisition-template.ts (new)
- src/lib/laboratory-requisition-template.test.ts (new)
- src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts (new)
- src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.test.ts (new)
- docs/LABORATORY_REQUISITION_PHASE2.md

Offline validation: six focused suites / 113 tests passed, including the four
existing Phase 2B-1 suites. New tests cover template success/missing/mismatch,
creation/actors/quantity, roles, ownership/approval, item scoping, invalid snapshots,
protected payloads, payment states, duplicate/submitted records, simultaneous
mocked requests, unique-race rereads and bounded serialization retries. Tests mock
database and auth dependencies; template unit tests mock file/hash operations.
The actual approved PDF hash was separately checked with Get-FileHash.
TypeScript (`node node_modules/typescript/bin/tsc --noEmit --incremental false`)
passed. Git whitespace checks passed, including all five phase files. The
existing Vite config-loader warning remains non-blocking.

No live database/browser concurrency test was run. No database connection/write,
environment/credential access, schema/migration change, payment/checkout change,
dependency installation, commit, push or deployment occurred. Existing Prisma
Client generation remediation resolved the earlier Phase 2B-1 client mismatch.
Draft editing, field completion, submission, printing, electronic Gnosis delivery
and WellAI integration remain unimplemented and outside this phase.

Implemented 15 December 2026. Scope: historical snapshot validation and read-only
retrieval only. No creation, editing, submission, printing or eligibility policy.

## Files

- `src/lib/laboratory-requisition-snapshot.ts`
- `src/lib/laboratory-requisition-snapshot.test.ts`
- `src/app/api/clinic/appointments/[id]/requisitions/route.ts`
- `src/app/api/clinic/appointments/[id]/requisitions/route.test.ts`
- This document.

## GET contract

`GET /api/clinic/appointments/[id]/requisitions` uses ClinicVisit ID and the
existing requireClinic/appointmentScope chain: authenticated Partner, currently
owned active approved clinic, scoped appointment order. Admin is not granted
access by this clinic endpoint. It returns one entry per purchased blood-test
OrderItem regardless of quantity. The explicit select includes no patient,
health data, current catalogue, requisition data/snapshot or actor IDs.

Synthetic response example:

```json
{
  "appointmentId": "synthetic-visit",
  "items": [{
    "orderItemId": "synthetic-item",
    "packageName": "Historical synthetic package",
    "quantity": 2,
    "unitPrice": 6000,
    "totalPrice": 12000,
    "preparationInstructions": null,
    "includedTests": [{ "name": "Historical synthetic test", "code": "LOCAL" }],
    "snapshotStatus": "VALID",
    "blockers": [],
    "requisition": null
  }]
}
```

Prices are returned as the unchanged stored integers, without recalculation.
Existing requisition metadata contains only status, revision, createdAt,
updatedAt and submittedAt. Dates serialize to ISO strings; submittedAt may be
null. Every response uses Cache-Control: private, no-store and dynamic rendering.
Errors: 400 invalid appointment ID; 401 anonymous; 403 role/clinic unavailable;
404 nonexistent or foreign appointment; generic 500 unexpected failure. Invalid
historical data is an item blocker in a successful 200 response, not silently
omitted. No database errors or health payloads are logged by this route.

## Snapshot validation

Source evidence: Stripe historical writer at route.ts:455 and its test; the
name-only object fixture in scripts/check-redesign-local.ts:157; LabTest and
BloodTestPackageTest field types in schema.prisma. No alternative historical
representation was found in the inspected source/fixtures.

- Null/undefined: MISSING / TEST_SNAPSHOT_MISSING.
- Empty array: EMPTY / TEST_SNAPSHOT_EMPTY.
- Non-array, invalid entry or unknown field: MALFORMED / TEST_SNAPSHOT_MALFORMED.
- Entire array valid: VALID, original names/order/optional fields preserved.
- Required name must be a nonblank string; validation does not trim output.
- Optional labTestId is a nonblank string; code is a string.
- Optional description/category/notes accept strings or null, matching model
  nullability. sortOrder, if supplied, is a PostgreSQL-range integer.
- Invalid arrays return no partial tests. Messages never echo input values or
  unsupported field names. No codes are invented or claimed to be Gnosis codes.
- Missing/blank package names return null and PACKAGE_NAME_MISSING.
- No current-catalogue fallback, sorting, deduplication or test-label replacement.

## Validation

Focused offline Vitest run: **4 files / 74 tests passed**, including existing
appointment authorization/health regressions. Command:

```text
node node_modules/vitest/vitest.mjs run --config vitest.catalogue-offline.config.ts src/lib/laboratory-requisition-snapshot.test.ts src/app/api/clinic/appointments/[id]/requisitions/route.test.ts src/app/api/clinic/appointments/route.test.ts src/lib/appointment-health.test.ts
```

The existing offline configuration sets envDir:false. Database and authentication
dependencies are mocked. Initial sandbox attempt failed during config loading
with spawn EPERM; the permitted rerun passed. Existing Vite configuration warning
remains non-blocking. No local environment-loading runner was used.

`node node_modules/typescript/bin/tsc --noEmit --incremental false` failed with
three related diagnostics in the new GET route: the installed generated Prisma
Client lacks OrderItem.laboratoryRequisition, causing the nested select and its
inferred result type to fail. Source inspection confirms the relation/model exist
in prisma/schema.prisma but not node_modules/.prisma/client/schema.prisma. The
installed client must be regenerated from the approved schema before this route
can run against a real database. No type casts or fallback queries were added to
hide this mismatch. Client generation was not performed under the restricted
file scope and no-environment-access requirement. This is not a fully passing
TypeScript validation. Git whitespace checks passed, including the new files.

## Limitations and boundaries

Snapshot validity is not submission eligibility, Gnosis code verification or
clinical completeness. Existing appointment visibility still permits unpaid
appointments; this GET grants no mutation or payment permission. No live database
or browser test was performed. Historical JSON has no version discriminator;
unknown fields/shapes block rather than introducing compatibility guesses.
Preparation instructions may be null and are not inferred. Further backend work
requires the separately approved next phase.

No database connection/write, environment-file/credential access, schema or
migration modification, package/payment/checkout change, dependency installation,
commit, push or deployment occurred.
