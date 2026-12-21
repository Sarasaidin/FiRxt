# Appointment Page 2 integration

21 December 2026, Asia/Kuala_Lumpur. Implementation resumed after the interrupted
17 December session. The production appointment components and requisition API
now support the complete source inventory. Real ordinary-appointment persistence
acceptance remains unverified: the fresh local read-only audit found no ordinary
visits or blood-test orders. No substitute booking or payment was fabricated.

## Implemented workflow

The existing appointment Page 1/Page 2 navigation and HealthForm are retained.
For an eligible purchased item, the existing Create Draft action initializes its
existing LaboratoryRequisition; reopening uses its authenticated GET route.
The expanded editor has all 225 audited source entries. Five areas are displayed
blank and disabled: barcode, combined doctor/signature/stamp notation, and the
three laboratory-office fields. The server rejects nonblank values for those
areas. The other 220 entries can be edited as draft transcription; optionality
does not establish clinical completeness, consent, entitlement or lab acceptance.

The two existing reference/urgency controls share values with the source-field
representation. Other fields start blank and are never inferred from package
names, test codes or Page 1. Form identity entries are draft transcription, not
updates to User identity. Page 1 remains associated through the same appointment
and order; no health data is copied into the persistent draft or overwritten.

Saving uses the existing PATCH route, expected numeric revision, authenticated
PARTNER/approved clinic checks, transaction-time ownership recheck, scoped
visit/order/item relation, PAID and eligible-order checks, DRAFT-only state and
conditional updateMany inside Serializable isolation. Stale writes conflict;
there is no PATCH retry or automatic merge of stale edits. The controller retains
unsaved edits on failure and requires confirmed discard before reloading them.
Fixture identity denial and shared fixture filtering remain unchanged.

## Storage and history

No migration is necessary. The existing LaboratoryRequisition.data JSONB column
stores purchase unchanged, clinical fields, formDataVersion=1 and a versions
array. The updatedAt/updatedById and numeric revision retain their existing roles.
The reviewed SQL already requires a revision increment and immutable form/item
identity; no SQL guard was changed.

Every successful PATCH writes the new clinical values and retained version chain
in the same conditional row update. Server-owned version entries contain revision,
recordedAt, actorId, kind and clinical values. Neither actors nor history can be
supplied by clients. Public responses expose read-only version contents/times,
not actor identifiers. The UI loads one selected historical revision at a time.

The first update of an older draft retains its current persisted values as a
baseline, using its actual updatedAt/updatedById. It does not reconstruct earlier
edits. Later edits append versions; none are removed to make a save fit. A limit
of 1,000 retained entries or 2 MB of complete JSON stops further saves for review.
No automatic pruning, archival, retention deadline or database deletion is added.

History is protected by this application's sole current draft writer and strict
PATCH allowlist. It is not a separate immutable SQL audit table and is not
tamper-proof against privileged SQL or a future unreviewed writer. Older builds
do not understand the expanded JSON; do not run mixed application versions against
newly saved drafts. A future independent audit-retention system remains separate.

## Combined draft document

Preview saved two-page draft requests the existing GET route with document=1.
It reads saved Page 2, current Page 1 and patient name in one authorized Serializable
transaction, checks current order eligibility and pinned template identity, and
returns a private/no-store allowlisted response. It performs no writes.

The browser lays out Page 1 followed by the source-faithful Page 2 facsimile and
saved overlays. It never prints unsaved editor state. Both pages are marked
DRAFT REFERENCE ONLY / NOT SIGNED OR SUBMITTED. This is a draft reference export,
not the blocked finalization/clinical-printing workflow. No submitted snapshot,
signature, lab transmission or new entitlement is produced.

Fixed source areas use measured wrapping; Page 2 overflow blocks preparation.
Page 1 overflow disables the print action rather than truncating stored health.
Source notifications/context invalidation clear prepared documents. The document
is a point-in-time read, not a promise of immediate remote-change detection.
Browser printing still depends on printer settings; automated PDF checks use
the requested CSS page size and backgrounds. The official PDF is unchanged.

## Verification evidence

- Fresh local read-only transaction: ::1:5432/firxt_dev, transaction_read_only=on.
  Approved target clinic found. Ordinary visits=0; ordinary blood-test orders=0;
  target-clinic counts=0. No patient identities or health values were selected.
- Offline regression: 16 files / 1,178 passed. Includes all 225 field contracts,
  authority-field rejection, save/reopen/edit/history, stale updates, authorization,
  foreign ownership, revoked access and fixture denial tests. Database delegates
  are mocked; these are not real PostgreSQL save results.
