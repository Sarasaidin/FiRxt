## Publication validation stopped

Final validation on 21 December 2026: 60 offline unit suites / 1,778 tests passed; TypeScript (no emit, incremental disabled), ESLint on proposed source files, and Prisma offline validation passed. Official FR-PE04 PDF SHA-256 remains `bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.

Publication stopped before staging: the desktop draft lifecycle browser test failed with `page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot`. The remaining requisition browser run was interrupted following the requested stop-on-failure rule. A separate Gnosis-preview invocation exited 2 with only `One or more errors occurred.` No retry, test relaxation or source fix was performed. Browser validation is incomplete. No commits or push occurred; Vercel preview safety assessment remains pending.

# Approved publication reconciliation ? 21 December 2026

The user approved the complete Stripe sandbox overlay for publication. The proposal now contains exactly 222 unique paths and retains all 113 exclusions. Four group-2 paths were added: `src/lib/payments/stripe-test.server.ts`, `src/components/checkout/use-checkout-gateway.ts`, `src/lib/payments/stripe-test.test.ts`, and `e2e/requisition-ui/stripe-checkout.spec.ts`. Six existing entries use the approved overlay hashes; the reconciled webhook entries are retained. All other entries and exclusions are preserved.

The original candidate remains unchanged. Final publication validation is pending against a separate candidate. Historical validation sections below are prior evidence, not certification of this expanded candidate. Baseline migration execution remains blocked; the proposed HEAD baseline is unchanged. No database operation or deployment is authorised by this reconciliation.

# Webhook proposal hash reconciliation — 21 December 2026

This amendment updates only the two webhook SHA-256 entries in the proposal
manifest. Both paths already belong to group 2. Membership remains 218 proposed
paths and 113 exclusions. All other manifest metadata, including historical
validation/dependency records, is preserved; those historical results are not
validation of the newly reconciled proposal. The existing `source` labels refer
to the original preparation and do not imply equality with the preserved candidate.

| File | HEAD blob SHA-256 | Preserved candidate / previous manifest SHA-256 | Current working / reconciled manifest SHA-256 |
| --- | --- | --- | --- |
| `src/app/api/webhooks/stripe/route.ts` | `3107982a1fc86b9bfbf8264087692c2f2a0334da4b98c88fdc3cabb4122f6cc3` | `34ad0694c125121d855da0c6d8483a7292c2bcced305126d0fff45af7c279de4` | `014c84346aeab80d8a06e53bf2a0e266e1c5339b635fbc814f052f2cfe29adb1` |
| `src/app/api/webhooks/stripe/route.test.ts` | `b62c4df76107d4f92734d3dc4ac161a125e7719abdd703db3b5fd6e17ab7a9bc` | `c5113b748ddeae6233529c79c03af5851e4ffcb0331af49b3f2c19751c987644` | `61f472b3e1dcf09acb913bedbe37198740fbe193aa5d58a7a0ae6b832d61937b` |

HEAD is `d08ffd6a13675804321d0d82d954502c3616f8df` on
`feat/gnosis-frpe04-page2-integration`. Hashes cover exact bytes: Git blob bytes
for HEAD and on-disk bytes for working/candidate copies. The preserved candidate
at `test-results/page2-branch-preparation/candidate/` was not rewritten.

Compared with HEAD, these files also contain the earlier restricted-fixture
protections. Compared with the preserved candidate, the working files include
the prior Stripe test-flow overlay (database/test-mode guards, attempt binding
and reconciliation, asynchronous events, catalogue fingerprints and sanitized
error logging) as well as the official system-owned package correction.
The latter recognises current official slots/version with null ownership and
SHARED visibility, retains active/approved checks, rechecks lab readiness, and
preserves partner-owner verification and the selected clinic association.
Tests cover ownership rejection, readiness, ordered snapshots, duplicate events,
and local test payment/fingerprint validation. These are mocked regressions,
not ordinary-appointment database acceptance or authoritative lab-code approval.

**Packaging remains blocked.** Both current files import
`src/lib/payments/stripe-test.server.ts`, which is absent from the 218-path
manifest and preserved candidate. Updating only these hashes does not produce
a dependency-complete candidate. The earlier dependency-closure claim below
does not apply to this reconciliation. No dependency path was silently added.
A separately scoped review must either reconcile the complete Stripe overlay
and its dependencies or prepare an ownership-only candidate against the old
baseline. Neither action was performed here.

Verification rerun on the current working implementation:

```text
node node_modules/vitest/vitest.mjs run src/app/api/webhooks/stripe/route.test.ts
1 test file passed; 42 tests passed; exit 0
```

The prior 171 tests across six suites, TypeScript, ESLint and whitespace results
remain prior implementation evidence, not a fresh full-candidate certification.
No application source, migration, database, candidate snapshot or Git history was
modified during reconciliation. Nothing was staged, committed, pushed or deployed.
Migration execution remains blocked under the separate baseline decision.

# Final release-readiness review (historical)

21 December 2026. **Browser reliability fixed; publication and real-record release remain blocked.**
This section supersedes the validation and blocker status in the historical
preparation report below. The proposal remains exactly **218 paths / 113 exclusions**.
Nothing is staged, committed, pushed or deployed.

## Four blocker decisions

| Blocker | Decision |
| --- | --- |
| Historical environment secrets | Confirmed exposure; rotation/revocation evidence required before publication |
| Default browser timeout | Fixed test measurement overhead; final suite result recorded below |
| Baseline migration compatibility | Preserve both byte versions; exclude local edit; deployment compatibility remains a separate gate |
| Real database acceptance | Requirements established; no eligible ordinary appointment acceptance performed |

### Historical secret review

Privately inspected historical environment files across available local Git refs.
The credential-bearing `.env` blob in commit
`37c76331bcc849924c1b0ec210e1235123572635` contains `DATABASE_URL` with a PostgreSQL
username and a non-placeholder password for **Neon PostgreSQL**. This is an actual
credential-bearing connection string, not merely an empty example. Current validity
cannot be established without service-side evidence; no service was contacted.
No other credential category was identified in the inspected historical `.env`.
Commit `eff6f36` stopped tracking the file but did not remove the reachable blob.

Treat the exposed database role password as compromised. The service owner must
rotate/revoke it, or provide evidence that it has already been revoked, and update
its legitimate consumers. Any reuse requires separate owner review. No password,
connection string, username, host identifier, cookie or token was printed or put
in this report. No credential rotation or history rewrite occurred. Historical
publication policy must also be explicitly reviewed; deleting the current file
alone is insufficient. **Do not push the inherited history yet.**

### Browser reliability correction

The failed default trace measured **16,128 ms** across the field geometry loop.
It issued repeated locator resolution, bounding-box and attribute calls for every
control (222 waitForSelector and 219 getAttribute calls in the trace). Screenshots
also took about 7.3 seconds collectively, but were retained. The expanded form
made sequential protocol round trips a substantial part of the 45-second budget.

Changed only `e2e/requisition-ui/drafts.spec.ts`: measure every input/select in one
`evaluateAll` call, then retain each checkbox/text width and viewport-edge assertion.
Added a nonempty measurement assertion. No controls are skipped, lifecycle assertions
removed, screenshots suppressed, retry added or timeout increased. Production form,
API, authentication, fixture restrictions and database code are unchanged.

The draft scenario now takes desktop **17.6s**, tablet **11.7s**, mobile **11.8s**.
These timings are one normal-suite run, not a guarantee for every machine.

### Baseline compatibility decision

`prisma/migrations/20261020090000_baseline/migration.sql`:

| Byte source | SHA-256 |
| --- | --- |
| HEAD, BOM + LF | `7bae7717dc31f8afa506420aab61afb51d7071ec8b9f2453052d80473b313c24` |
| Working copy, no BOM + CRLF | `dba0e3101940806d0e6bf0a92057b2176e51a6dd9cdb2d24e70545fe112a0045` |
| Local backup, BOM + CRLF | `8387971a4e8837422827d4cd39f62425a5adcf23bf8581c4f9c1fdb999637be0` |

SQL text is identical after BOM/line-ending normalization. That does not make the
raw migration checksums identical. The working hash predates this integration
(recorded in the Phase 8F workspace baseline); its exact edit author/command is
unknown. The committed origin is `f4296bc` from 22 October 2026.

The existing Phase 8G?8H read-only report records fourteen successful migrations
matching then-current local files, including the later successful baseline; an
older differently checksummed attempt was rolled back. This is historical evidence,
not a fresh database query or a newly extracted raw baseline history row. Existing
local migration evidence separately records the fixture migration PASS on
16 December at 05:42:17 UTC. No database was contacted in this review.

**Safe decision:** leave the applied working migration and backup untouched, retain
HEAD bytes in the candidate, and keep the local baseline edit excluded. Do not
normalize, overwrite, deploy or run resolve to force agreement. Before any migration
execution, obtain a fresh authorized read-only successful-baseline checksum inventory
for the intended target and an approved compatibility procedure. The candidate's
HEAD checksum must not be assumed compatible with the existing local database.
The existing requisition migration EOF whitespace is also retained byte-for-byte.

### Real database acceptance readiness

Reviewed the current requisition route, clinic authorization, appointment scope and
historical snapshot validator. An ordinary appointment must have:

- A real authenticated PARTNER session and active APPROVED CLINIC owned by that
  user; ownership/approval is checked again inside the transaction.
- A visit associated with that clinic's IN_STORE_VISIT order and a blood-test item
  with a non-null package relationship. The requested item belongs to that order.
  This route has no additional explicit visit-status predicate; do not invent one.
- PAID payment and an order not PENDING_PAYMENT, CANCELLED or REFUNDED.
- A nonempty valid historical included-tests array and nonblank purchased package
  name; quantity is a safe integer >=1 and price totals safe integers >=0.
  Test names are required; historical codes are optional and are not established
  as approved Gnosis mappings by this validator. Never fabricate missing snapshots.
- A verified official template; an existing draft must be DRAFT to edit/preview,
  with a matching expected revision and supported data/history limits.
- Ordinary identity: the FRPE04 fixture remains denied. Its data is untouched.

Health-record availability is not a draft-creation prerequisite: missing Page 1
uses the existing empty health schema. Combined output reads current saved Page 1
and saved Page 2; this audit authorizes no health changes. Current catalogue labels
cannot replace historical purchase entitlement. Signing, finalization and external
submission remain blocked; BR01?BR20 are not resolved by draft saving.

Last recorded local audit found zero ordinary visits/orders; that observation was
not refreshed here. Future acceptance requires a legitimately eligible existing
appointment and separately authorized draft writes: save, reopen, edit, verify prior
revision and server actor/version metadata, reject stale/foreign-clinic writes,
then verify the saved two-page reference output. Do not fabricate a booking/payment
or use FRPE04_HEALTH_V1 to satisfy this gate. Mocked browser/unit success is not real
PostgreSQL or authenticated ordinary-appointment acceptance.

## Final validation

Validation ran against the preserved candidate snapshot with the test correction.
It shares installed node_modules/generated Prisma client; no clean install was run.

- Complete configured offline unit suite: **59 files / 1,717 passed**, native exit 0.
  The two pre-existing database claim suites remain excluded by the offline config;
  this is not a claim that live-database integration tests ran.
- Complete browser suite, unchanged default timeout/workers/retries: **12 passed / 0 failed, 2.7 minutes**.
- TypeScript `--noEmit --incremental false`: PASS.
- Scoped ESLint: **178 proposed code files PASS**, native exit 0.
- Offline Prisma validate: PASS, native exit 0, environment discovery skipped.
- PDF verification: exactly two unrotated 612x792 pages, saved synthetic content,
  source pixel mean delta 0 and changed-pixel fraction 0 outside overlay regions.
- Official PDF SHA-256 unchanged:
  `bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.

