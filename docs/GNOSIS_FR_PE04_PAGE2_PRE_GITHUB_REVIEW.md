# Page 2 pre-GitHub review

21 December 2026. **Implementation checks PASS; standalone feature-branch packaging BLOCKED.**
No application functionality was changed during this review. No staging, commit,
push, deployment, database connection, migration or application-record operation
was performed.

## Working tree and release finding

Reviewed the tracked diff, full path inventory, Page 2 source and dependency graph,
test configuration and sensitive-content candidates. Starting branch:
`feat/client-database-requirements`; HEAD:
`d08ffd6a13675804321d0d82d954502c3616f8df`.
At the review snapshot there were 58 modified tracked files, 270 untracked files
and zero staged files. This report adds one further untracked documentation file.
The tracked diff was 269,127 bytes. Untracked source was inspected separately;
ordinary `git diff` alone would omit all 20 Page 2 implementation files.

All 20 intended files below are untracked relative to HEAD. They depend on earlier
uncommitted Page 1, requisition, catalogue, fixture and prototype work. Static
local-import traversal found 22 additional untracked dependencies and two modified
tracked dependencies (auth and Prisma). Framework routes, assets, schema and test
configuration introduce further dependencies. A commit containing only these 20
files on current HEAD is not self-contained. Tests passed against the complete
working tree, not a clean checkout of a proposed commit.

The earlier baseline migration also has a pre-existing UTF-8 BOM removal in
`prisma/migrations/20261020090000_baseline/migration.sql`. Although its SQL meaning
is unchanged, its bytes/checksum differ. Keep this out of the Page 2 commit and
resolve it through the separate migration-history review. Do not silently rewrite
an applied migration or reset unrelated work.

## Exact Page 2 commit scope

After establishing a reviewed prerequisite base, use this explicit allowlist.
These are the implementation report's 20 files, not permission to stage them now:

```text
src/lib/gnosis-draft-fields.ts
src/lib/laboratory-requisition-draft-data.ts
src/lib/requisition-versioning.ts
src/lib/requisition-versioning.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/editing.test.ts
src/components/clinic/gnosis-draft-editor.tsx
src/components/clinic/requisition-draft-document.tsx
src/components/clinic/requisition-draft-document.css
src/components/clinic/requisition-draft-state.ts
src/components/clinic/requisition-drafts.tsx
src/components/clinic/requisition-drafts.test.ts
src/components/clinic/coordinated-review.tsx
src/components/clinic/review-state.ts
e2e/requisition-ui/page2-integrated.spec.ts
e2e/requisition-ui/drafts.spec.ts
e2e/requisition-ui/mock-patient.spec.ts
public/templates/gnosis/FR-PE04-Rev05-reference.png
scripts/gnosis-page2-preview/verify_integrated_print.py
docs/GNOSIS_FR_PE04_PAGE2_INTEGRATION_IMPLEMENTATION.md
```

Review documentation to include separately or alongside that commit:
`docs/GNOSIS_FR_PE04_PAGE2_PRE_GITHUB_REVIEW.md` (this file).

Because the earlier versions were never committed, this allowlist contains some
whole files that also embody earlier work. It is an intended feature inventory,
not a recoverable minimal historical patch. Do not describe it as a standalone
20-file change against current HEAD.

## Required prerequisite base and unrelated changes

The appendix records the exact additional static dependencies, every other modified
tracked file and every other untracked file at the snapshot. Preserve all of them.
They are excluded from this Page 2 allowlist; exclusion does not mean deletion or
that legitimate earlier source should never be committed.

Prerequisite review must also cover:

- Appointment list/detail/health routes, requisition list/review routes and their
  authorization tests, which are loaded through URLs rather than static imports.
- Existing Prisma schema and prior health/requisition/fixture migrations. HEAD's
  schema does not contain all the models needed by the working implementation.
  Page 2 adds no migration, but the full working tree does contain earlier ones.