- TypeScript noEmit/incremental=false: passed. Scoped ESLint: passed, no diagnostics.
  After the final wording clarification distinguishing draft-reference PDFs from
  clinical printing, the 21-test draft-component suite and its scoped lint passed
  again. These are subset reruns, not additional distinct tests.
- Browser acceptance: **12 passed / 0 failed**, desktop/tablet/mobile, 4.0 minutes.
  The harness mounts the production appointment components,
  intercepts synthetic APIs and invokes the production validator/version builder.
  It is not an authenticated Next.js or PostgreSQL acceptance test.
  A final focused desktop rerun also passed (1 test, 1.3 minutes), explicitly
  asserting every applicable source value survives the first save and that all
  five restricted fields remain blank. This is the same scenario, not a thirteenth
  distinct test. Its output is retained separately in test-results/page2-final.
- PDF artifact: exactly two unrotated 612x792 pages; saved revised synthetic text
  and Page 1 BMI present. Source pixels outside entry/warning regions match with
  mean delta 0 and changed-pixel fraction 0. Both pages rendered and visually
  inspected. Final browser rerun artifacts are rechecked before handover.
- Earlier failures were stale two-control assertions, old text-field-only width
  assertions, a test timeout, a test type annotation, and one Edge startup timeout.
  They are not counted as successful checks. Tests now distinguish checkbox widths
  and allow time to interact with all source controls.

Official PDF SHA-256:
`bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.

Artifacts are ignored under test-results/page2-integrated and
playwright-report/requisition-offline. Screenshots explicitly show synthetic
intercepted data in the real integrated components, not a real booked patient.

Executed commands:

```text
node node_modules/tsx/dist/cli.mjs test-results/phase9a-readonly.ts
node node_modules/vitest/vitest.mjs run --config vitest.catalogue-offline.config.ts src/lib/requisition-versioning.test.ts src/app/api/clinic/appointments src/components/clinic src/lib/review-snapshot.test.ts src/lib/requisition-readiness.test.ts src/lib/gnosis-page2-preview.test.ts src/lib/gnosis-preview-drafts.test.ts src/lib/appointment-health.test.ts src/lib/laboratory-requisition-template.test.ts
node node_modules/@playwright/test/cli.js test --config playwright.requisition-offline.config.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false
python -B scripts/gnosis-page2-preview/verify_integrated_print.py
```

Scoped ESLint covered all 16 changed TypeScript/TSX files listed below. Whitespace
checks covered the text files in this 20-file inventory, including untracked
files, with CRLF recognized as line endings. No dependency update was made for
the existing Vite/Browserslist warnings.

## Exact changed/new files for this implementation

- src/lib/gnosis-draft-fields.ts
- src/lib/laboratory-requisition-draft-data.ts
- src/lib/requisition-versioning.ts
- src/lib/requisition-versioning.test.ts
- src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts
- src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/editing.test.ts
- src/components/clinic/gnosis-draft-editor.tsx
- src/components/clinic/requisition-draft-document.tsx
- src/components/clinic/requisition-draft-document.css
- src/components/clinic/requisition-draft-state.ts
- src/components/clinic/requisition-drafts.tsx
- src/components/clinic/requisition-drafts.test.ts
- src/components/clinic/coordinated-review.tsx
- src/components/clinic/review-state.ts
- e2e/requisition-ui/page2-integrated.spec.ts
- e2e/requisition-ui/drafts.spec.ts
- e2e/requisition-ui/mock-patient.spec.ts
- public/templates/gnosis/FR-PE04-Rev05-reference.png (source facsimile derivative)
- scripts/gnosis-page2-preview/verify_integrated_print.py
- docs/GNOSIS_FR_PE04_PAGE2_INTEGRATION_IMPLEMENTATION.md

No HealthForm, schema, migration, official PDF or fixture guard was modified.
No database records were created, updated or deleted. No Neon/remote database,
payment/provider, laboratory workflow, real requisition, health write, migration,
server restart, commit, push or deployment was performed. The isolated prototype
and pre-existing workspace work remain intact.

## Remaining real-world acceptance

Use an existing legitimately eligible ordinary appointment when one is available.
With its approved owning clinic session, create/open its draft, enter authorized
values, save, reload, edit and verify the prior revision. Verify saved JSON and
actor/version metadata through a separately scoped local readback. Exercise a
second tab's stale save, then preview the saved two-page reference document.
None of these real-record steps is claimed completed. FRPE04_HEALTH_V1 must not
be used to perform them, and its saved health information remains untouched.

BR01–BR20 approval evidence has not changed. Requiredness, mappings, signing,
laboratory authority, finalization, retention policy and clinical output acceptance
remain unresolved; ordinary draft capture does not claim to resolve them.