PowerShell's initial combined stderr redirection reported exit 1 for successful
unit/schema output; native Node subprocess capture confirmed both exit 0. Browser
PowerShell redirection likewise returned 1 despite the runner reporting 12 passed;
the Playwright last-run artifact independently records passed status. The
restricted PDF run could not access the local PyMuPDF installation through the
junction; the approved access rerun passed. These are not application failures.
Existing Prisma/Vite/Browserslist warnings remain. No dependency upgrade occurred.
Ignored logs are under `test-results/page2-branch-preparation/final-*.log`;
browser artifacts remain under the candidate's ignored test-results/report paths.

## Exact changes and next Git operation

Only these existing proposed files changed in this blocker-resolution pass:

1. `e2e/requisition-ui/drafts.spec.ts` ? batched geometry measurements.
2. `docs/GNOSIS_FR_PE04_PAGE2_COMMIT_MANIFEST.json` ? refreshed test hash and status.
3. `docs/GNOSIS_FR_PE04_PAGE2_BRANCH_PREPARATION.md` ? this final report.

All other 328 files from the original 329-file preservation snapshot remain
byte-identical. No application functionality, SQL guard, migration, PDF, environment
configuration, fixture or patient record changed. Ignored audit helpers, candidate
copies and test outputs are local artifacts, not additional proposed paths.