- The pinned original PDF, inventory, Page 2 preview layout helpers, existing
  HealthForm and appointment components, and their tests.
- Fixture containment across auth, Prisma, checkout, webhook/recovery, reporting
  and analytics. Do not include only the shared query extension while omitting
  its related consumer protections.
- Offline Vitest/Playwright/Vite harness and lint configuration, package manifest
  and lockfile dependencies, plus the existing `.gitignore` artifact exclusions.

Payment/address/catalogue/registration redesign, local account utilities, remote
inspection tools and earlier documentation are not automatically approved by this
Page 2 review. Their complete changes require their own scoped review/commits.
No broad `git add .`, directory-wide source staging or automatic stash/reset is safe.

## Sensitive content and files not to commit

The scan inspected 432 nonignored text files; six binary/large files were excluded
from text scanning. No private-key block, provider-token pattern or JWT pattern was
found. No credential/email/identity-number pattern matched the intended 20 files.
The new synthetic tests and rendered document use explicitly synthetic data.
No real patient data was identified in the intended commit scope. This is a
bounded source/heuristic review, not a proof that the entire repository history
or all unrelated dumps are free of sensitive information.

Wider-tree matches included three credential-URL patterns (example/offline
configuration), email literals in seeds/account/inspection code, identity-number
examples and literal-secret patterns in tests and local account scripts. Values
were not printed in the report. These outside-scope files are not cleared for
publication merely because they look like examples. Local account scripts and
inspection output must remain excluded pending a separate sanitization review.
Ignored local environment files were not read. No connection string, session
token, cookie, credential or patient record was collected for this review.

Verified ignored by the current working `.gitignore`:

```text
.env
.env.local
.env.development.local
.local-frpe04/
.local-fixtures/
test-results/
playwright-report/
node_modules/
.next/
```

This includes generated PDFs/screenshots, browser traces, temporary runners,
Prisma client artifacts and the review's ignored audit JSON. The intended
`FR-PE04-Rev05-reference.png` is a deliberate runtime source facsimile asset,
not a disposable test screenshot.

**Exceptions: not all old temporary artifacts are ignored.** At least these
untracked local outputs/backups are eligible for accidental staging and must
not be committed:

```text
admin-promotion-detail-review.txt
migration-history-backup.json
neon-schema-inspection.txt
prisma-schema-preview.sql
prisma/migrations/20261020090000_baseline/migration.sql.backup
prisma/schema.baseline.prisma
prisma/schema.email-verification-backup.prisma
```

Also exclude the root `check-*.cjs`, `inspect-*.cjs`, `verify-*.cjs`,
`test-brevo-smtp.cjs`, `prisma/local-account-fixtures.ts` and
`prisma/seed-local-accounts.ts` from the feature. Exact paths are in the appendix.
Do not publish database backups, manifests, environment values or local diagnostic
logs. `.env.example` is a pre-existing modified tracked file outside this feature;
review placeholders separately rather than including it implicitly.

Current artifact exclusions are themselves an uncommitted `.gitignore` change.
They must be present in the eventual reviewed base; current ignore behavior is
not evidence that HEAD already contains those protections.

## Security and functionality review

The requisition API still rejects fixed fixture identities, uses authenticated
approved-clinic ownership, scopes visit/order/item relationships, rechecks ownership
in the transaction, requires paid/eligible ordinary orders for editing, accepts
only DRAFT at the expected revision and conditionally updates under Serializable
isolation. Client-supplied history/actors and unknown fields are rejected. The
five authority areas remain blank/disabled and nonblank server input is rejected.

The fixture appointment presentation still mounts only HealthForm. Fixture API
denial, query policy and scoped-clinic regressions passed. No HealthForm or fixture
guard source was edited in this review, and neither is in the 20-file Page 2
implementation inventory. Comparison with Git HEAD alone cannot prove a historical
phase boundary for untracked files; the phase report and current source/tests
provide that evidence. No guard weakening or new defect requiring a source fix
was found in the reviewed Page 2 paths.