Branch remains `feat/gnosis-frpe04-page2-integration` at
`d08ffd6a13675804321d0d82d954502c3616f8df`, with an empty index.
**Ready for local review, not ready for push or production release.** Remaining gates:
credential revocation/rotation evidence and publication policy, migration checksum
compatibility before deployment, and real ordinary-appointment acceptance before
claiming database-backed acceptance. A clean dependency installation remains untested.

The exact next Git operation is read-only review of the candidate-only packaging:

```powershell
git diff --no-index -- .gitignore test-results/page2-branch-preparation/candidate/.gitignore
git diff --no-index -- package.json test-results/page2-branch-preparation/candidate/package.json
```

Exit 1 here means differences are present. After explicit commit-scope approval,
use the manifest's literal per-group allowlists for staging; never `git add .`.
No staging/commit/push command is authorized or executed by this report.

---

## Historical branch preparation (superseded status)

# FR-PE04 feature branch preparation

21 December 2026. **Local branch prepared for review; no files staged or committed.**
This report supersedes the packaging status in the earlier pre-GitHub review.
It does not authorize a push, deployment, migration or clinical use.

## Branch and preserved work

Created `feat/gnosis-frpe04-page2-integration` at
`d08ffd6a13675804321d0d82d954502c3616f8df`, from
`feat/client-database-requirements`. The initial restricted branch command could
not create a ref lock; the authorized elevated retry succeeded. No checkout of
different source contents, stash, reset, amend, historical rewrite or remote Git
operation was performed. The index remains empty.

At preparation start there were 58 modified tracked files and 271 untracked files.
All 329 original changed/untracked file hashes were preserved. New preparation
reports and ignored candidate/test artifacts are the only file additions. No
application source or user data was changed.

An ignored candidate at `test-results/page2-branch-preparation/candidate/` contains
the current HEAD archive overlaid with the exact proposal. It does not borrow
untracked source files from the working tree. Installed `node_modules` is shared
through a local junction; this is not a clean dependency installation. No private
environment file was copied. The existing generated Prisma client is shared;
schema validation passed, but generation/deployment against another environment
is a separate gate. No new Git worktree/index/commit was created for the candidate.

## Proposed commit sequence

The exact path lists and dependency graph are in
[the commit manifest](GNOSIS_FR_PE04_PAGE2_COMMIT_MANIFEST.json), with readable
lists appended below. All entries are proposals, not staged content.

1. **Tooling and safe packaging** — 10 files.
   Suggested message: `chore: package offline Gnosis validation and local launcher tooling`.
   Includes the test/lint configurations, lockfile, local launcher and artifact
   exclusions. Two files use explicit candidate-only content described below.
2. **Atomic runtime prerequisites and Page 2** — 190 files.
   Suggested message: `feat(clinic): integrate protected appointments and versioned FR-PE04 drafts`.
   Includes schema/migration source, catalogue/booking contracts required by current
   guards, fixture containment, appointment/health routes and components, the source
   inventory/prototype, complete Page 2 integration, reference assets and tests.