Version history remains application-protected JSON, not an immutable SQL audit
table. Legacy baseline retention does not reconstruct older edits. Capacity limits
fail closed instead of pruning. Mixed old/new application versions are unsupported.
Real ordinary-appointment PostgreSQL/session acceptance remains unverified; the
last separately documented read-only audit found no eligible ordinary records.
This review did not repeat that database query or fabricate data.

BR01–BR20 remain unresolved. Output is a saved draft reference, with warnings;
clinical finalization, signing and transmission remain unavailable. No production
deployment or clinical-output approval is implied by a feature-branch test pass.

## Final verification

| Check | Result in this review |
| --- | --- |
| Relevant unit/API/controller plus fixture regression | **19 files / 1,263 passed**, zero failed |
| Isolated browser suite, desktop/tablet/mobile | **12 passed**, zero failed, 4.2 minutes |
| TypeScript `--noEmit --incremental false` | PASS, exit 0 |
| Scoped ESLint over all 16 intended TS/TSX files | PASS, exit 0 |
| Whitespace checks | PASS: 19 implementation text files plus this report |
| Preservation checks | All 20 implementation file hashes and the full tracked-diff hash unchanged during review |
| Regenerated synthetic combined PDF | PASS: exactly two unrotated 612 x 792 pages |
| Official source content pixel comparison outside entry/warning regions | PASS: mean delta 0, changed-pixel fraction 0 |
| Visual review of both newly rendered pages | PASS for tested synthetic layout; no clipping/overlap observed |
| Official source SHA-256 | Matches pinned approved value below |
| Real authenticated Next/PostgreSQL save/reopen | NOT RUN; not inferred from mocked APIs |
| Clean checkout of proposed commit | NOT RUN; prerequisite commit scope not established |