3. **Source audit and release documentation** — 18 files including this report and
   the manifest. Suggested message: `docs: record Gnosis integration and release boundaries`.

Total proposal: **218 paths**. **113 pre-existing paths remain excluded** from
these commits, plus all ignored local/generated material. The two new preparation
documents account for the difference from the 216-path tested source/document set.

The 20-file Page 2 implementation inventory remains included in full. Its files
already contain earlier uncommitted implementation in addition to Page 2 changes.
Splitting those whole files into historical phase commits would produce missing
imports/routes or require inventing earlier versions. The atomic runtime commit
is intentional. It is not a claim that all 190 files were newly written for Page 2.

### Why the broader prerequisites are included

- The current appointment detail and dashboard require Page 1 APIs/controllers,
  approved-clinic context, scoped visit/item relationships and Page 2 routes.
- The schema contains existing NRIC, catalogue, payment-attempt, address snapshot,
  health, requisition and fixture fields. SQL fixture guards refer to these fields
  and tables. All seven existing untracked December migration sources accompany
  the schema; no new migration was authored or applied. Some earlier migrations
  contain backfills, so future deployment requires their own data/lock review.
- Fixture exclusion is shared across Prisma/auth, order/payment/checkout,
  webhook/recovery and analytics. Omitting those existing protections would leave
  a partial containment implementation.
- The current checkout guard lives in an already rewritten checkout route.
  Its idempotency/quote/payment-attempt contract requires the matching existing
  cart/booking, payment-result and address components/APIs. Keeping the current
  route while omitting its clients would break ordinary checkout compatibility.
  The unavailable AmBank provider remains unavailable; no provider call was made.
- Existing catalogue ownership checks and their four regression tests travel
  together. These are explicitly visible prerequisite security changes, not
  hidden Page 2 edits.
- Source inventory, preview layout and PDF verification dependencies are included.
  Existing synthetic prototype and fixture restrictions remain intact.

Unrelated registration/validation changes, customer profile presentation, admin
layout/navigation and local account/migration inspection tools remain outside the
proposal. Those tracked files use HEAD contents in the candidate; their working
copies were not reverted. The exact exclusions distinguish these from local
files that must never be published.

### Two partial packaging files

Do not whole-file stage these working copies later without comparing the candidate:

- `package.json`: the candidate retains the working dependency versions and
  `dev:local`, `build:local`, `db:migrate:local`, `test:local`, but excludes the added
  `db:seed:local-accounts`, `test:local:database` and `test:browser:local` scripts.
  Their account/data-runner/default-browser targets are outside this proposal.
  Existing HEAD scripts, including the original seed command, are not rewritten.
- `.gitignore`: the candidate retains the current artifact/plan exclusions and adds
  exact root-relative exclusions for the local dump, backup, inspection and account
  paths listed in the manifest's `additionalIgnorePaths`. This prevents accidental
  later staging without hiding intended source directories.

These proposed contents exist only in the ignored candidate and are hashed in
the manifest. Original package/ignore files remain unchanged. Review those exact
bytes before applying the packaging changes and staging after approval.

## Dependency evidence

Static traversal found **446 local import edges and 103 unique imported paths**,
with zero unresolved imports in the candidate. The manifest records every edge,
including dependencies supplied unchanged by HEAD. Explicit dynamic checks cover
appointment list/detail/health/requisition/review/active-partner routes, fixture
control and guard migration, checkout/address/payment routes, and PDF/PNG/inventory
assets. Linked prerequisite Markdown documents are included recursively.

The candidate passed the broader unit suite and TypeScript without unrelated
untracked source. This supports completeness of the proposed runtime/test tree;
it does not prove every live Next.js route or SQL trigger was executed. Shared
installed dependencies and the generated client mean a clean lockfile install,
client generation and authenticated ordinary-record acceptance remain release
checks. No database-backed test was run in this phase.

## Baseline migration checksum investigation

Path: `prisma/migrations/20261020090000_baseline/migration.sql`.

| Version | SHA-256 | Encoding evidence |
| --- | --- | --- |
| HEAD | `7bae7717dc31f8afa506420aab61afb51d7071ec8b9f2453052d80473b313c24` | UTF-8 BOM, LF |
| Current working copy | `dba0e3101940806d0e6bf0a92057b2176e51a6dd9cdb2d24e70545fe112a0045` | No BOM, 497 CRLF endings |
| Local `.backup` | `8387971a4e8837422827d4cd39f62425a5adcf23bf8581c4f9c1fdb999637be0` | BOM, 497 CRLF endings |

All three contain identical SQL after BOM removal and line-ending normalization.
Git's normalized diff shows only the first-line BOM removal. Raw checksums also
reflect Windows line endings. This is an encoding-only change, not a SQL statement
change, but migration checksums are byte-sensitive.

Git history attributes the original file to `f4296bc`, 22 October 2026,
`Implement payment recovery and refund handling`. The working hash already appears
in `docs/PHASE8F_WORKSPACE_BASELINE.json`, proving this edit predates Phase 8F and
Page 2. Git cannot attribute an uncommitted edit to an author/process; no reliable
evidence identifies the exact command that removed its BOM.

Earlier Phase 8G/8H documentation reports that the later successful local baseline
matched then-current source, with an older attempt rolled back. That is historical
evidence only. No database or migration-history table was queried in this review.
Do not infer remote or current deployment checksums from a local backup file.

**Disposition:** preserve the working edit and backup; exclude both from the feature
commit. Candidate retains HEAD's baseline bytes. This avoids silently rewriting
historical migration source, but does not resolve compatibility with the existing
local applied checksum. Before migration/deployment, separately compare approved
database histories and decide the encoding/checksum policy. Do not run migrate
deploy, reset, resolve or alter migration history as part of branch preparation.
The feature is ready for code/packaging review, not migration execution.

## Sensitive content and history

The selected candidate scan found no private-key/provider-token patterns or
non-synthetic email literals. The only credential-URL patterns were the two known
nonconnecting placeholders in `prisma.offline.config.ts` (loopback port 1).
No secret value or patient record was displayed. The source PDF contains official
printed contact information, not patient data. Pattern scanning is not exhaustive
security attestation.

Current `.env*`, fixture manifests, backups, generated clients, `.next`, browser
traces, PDFs/screenshots and test outputs remain excluded. No local account scripts,
root inspection utilities, database dumps or environment file is in the proposal.
The earlier tracked `.env.example` modification is excluded; candidate uses HEAD.

**Historical publication blocker:** path-only Git history shows `.env` existed in
commit `37c7633` and was removed by `eff6f36` (`Stop tracking environment secrets`).
Its contents were not opened. This branch inherits that ancestry. Current ignore
rules or an empty index do not remove it. Before any public/new remote publication,
the owner must review that exposure and credential-rotation status. Any history
remediation requires separate authorization; no history was rewritten here and no
remote was contacted to infer existing exposure.

## Official template and fixture boundaries