Official PDF SHA-256:
`bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.
It remains byte-identical to the approved pin. The source PDF itself is untracked
on this branch, so it must be included unchanged in the prerequisite base.

Browser tests mount production components with synthetic intercepted APIs. They
do not contact the running clinic app or a database. Existing Vite configuration,
Browserslist age and NO_COLOR/FORCE_COLOR warnings remain; no dependencies were
updated to suppress them. PDF verification uses the already installed ignored
local PyMuPDF tool. No database test or environment-loading runner was used.
An auxiliary scan command initially failed PowerShell quoting, and the first
whitespace wrapper treated Git's ordinary no-index difference exit code as a
failure. The wrapper was corrected and all checks passed; neither was an
application test failure or a reason to change source.

Commands:

```text
node node_modules/vitest/vitest.mjs run --config vitest.catalogue-offline.config.ts src/lib/requisition-versioning.test.ts src/app/api/clinic/appointments src/components/clinic src/lib/review-snapshot.test.ts src/lib/requisition-readiness.test.ts src/lib/gnosis-page2-preview.test.ts src/lib/gnosis-preview-drafts.test.ts src/lib/appointment-health.test.ts src/lib/laboratory-requisition-template.test.ts src/lib/fixture-prisma-policy.test.ts src/lib/fixture-clinic-scope.test.ts src/lib/local-health-fixture.test.ts
node node_modules/@playwright/test/cli.js test --config playwright.requisition-offline.config.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false
python -B scripts/gnosis-page2-preview/verify_integrated_print.py
```

ESLint used the 16 explicit TS/TSX paths in the allowlist above. Evidence is ignored
under `test-results/page2-pre-github/`, `test-results/page2-integrated/` and
`playwright-report/requisition-offline/`. No diagnostic artifact should be staged.

## Feature-branch commit plan

1. Preserve this working tree and review the exact prerequisite source/migration/
   fixture/test groups separately. Resolve the historical baseline checksum edit
   without silently discarding it. Exclude local dumps, account material and
   unrelated redesign work. No prerequisite commit has been made by this review.
2. Establish a self-contained reviewed base containing the required prior work,
   official template, dependencies and ignore rules. Reconcile the dependency
   appendix with framework routes, schema and fixture-consumer inventory.
3. Create `feat/gnosis-frpe04-page2-integration` from that base when authorized.
   Stage only the explicit feature allowlist and this review document, using
   literal pathspecs for bracketed route paths. Do not stage the whole dirty tree.
4. Inspect the exact staged names/diff and repeat secret checks. In an isolated
   clean checkout with reviewed schema/client prerequisites, rerun these tests
   without borrowing untracked working-tree files. Confirm no generated/private
   files or unrelated migrations are present.
5. Recommended commit message:
   `feat(clinic): integrate versioned FR-PE04 Page 2 drafts`.
   PR description must state the five restricted areas, draft-only document,
   history limitations and missing real-record acceptance.

**Not ready for feature-branch push yet.** The implementation is ready for scoped
code review, but dependency packaging and sensitive outside-scope exclusions must
be resolved before a reproducible branch can be approved. Production acceptance
also requires legitimate ordinary-appointment testing and unresolved clinical
decisions; those are separate from creating a review branch.

Only this report and ignored review/test artifacts changed during this review.
All existing source, health/fixture data, schema, migrations and unrelated workspace
work were preserved. No application functionality, database, production resource,
environment, official PDF, dependency, commit or remote repository was changed.

## Appendix: exact working-tree inventories at review start

These lists are paths only. No credential, database contents or patient values are included.

### Additional static dependencies

```text
src/app/(partner)/partner-dashboard/appointments/[id]/page.tsx [untracked]
src/components/clinic/appointment-content.tsx [untracked]
src/components/clinic/appointments.tsx [untracked]
src/components/clinic/health-form-state.ts [untracked]
src/components/clinic/health-form.tsx [untracked]
src/lib/active-partner.ts [unchanged tracked]
src/lib/appointment-health.ts [untracked]
src/lib/approved-blood-test-catalogue.ts [untracked]
src/lib/auth.ts [modified tracked]
src/lib/blood-test-catalogue.ts [untracked]
src/lib/catalogue-api.ts [untracked]
src/lib/catalogue-readiness.ts [untracked]
src/lib/clinic-appointments.ts [untracked]
src/lib/fixture-prisma-policy.server.ts [untracked]
src/lib/gnosis-page2-inventory.json [untracked]
src/lib/gnosis-page2-preview.ts [untracked]
src/lib/laboratory-requisition-snapshot.ts [untracked]
src/lib/laboratory-requisition-template.ts [untracked]
src/lib/local-health-fixture-clinic.server.ts [untracked]
src/lib/local-health-fixture-plan.server.ts [untracked]
src/lib/local-health-fixture-runtime.server.ts [untracked]
src/lib/local-health-fixture-store.server.ts [untracked]
src/lib/local-health-fixture.ts [untracked]
src/lib/partner-view.ts [untracked]
src/lib/prisma.ts [modified tracked]
```

### Other modified tracked files: preserve, exclude from Page 2 staging

```text
.env.example
.gitignore
package-lock.json
package.json
prisma/migrations/20261020090000_baseline/migration.sql
prisma/schema.prisma
src/app/(admin)/admin/analytics/page.tsx
src/app/(admin)/admin/blood-test-packages/[id]/page.tsx
src/app/(admin)/admin/blood-test-packages/page.tsx
src/app/(admin)/admin/orders/[id]/page.tsx
src/app/(admin)/admin/orders/page.tsx
src/app/(admin)/layout.tsx
src/app/(auth)/register/page.tsx
src/app/(customer)/cart/page.tsx
src/app/(customer)/orders/[id]/page.tsx
src/app/(customer)/orders/page.tsx
src/app/(customer)/profile/page.tsx
src/app/(partner)/layout.tsx
src/app/(partner)/partner-dashboard/blood-test-packages/new/page.tsx
src/app/(partner)/partner-dashboard/blood-test-packages/page.tsx
src/app/(partner)/partner-dashboard/orders/[id]/page.tsx
src/app/(partner)/partner-dashboard/orders/page.tsx
src/app/(partner)/partner-dashboard/page.tsx
src/app/(public)/blood-tests/page.tsx
src/app/api/admin/blood-test-packages/[id]/review/route.test.ts
src/app/api/admin/blood-test-packages/[id]/review/route.ts
src/app/api/admin/blood-test-packages/[id]/route.ts
src/app/api/admin/blood-test-packages/route.test.ts
src/app/api/admin/blood-test-packages/route.ts
src/app/api/auth/register/route.test.ts
src/app/api/auth/register/route.ts
src/app/api/checkout/session/route.test.ts
src/app/api/checkout/session/route.ts
src/app/api/checkout/verify/route.ts
src/app/api/clinic/blood-test-packages/[id]/route.test.ts
src/app/api/clinic/blood-test-packages/[id]/route.ts
src/app/api/clinic/blood-test-packages/route.test.ts
src/app/api/clinic/blood-test-packages/route.ts
src/app/api/orders/[id]/route.ts
src/app/api/orders/route.ts
src/app/api/partner/active/route.ts
src/app/api/products/route.ts
src/app/api/services/route.ts
src/app/api/webhooks/stripe/route.test.ts
src/app/api/webhooks/stripe/route.ts
src/components/checkout/checkout-success-content.tsx
src/components/layout/admin-sidebar.tsx
src/components/layout/partner-sidebar.tsx
src/lib/auth.ts
src/lib/delete-user.ts
src/lib/payment-recovery-claim-ownership.ts
src/lib/payment-recovery-claim.ts
src/lib/payment-recovery.test.ts
src/lib/payment-recovery.ts
src/lib/prisma.ts
src/lib/stripe.ts
src/lib/validations.ts
vitest.config.ts
```

### Other untracked files: preserve, separate prerequisite/unrelated review

This includes legitimate prerequisite source as well as local files that must not be published. It is not a bulk staging list.

```text
admin-promotion-detail-review.txt
check-all-neon-checksums.cjs
check-baseline-checksum.cjs
check-neon-email-table.cjs
check-neon-migrations.cjs
check-payment-recovery-columns.cjs
check-smtp-config.cjs
docs/BLOOD_TEST_AMBANK_IMPLEMENTATION.txt
docs/FOUR_PACKAGE_CATALOGUE_PHASE_A.md
docs/GNOSIS_FR_PE04_ACCEPTANCE_CRITERIA.md
docs/GNOSIS_FR_PE04_AUDIT_AND_CORRECTION_PROPOSAL.md
docs/GNOSIS_FR_PE04_BUSINESS_RULES.md
docs/GNOSIS_FR_PE04_DECISION_REGISTER.md
docs/GNOSIS_FR_PE04_FIELD_MAPPING.md
docs/GNOSIS_FR_PE04_FINALIZATION_ACCEPTANCE_MATRIX.md
docs/GNOSIS_FR_PE04_FINALIZATION_DESIGN.md
docs/GNOSIS_FR_PE04_INTEGRATION_TEST_PLAN.md
docs/GNOSIS_FR_PE04_LIFECYCLE_AND_AUDIT_DESIGN.md
docs/GNOSIS_FR_PE04_LOCAL_TEST_FIXTURE_BLOCKER.md
docs/GNOSIS_FR_PE04_MOCK_PATIENT_UI_TEST.md
docs/GNOSIS_FR_PE04_PHASE4_DESIGN.md
docs/GNOSIS_FR_PE04_PHASE7_READINESS_REPORT.md
docs/GNOSIS_FR_PE04_PHASE8A_LOCAL_INSPECTION.md
docs/GNOSIS_FR_PE04_PHASE8B_RUNTIME_VERIFICATION.md
docs/GNOSIS_FR_PE04_PHASE8C_DATABASE_RUNTIME_VERIFICATION.md
docs/GNOSIS_FR_PE04_PHASE8D_FIXTURE_FEASIBILITY.md
docs/GNOSIS_FR_PE04_PHASE8E_FIXTURE_DESIGN.md
docs/GNOSIS_FR_PE04_PHASE8F_IMPLEMENTATION_REPORT.md
docs/GNOSIS_FR_PE04_PHASE8G_8H_EXECUTION_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9A_ELIGIBILITY_AUDIT.md
docs/GNOSIS_FR_PE04_PHASE9B_FIELD_INVENTORY.md
docs/GNOSIS_FR_PE04_PHASE9B_IMPLEMENTATION_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9C_INTEGRATION_PLAN.md
docs/GNOSIS_FR_PE04_PHASE9C_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9C_SOURCE_AUDIT.md
docs/GNOSIS_FR_PE04_PHASE9D_INTEGRATION_ARCHITECTURE.md
docs/GNOSIS_FR_PE04_PHASE9E1_BUSINESS_REQUIREMENTS_DECISION_PACK.md
docs/GNOSIS_FR_PE04_PHASE9E1_DECISION_TRACEABILITY_MATRIX.md
docs/GNOSIS_FR_PE04_PHASE9E1_FIELD_SOURCE_PERMISSION_MATRIX.md
docs/GNOSIS_FR_PE04_PHASE9E1_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9E1_STAKEHOLDER_APPROVAL_MATRIX.md
docs/GNOSIS_FR_PE04_PHASE9E_PREFLIGHT_REPORT.md
docs/GNOSIS_FR_PE04_STAKEHOLDER_DECISION_PACK.md
docs/GNOSIS_FR_PE04_TECHNICAL_BASELINE.md
docs/GNOSIS_FR_PE04_VERIFICATION_MATRIX.md
docs/LABORATORY_REQUISITION_PHASE1.md
docs/LABORATORY_REQUISITION_PHASE2.md
docs/LABORATORY_REQUISITION_PHASE3.md
docs/LABORATORY_REQUISITION_PHASE6.md
docs/PHASE8F_WORKSPACE_BASELINE.json
docs/SYSTEM_DEFAULT_CATALOGUE.md
docs/stakeholder-review/CLIENT_REVIEW_BRIEF.md
docs/stakeholder-review/CLINIC_REVIEW_BRIEF.md
docs/stakeholder-review/GNOSIS_REVIEW_BRIEF.md
docs/stakeholder-review/RESPONSE_TRACKING_GUIDE.md
docs/stakeholder-review/TECHNICAL_REVIEW_BRIEF.md
e2e/addresses.spec.ts
e2e/business-switching.spec.ts
e2e/clinic-health.spec.ts
e2e/gnosis-preview/index.html
e2e/gnosis-preview/main.tsx
e2e/gnosis-preview/preview.spec.ts
e2e/gnosis-preview/template.png
e2e/gnosis-preview/vite.config.ts
e2e/order-permissions.spec.ts
e2e/partner-lifecycle.spec.ts
e2e/requisition-ui/index.html
e2e/requisition-ui/link.tsx
e2e/requisition-ui/local-health-fixture.spec.ts
e2e/requisition-ui/main.tsx
e2e/requisition-ui/vite.config.ts
eslint.config.mjs
inspect-admin-user.cjs
inspect-blood-test-table-readiness.cjs
inspect-business-registration-readiness.cjs
inspect-business-registration.cjs
inspect-business-type-seed-readiness.cjs
inspect-catalog-deactivation.cjs
inspect-migration-history.cjs
inspect-neon-columns.cjs
inspect-neon-readonly.cjs
inspect-neon-schema.cjs
inspect-nric-readiness.cjs
inspect-null-tag-partners.cjs
inspect-order-item-anomalies.cjs
inspect-order-item-fks.cjs
inspect-order-item-indexes.cjs
inspect-order-item-integrity.cjs
inspect-order-items.cjs
inspect-partner-business-mapping.cjs
inspect-partner-indexes.cjs
inspect-partner-locations.cjs
inspect-partner-null-tags.cjs
inspect-partner-types.cjs
inspect-smtp-certificate.cjs
migration-history-backup.json
neon-schema-inspection.txt
playwright.config.ts
playwright.gnosis-preview.config.ts
playwright.requisition-offline.config.ts
prisma-schema-preview.sql
prisma.offline.config.ts
prisma/local-account-fixtures.ts
prisma/migrations/20261020090000_baseline/migration.sql.backup
prisma/migrations/20261201090000_add_user_nric/migration.sql
prisma/migrations/20261201100000_official_catalogue_and_payment_attempts/migration.sql
prisma/migrations/20261201180000_address_defaults_and_snapshots/migration.sql
prisma/migrations/20261202180000_clinic_visit_health_record/migration.sql
prisma/migrations/20261203130000_catalogue_default_definitions/migration.sql
prisma/migrations/20261210100000_add_laboratory_requisition/migration.sql
prisma/migrations/20261216090000_local_health_fixture/migration.sql
prisma/schema.baseline.prisma
prisma/schema.email-verification-backup.prisma
prisma/seed-local-accounts.ts
public/templates/gnosis/FR-PE04-Rev05.pdf
scripts/catalogue-offline-guard.cjs
scripts/check-addresses-local.ts
scripts/check-catalogue-offline.cjs
scripts/check-redesign-http.cjs
scripts/check-redesign-local.ts
scripts/configure-approved-catalogue-local.ts
scripts/gnosis-page2-preview/inventory.py
scripts/gnosis-page2-preview/verify_print.py
scripts/gnosis-pdf-prototype/.gitignore
scripts/gnosis-pdf-prototype/fixture.ts
scripts/gnosis-pdf-prototype/render.py
scripts/gnosis-pdf-prototype/test_render.py
scripts/local-frpe04-health-fixture.ts
scripts/local-health-fixture.ts
scripts/local.cjs
scripts/phase8g-guard-integration.ts
scripts/phase8g-guard-supplement.ts
scripts/phase8g-query-integration.ts
scripts/prisma-local-auth.cjs
scripts/prisma-local-migrate-worker.cjs
scripts/prisma-local-migrate.cjs
scripts/prisma-local-verify.cjs
scripts/prisma-migration-file-guard.cjs
src/app/(admin)/admin/blood-test-packages/configure/[slot]/page.tsx
src/app/(admin)/admin/payments/page.tsx
src/app/(customer)/checkout/result/page.tsx
src/app/(customer)/payments/page.tsx
src/app/(partner)/partner-dashboard/appointments/[id]/page.tsx
src/app/(partner)/partner-dashboard/local-health-fixture/page.tsx
src/app/(public)/blood-tests/[id]/clinics/page.tsx
src/app/(public)/blood-tests/[id]/confirm/page.tsx
src/app/api/addresses/[id]/route.test.ts
src/app/api/addresses/[id]/route.ts
src/app/api/addresses/route.test.ts
src/app/api/addresses/route.ts
src/app/api/admin/blood-test-packages/[id]/clinics/route.ts
src/app/api/admin/blood-test-packages/[id]/editing.test.ts
src/app/api/catalogue-ownership.test.ts
src/app/api/checkout/verify/fixture.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/review/route.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/review/route.ts
src/app/api/clinic/appointments/[id]/requisitions/route.test.ts
src/app/api/clinic/appointments/[id]/requisitions/route.ts
src/app/api/clinic/appointments/[id]/route.ts
src/app/api/clinic/appointments/fixture-denial.test.ts
src/app/api/clinic/appointments/route.test.ts
src/app/api/clinic/appointments/route.ts
src/app/api/local/health-fixture/route.test.ts
src/app/api/local/health-fixture/route.ts
src/app/api/orders/[id]/route.test.ts
src/app/api/orders/route.test.ts
src/app/api/partner/active/route.test.ts
src/app/api/payments/[id]/route.test.ts
src/app/api/payments/[id]/route.ts
src/app/api/webhooks/ambank/route.ts
src/components/blood-tests/booking-payment-button.tsx
src/components/blood-tests/package-editor.tsx
src/components/blood-tests/participation-editor.tsx
src/components/checkout/delivery-address-selector.tsx
src/components/checkout/order-address.tsx
src/components/checkout/order-history.tsx
src/components/checkout/payment-reference.tsx
src/components/clinic/appointment-content.tsx
src/components/clinic/appointments.tsx
src/components/clinic/gnosis-page2-preview.css
src/components/clinic/gnosis-page2-preview.tsx
src/components/clinic/health-form-state.test.ts
src/components/clinic/health-form-state.ts
src/components/clinic/health-form.tsx
src/components/clinic/local-health-fixture-control.tsx
src/components/clinic/review-state.test.ts
src/components/layout/partner-view-guard.tsx
src/lib/active-partner.test.ts
src/lib/address-selection.test.ts
src/lib/address-selection.ts
src/lib/appointment-health.test.ts
src/lib/appointment-health.ts
src/lib/approved-blood-test-catalogue.test.ts
src/lib/approved-blood-test-catalogue.ts
src/lib/blood-test-catalogue.test.ts
src/lib/blood-test-catalogue.ts
src/lib/catalogue-api.ts
src/lib/catalogue-configuration.test.ts
src/lib/catalogue-configuration.ts
src/lib/catalogue-legacy-baseline.ts
src/lib/catalogue-readiness.test.ts
src/lib/catalogue-readiness.ts
src/lib/clinic-appointments.ts
src/lib/clinic-dashboard.test.ts
src/lib/customer-addresses.ts
src/lib/fixture-auth-adapter.test.ts
src/lib/fixture-clinic-scope.test.ts
src/lib/fixture-prisma-policy.server.ts
src/lib/fixture-prisma-policy.test.ts
src/lib/fixture-recovery-context.server.ts
src/lib/fixture-recovery-context.test.ts
src/lib/gnosis-page2-inventory.json
src/lib/gnosis-page2-preview.test.ts
src/lib/gnosis-page2-preview.ts
src/lib/gnosis-preview-drafts.test.ts
src/lib/gnosis-preview-drafts.ts
src/lib/laboratory-requisition-snapshot.test.ts
src/lib/laboratory-requisition-snapshot.ts
src/lib/laboratory-requisition-template.test.ts
src/lib/laboratory-requisition-template.ts
src/lib/local-health-fixture-clinic.server.ts
src/lib/local-health-fixture-manifest.test.ts
src/lib/local-health-fixture-plan.server.ts
src/lib/local-health-fixture-preparation.test.ts
src/lib/local-health-fixture-runtime.server.ts
src/lib/local-health-fixture-store.server.ts
src/lib/local-health-fixture.test.ts
src/lib/local-health-fixture.ts
src/lib/partner-view.test.ts
src/lib/partner-view.ts
src/lib/payments/ambank.test.ts
src/lib/payments/ambank.ts
src/lib/payments/order-transitions.test.ts
src/lib/payments/order-transitions.ts
src/lib/payments/provider.ts
src/lib/payments/quote.ts
src/lib/prisma-local-auth.test.ts
src/lib/prisma-local-migrate.test.ts
src/lib/requisition-readiness.server.ts
src/lib/requisition-readiness.test.ts
src/lib/review-canonical.server.ts
src/lib/review-snapshot.server.ts
src/lib/review-snapshot.test.ts
src/store/cart-store.test.ts
test-brevo-smtp.cjs
verify-data-integrity.cjs
verify-database-schema.cjs
verify-migration-history.cjs
vitest.catalogue-offline.config.ts
```