Original PDF SHA-256 remains
`bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.
Its candidate bytes equal the working source and approved pin. All Page 2,
HealthForm, fixture guards and migration source selected from the working tree
are byte-preserved. The only candidate content adjustments are packaging metadata.
No fixture, health, requisition, payment or laboratory data was read or written.
No signing, finalization or transmission was enabled. BR01–BR20 remain unresolved.

## Validation results

Results below come from the candidate checks. Tests run from
the candidate directory, not from the original dirty source tree. Offline config
disables environment discovery and excludes the two existing database-backed
payment recovery claim suites. Browser tests use Vite with intercepted synthetic
APIs; they do not exercise the running clinic application.

The first candidate unit run had 1,713 passes and four failures because it included
the product/service ownership tests but omitted their existing route changes.
Both route changes were added unchanged to the proposal. No assertion, guard or
production implementation was weakened. The final complete rerun passed
**59 files / 1,717 tests**.

TypeScript passed on the final candidate. ESLint passed on all **178 proposed
TS/TSX/CJS/MJS files** (176 initial paths plus the two ownership routes). Offline
Prisma schema validation passed and explicitly skipped environment loading.
No migration or database command was executed.

Browser results: the complete candidate run had **11 passed / 1 failed** in
5.6 minutes. Desktop `drafts.spec.ts` exceeded the configured 45-second total
budget at the final reload (line 154). An unchanged focused 45-second rerun also
timed out there. A diagnostic focused run with CLI `--timeout=90000` passed the
same assertions, including the final error/empty/navigation checks. This shows
the scenario can complete with more time; it does not establish the exact cause
of the slowdown or clear the default-budget failures. The checked-in timeout
and test/application code were not changed. Earlier original-worktree browser
passes are historical evidence, not a replacement for these candidate results.

All 12 scenarios therefore have passing execution evidence across the runs,
but **the default-config candidate suite is not a clean pass**. Resolve its
timing/reliability before claiming merge-ready validation. One initial focused
CLI invocation rejected argument ordering before tests started; the corrected
invocations produced the results above. Traces remain ignored in the candidate.

PDF verification passed: exactly two unrotated 612 x 792 pages, official-source
hash unchanged, mean pixel delta 0 and changed-pixel fraction 0 outside editable
and warning areas. The generated document contains synthetic intercepted data.

Candidate whitespace inspection checked 213 text files. One pre-existing finding
remains: a blank final line at line 119 of
`prisma/migrations/20261210100000_add_laboratory_requisition/migration.sql`.
It was deliberately not reformatted because changing applied migration bytes to
silence a cosmetic warning would alter its checksum. The tracked working diff
otherwise passed `git diff --check`; candidate hashes and all 329 original file
hashes were verified unchanged. Nothing was staged.

Commands executed from the candidate (using installed dependency binaries):

```text
node node_modules/vitest/vitest.mjs run --config vitest.catalogue-offline.config.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/prisma/build/index.js validate --config prisma.offline.config.ts
node node_modules/@playwright/test/cli.js test --config playwright.requisition-offline.config.ts
node node_modules/@playwright/test/cli.js test e2e/requisition-ui/drafts.spec.ts --config playwright.requisition-offline.config.ts --project=desktop --reporter=list --output test-results/requisition-offline-diagnostic --timeout=90000
python -B scripts/gnosis-page2-preview/verify_integrated_print.py
```

Scoped lint used explicit paths for all 178 proposed source/configuration files.
Existing Vite/Browserslist/Prisma package-config warnings remain. No dependency
installation or update was performed. The candidate's tests explicitly exclude
the two real database claim suites; those suites are not claimed passed.

## Review and approval boundary

Review the three exact commit lists, the two candidate-only packaging files, the
113 exclusions and the migration/history findings. The runtime commit is broad;
approval of Page 2 alone should not obscure the earlier coupled prerequisite work.

After review, an authorized next step can apply the approved packaging metadata,
stage literal path allowlists, verify staged bytes and exclusions, then commit in
the proposed order. No `git add .`, force push, historical amend or cleanup of user
files is part of this plan. Current branch has no new commits and nothing staged.

**Ready for review, not approved for push or deployment.** Historical environment
exposure, baseline migration compatibility, default browser-test timing and
legitimate ordinary-appointment acceptance remain distinct release gates. The test fixture must not be used to
satisfy ordinary Page 2 eligibility.

## Exact proposed file lists

### Commit 1: chore: package offline Gnosis validation and local launcher tooling

```text
.gitignore [candidate-only package subset/ignore additions]
eslint.config.mjs
package-lock.json
package.json [candidate-only package subset/ignore additions]
playwright.gnosis-preview.config.ts
playwright.requisition-offline.config.ts
prisma.offline.config.ts
scripts/local.cjs
vitest.catalogue-offline.config.ts
vitest.config.ts
```

### Commit 2: feat(clinic): integrate protected appointments and versioned FR-PE04 drafts

```text
e2e/gnosis-preview/index.html
e2e/gnosis-preview/main.tsx
e2e/gnosis-preview/preview.spec.ts
e2e/gnosis-preview/template.png
e2e/gnosis-preview/vite.config.ts
e2e/requisition-ui/drafts.spec.ts
e2e/requisition-ui/index.html
e2e/requisition-ui/link.tsx
e2e/requisition-ui/local-health-fixture.spec.ts
e2e/requisition-ui/main.tsx
e2e/requisition-ui/mock-patient.spec.ts
e2e/requisition-ui/page2-integrated.spec.ts
e2e/requisition-ui/vite.config.ts
prisma/migrations/20261201090000_add_user_nric/migration.sql
prisma/migrations/20261201100000_official_catalogue_and_payment_attempts/migration.sql
prisma/migrations/20261201180000_address_defaults_and_snapshots/migration.sql
prisma/migrations/20261202180000_clinic_visit_health_record/migration.sql
prisma/migrations/20261203130000_catalogue_default_definitions/migration.sql
prisma/migrations/20261210100000_add_laboratory_requisition/migration.sql
prisma/migrations/20261216090000_local_health_fixture/migration.sql
prisma/schema.prisma
public/templates/gnosis/FR-PE04-Rev05-reference.png
public/templates/gnosis/FR-PE04-Rev05.pdf
scripts/gnosis-page2-preview/inventory.py
scripts/gnosis-page2-preview/verify_integrated_print.py
scripts/gnosis-page2-preview/verify_print.py
scripts/local-frpe04-health-fixture.ts
src/app/(admin)/admin/analytics/page.tsx
src/app/(admin)/admin/blood-test-packages/[id]/page.tsx
src/app/(admin)/admin/blood-test-packages/configure/[slot]/page.tsx
src/app/(admin)/admin/blood-test-packages/page.tsx
src/app/(admin)/admin/orders/[id]/page.tsx
src/app/(admin)/admin/orders/page.tsx
src/app/(admin)/admin/payments/page.tsx
src/app/(customer)/cart/page.tsx
src/app/(customer)/checkout/result/page.tsx
src/app/(customer)/orders/[id]/page.tsx
src/app/(customer)/orders/page.tsx
src/app/(customer)/payments/page.tsx
src/app/(partner)/layout.tsx
src/app/(partner)/partner-dashboard/appointments/[id]/page.tsx
src/app/(partner)/partner-dashboard/blood-test-packages/new/page.tsx
src/app/(partner)/partner-dashboard/blood-test-packages/page.tsx
src/app/(partner)/partner-dashboard/local-health-fixture/page.tsx
src/app/(partner)/partner-dashboard/orders/[id]/page.tsx
src/app/(partner)/partner-dashboard/orders/page.tsx
src/app/(partner)/partner-dashboard/page.tsx
src/app/(public)/blood-tests/[id]/clinics/page.tsx
src/app/(public)/blood-tests/[id]/confirm/page.tsx
src/app/(public)/blood-tests/page.tsx
src/app/api/addresses/[id]/route.test.ts
src/app/api/addresses/[id]/route.ts
src/app/api/addresses/route.test.ts
src/app/api/addresses/route.ts
src/app/api/admin/blood-test-packages/[id]/clinics/route.ts
src/app/api/admin/blood-test-packages/[id]/editing.test.ts
src/app/api/admin/blood-test-packages/[id]/review/route.test.ts
src/app/api/admin/blood-test-packages/[id]/review/route.ts
src/app/api/admin/blood-test-packages/[id]/route.ts
src/app/api/admin/blood-test-packages/route.test.ts
src/app/api/admin/blood-test-packages/route.ts
src/app/api/catalogue-ownership.test.ts
src/app/api/checkout/session/route.test.ts
src/app/api/checkout/session/route.ts
src/app/api/checkout/verify/fixture.test.ts
src/app/api/checkout/verify/route.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/editing.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/review/route.test.ts
src/app/api/clinic/appointments/[id]/items/[orderItemId]/review/route.ts
src/app/api/clinic/appointments/[id]/requisitions/route.test.ts
src/app/api/clinic/appointments/[id]/requisitions/route.ts
src/app/api/clinic/appointments/[id]/route.ts
src/app/api/clinic/appointments/fixture-denial.test.ts
src/app/api/clinic/appointments/route.test.ts
src/app/api/clinic/appointments/route.ts
src/app/api/clinic/blood-test-packages/[id]/route.test.ts
src/app/api/clinic/blood-test-packages/[id]/route.ts
src/app/api/clinic/blood-test-packages/route.test.ts
src/app/api/clinic/blood-test-packages/route.ts
src/app/api/local/health-fixture/route.test.ts
src/app/api/local/health-fixture/route.ts
src/app/api/orders/[id]/route.test.ts
src/app/api/orders/[id]/route.ts
src/app/api/orders/route.test.ts
src/app/api/orders/route.ts
src/app/api/partner/active/route.test.ts
src/app/api/partner/active/route.ts
src/app/api/payments/[id]/route.test.ts
src/app/api/payments/[id]/route.ts
src/app/api/products/route.ts
src/app/api/services/route.ts
src/app/api/webhooks/ambank/route.ts
src/app/api/webhooks/stripe/route.test.ts
src/app/api/webhooks/stripe/route.ts
src/components/blood-tests/booking-payment-button.tsx
src/components/blood-tests/package-editor.tsx
src/components/blood-tests/participation-editor.tsx
src/components/checkout/checkout-success-content.tsx
src/components/checkout/delivery-address-selector.tsx
src/components/checkout/order-address.tsx
src/components/checkout/order-history.tsx
src/components/checkout/payment-reference.tsx
src/components/clinic/appointment-content.tsx
src/components/clinic/appointments.tsx
src/components/clinic/coordinated-review.tsx
src/components/clinic/gnosis-draft-editor.tsx
src/components/clinic/gnosis-page2-preview.css
src/components/clinic/gnosis-page2-preview.tsx
src/components/clinic/health-form-state.test.ts
src/components/clinic/health-form-state.ts
src/components/clinic/health-form.tsx
src/components/clinic/local-health-fixture-control.tsx
src/components/clinic/requisition-draft-document.css
src/components/clinic/requisition-draft-document.tsx
src/components/clinic/requisition-draft-state.ts
src/components/clinic/requisition-drafts.test.ts
src/components/clinic/requisition-drafts.tsx
src/components/clinic/review-state.test.ts
src/components/clinic/review-state.ts
src/components/layout/partner-sidebar.tsx
src/components/layout/partner-view-guard.tsx
src/lib/active-partner.test.ts
src/lib/address-selection.test.ts
src/lib/address-selection.ts
src/lib/appointment-health.test.ts
src/lib/appointment-health.ts
src/lib/approved-blood-test-catalogue.test.ts
src/lib/approved-blood-test-catalogue.ts
src/lib/auth.ts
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
src/lib/delete-user.ts
src/lib/fixture-auth-adapter.test.ts
src/lib/fixture-clinic-scope.test.ts
src/lib/fixture-prisma-policy.server.ts
src/lib/fixture-prisma-policy.test.ts
src/lib/fixture-recovery-context.server.ts
src/lib/fixture-recovery-context.test.ts
src/lib/gnosis-draft-fields.ts
src/lib/gnosis-page2-inventory.json
src/lib/gnosis-page2-preview.test.ts
src/lib/gnosis-page2-preview.ts
src/lib/gnosis-preview-drafts.test.ts
src/lib/gnosis-preview-drafts.ts
src/lib/laboratory-requisition-draft-data.ts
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
src/lib/payment-recovery-claim-ownership.ts
src/lib/payment-recovery-claim.ts
src/lib/payment-recovery.test.ts
src/lib/payment-recovery.ts
src/lib/payments/ambank.test.ts
src/lib/payments/ambank.ts
src/lib/payments/order-transitions.test.ts
src/lib/payments/order-transitions.ts
src/lib/payments/provider.ts
src/lib/payments/quote.ts
src/lib/prisma.ts
src/lib/requisition-readiness.server.ts
src/lib/requisition-readiness.test.ts
src/lib/requisition-versioning.test.ts
src/lib/requisition-versioning.ts
src/lib/review-canonical.server.ts
src/lib/review-snapshot.server.ts
src/lib/review-snapshot.test.ts
src/lib/stripe.ts
src/store/cart-store.test.ts
```

### Commit 3: docs: record Gnosis source audit and integration release boundaries

```text
docs/GNOSIS_FR_PE04_BUSINESS_RULES.md
docs/GNOSIS_FR_PE04_FIELD_MAPPING.md
docs/GNOSIS_FR_PE04_LOCAL_TEST_FIXTURE_BLOCKER.md
docs/GNOSIS_FR_PE04_PAGE2_INTEGRATION_IMPLEMENTATION.md
docs/GNOSIS_FR_PE04_PAGE2_PRE_GITHUB_REVIEW.md
docs/GNOSIS_FR_PE04_PHASE8A_LOCAL_INSPECTION.md
docs/GNOSIS_FR_PE04_PHASE8C_DATABASE_RUNTIME_VERIFICATION.md
docs/GNOSIS_FR_PE04_PHASE8D_FIXTURE_FEASIBILITY.md
docs/GNOSIS_FR_PE04_PHASE8E_FIXTURE_DESIGN.md
docs/GNOSIS_FR_PE04_PHASE8F_IMPLEMENTATION_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9B_FIELD_INVENTORY.md
docs/GNOSIS_FR_PE04_PHASE9C_INTEGRATION_PLAN.md
docs/GNOSIS_FR_PE04_PHASE9C_SOURCE_AUDIT.md
docs/GNOSIS_FR_PE04_PHASE9D_INTEGRATION_ARCHITECTURE.md
docs/LABORATORY_REQUISITION_PHASE1.md
docs/LABORATORY_REQUISITION_PHASE2.md
docs/GNOSIS_FR_PE04_PAGE2_BRANCH_PREPARATION.md
docs/GNOSIS_FR_PE04_PAGE2_COMMIT_MANIFEST.json
```

## Exact excluded existing files

Preserve these locally. Tracked exclusions retain HEAD content in the candidate; untracked exclusions are absent. No deletion is proposed.

### unrelated environment example change

```text
.env.example
```

### local diagnostic/backup/account material; do not publish

```text
admin-promotion-detail-review.txt
check-all-neon-checksums.cjs
check-baseline-checksum.cjs
check-neon-email-table.cjs
check-neon-migrations.cjs
check-payment-recovery-columns.cjs
check-smtp-config.cjs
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
prisma-schema-preview.sql
prisma/local-account-fixtures.ts
prisma/migrations/20261020090000_baseline/migration.sql.backup
prisma/schema.baseline.prisma
prisma/schema.email-verification-backup.prisma
prisma/seed-local-accounts.ts
test-brevo-smtp.cjs
verify-data-integrity.cjs
verify-database-schema.cjs
verify-migration-history.cjs
```

### earlier documentation, utility or test outside runtime/selected validation scope; preserve separately

```text
docs/BLOOD_TEST_AMBANK_IMPLEMENTATION.txt
docs/FOUR_PACKAGE_CATALOGUE_PHASE_A.md
docs/GNOSIS_FR_PE04_ACCEPTANCE_CRITERIA.md
docs/GNOSIS_FR_PE04_AUDIT_AND_CORRECTION_PROPOSAL.md
docs/GNOSIS_FR_PE04_DECISION_REGISTER.md
docs/GNOSIS_FR_PE04_FINALIZATION_ACCEPTANCE_MATRIX.md
docs/GNOSIS_FR_PE04_FINALIZATION_DESIGN.md
docs/GNOSIS_FR_PE04_INTEGRATION_TEST_PLAN.md
docs/GNOSIS_FR_PE04_LIFECYCLE_AND_AUDIT_DESIGN.md
docs/GNOSIS_FR_PE04_MOCK_PATIENT_UI_TEST.md
docs/GNOSIS_FR_PE04_PHASE4_DESIGN.md
docs/GNOSIS_FR_PE04_PHASE7_READINESS_REPORT.md
docs/GNOSIS_FR_PE04_PHASE8B_RUNTIME_VERIFICATION.md
docs/GNOSIS_FR_PE04_PHASE8G_8H_EXECUTION_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9A_ELIGIBILITY_AUDIT.md
docs/GNOSIS_FR_PE04_PHASE9B_IMPLEMENTATION_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9C_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9E1_BUSINESS_REQUIREMENTS_DECISION_PACK.md
docs/GNOSIS_FR_PE04_PHASE9E1_DECISION_TRACEABILITY_MATRIX.md
docs/GNOSIS_FR_PE04_PHASE9E1_FIELD_SOURCE_PERMISSION_MATRIX.md
docs/GNOSIS_FR_PE04_PHASE9E1_REPORT.md
docs/GNOSIS_FR_PE04_PHASE9E1_STAKEHOLDER_APPROVAL_MATRIX.md
docs/GNOSIS_FR_PE04_PHASE9E_PREFLIGHT_REPORT.md
docs/GNOSIS_FR_PE04_STAKEHOLDER_DECISION_PACK.md
docs/GNOSIS_FR_PE04_TECHNICAL_BASELINE.md
docs/GNOSIS_FR_PE04_VERIFICATION_MATRIX.md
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
e2e/order-permissions.spec.ts
e2e/partner-lifecycle.spec.ts
playwright.config.ts
scripts/catalogue-offline-guard.cjs
scripts/check-addresses-local.ts
scripts/check-catalogue-offline.cjs
scripts/check-redesign-http.cjs
scripts/check-redesign-local.ts
scripts/configure-approved-catalogue-local.ts
scripts/gnosis-pdf-prototype/.gitignore
scripts/gnosis-pdf-prototype/fixture.ts
scripts/gnosis-pdf-prototype/render.py
scripts/gnosis-pdf-prototype/test_render.py
scripts/local-health-fixture.ts
scripts/phase8g-guard-integration.ts
scripts/phase8g-guard-supplement.ts
scripts/phase8g-query-integration.ts
scripts/prisma-local-auth.cjs
scripts/prisma-local-migrate-worker.cjs
scripts/prisma-local-migrate.cjs
scripts/prisma-local-verify.cjs
scripts/prisma-migration-file-guard.cjs
```

### historical migration byte change; separate checksum decision

```text
prisma/migrations/20261020090000_baseline/migration.sql
```

### unrelated registration/profile/admin layout/product/service/local-tool changes

```text
src/app/(admin)/layout.tsx
src/app/(auth)/register/page.tsx
src/app/(customer)/profile/page.tsx
src/app/api/auth/register/route.test.ts
src/app/api/auth/register/route.ts
src/components/layout/admin-sidebar.tsx
src/lib/prisma-local-auth.test.ts
src/lib/prisma-local-migrate.test.ts
src/lib/validations.ts
```

Ignored directories also remain excluded: `.env*` (except HEAD `.env.example`), `.local-frpe04/`, `.local-fixtures/`, `node_modules/`, `.next/`, `test-results/`, and `playwright-report/`.
