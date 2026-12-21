# Phase 9D: appointment integration architecture and implementation preparation

17 December 2026. Design only. No application, schema, migration or database change.
This document defines a proposed implementation contract; it does not approve
expanded clinical capture, authorize any write, or declare an appointment eligible.
All BR01-BR20 remain unresolved. No database was contacted to refresh Phase 9A.

## 1. Inspected implementation and reuse boundary

Reviewed the Phase 9C integration proposal and source audit, appointment-content,
HealthForm/health controller, draft controller, review controller and GET handler,
requisition GET/POST/PATCH, appointment scope/health handler, catalogue clinic
authorization, Prisma models, draft validation and server readiness policy.

| Current implementation | Integration decision |
| --- | --- |
| `AppointmentContent` mounts HealthForm and RequisitionDrafts under CoordinatedReview; ordinary anchors already exist | Keep a single appointment shell and these controllers; extend the item editor, not a duplicate health form |
| Fixture branch mounts only HealthForm | Preserve branch, API denial, shared query exclusions and SQL guards; never import synthetic drafts into this branch |
| Health belongs to ClinicVisit; identity comes from order.user | Reuse these authoritative sources; no patient copy in editable Page 2 |
| LaboratoryRequisition.orderItemId is unique; item belongs to order; visit.orderId is unique | One requisition per purchased item, one shared visit health source; verify association server-side |
| Production clinical allowlist is only yourReference and urgent | Keep current behavior until a separately approved expanded allowlist exists |
| Health uses parent visit lock, expected timestamp and monotonic updatedAt | Retain unchanged, including absent record/null revision semantics |
| Draft uses numeric expectedRevision and conditional DRAFT update | Extend concurrency checks and add atomic revision history |
| Review compares saved health/draft revisions, purchase equality and template identity | Retain temporary unsigned review; it is not submission proof |
| Existing draft creator/latest editor metadata, no per-edit history | New history storage required for the proposed durable version contract |
| Readiness evaluator allows limited draft/review, blocks finalization/printing | Its draft readiness is not permission for all 225 fields; introduce no caller-controlled bypass |

Phase 9C browser IndexedDB is synthetic-only, local and unauthenticated. It is not
an application repository, migration source, signed proof or audit trail. Leave
that preview and its stored drafts independent and unchanged.

## 2. Ownership and association

```mermaid
flowchart LR
  Clinic[Approved active clinic] --> Order
  Patient[Existing User identity] --> Order
  Order --> Visit[ClinicVisit: one per order]
  Visit --> Health[Existing health record and timestamp]
  Order --> Item[Purchased blood-test order item]
  Item --> Req[One LaboratoryRequisition]
  Req --> Versions[Proposed immutable draft versions]
  Health --> Review[Temporary combined read model]
  Req --> Review
  Patient --> Review
```

An appointment URL is context, not ownership. The current authorization principal
is the authenticated PARTNER who owns the selected APPROVED CLINIC. Resolve it
through requireClinic/getPartnerContext; never accept owner, patient, clinic or
actor IDs from a body. BR19 must approve any staff delegation before adding it.

Derive clinic and patient through the existing order. Derive the visit through
orderId. Do not add redundant editable patientId, clinicId or visitId columns to
the requisition. Validate that the requested item and visit have the same order
on every operation; a unique item FK alone cannot prove this URL association.
An item/visit order-association change must invalidate any loaded review. Audit
all writers before release; do not assume an arbitrary future relink is harmless.

Page 2 may display authoritative identity/health only through a read-only view
model. Patient corrections remain in their approved source workflow. Page 1 data
does not become Page 2 clinical text automatically. For example, race/ethnic and
healthConditions/history are not silently treated as equivalent fields. BMI stays
derived by the existing calculator. Missing health is distinct from an empty row.

The existing requisition purchase copy is intentional historical entitlement,
not a new catalogue lookup. Preserve it and compare against saved order-item
snapshots. Do not recopy prices/tests from live catalogue or translate printed
PDF codes into purchased mappings. A later approved immutable submission snapshot
would intentionally preserve historical source data, but is outside this design's
implementation scope and must not be confused with editable duplicate identity.

## 3. Eligibility and access matrix

| Operation | Required checks / distinction |
| --- | --- |
| List/detail/health | Existing clinic authorization and order scope; listing is broader than booking and does not require PAID |
| View an existing limited draft | Owned scoped visit/item, ordinary identity, supported saved schema; existing GET may return readOnly when payment/state becomes ineligible |
| Create/edit Page 2 | Ordinary user/order/item/visit, approved owned clinic, same-order BLOOD_TEST_PACKAGE item with package relationship, PAID payment, order not PENDING_PAYMENT/CANCELLED/REFUNDED, valid historical entitlement, supported template/schema; editing requires DRAFT and matching revision |
| Expanded editor | All above plus a server-owned approved field-policy version; only approved fields writable for the authorized role |
| Temporary combined review | Existing draft, supported sources, exact revisions, purchase/template equality, clean loaded controllers; existing read-only ineligible review notices remain descriptive, not mutation authorization |
| Finalize/submit/sign/clinical print | Blocked; no new endpoint or state transition in this phase |

Current create checks require a valid historical test snapshot, nonblank package
name, positive integer quantity and nonnegative integer unit/total prices. Current
GET/PATCH do not repeat every creation-time template/purchase comparison: the
expanded handler should do so rather than assuming old records are still valid.

The current route does not impose a visit-status whitelist or require a health
row before draft creation. Do not silently invent REGISTERED-only eligibility or
mandatory Page 1 completion. BR15/20 must decide lifecycle and requiredness. An
existing unpaid appointment's visibility never implies Page 2 entitlement. Current
package activation/participation is a booking concern, not sufficient historical
purchase evidence. Preserve current historical-view behavior.

Reject FRPE04_HEALTH_V1 by trusted classification and existing server/SQL defenses,
including direct item/review requests. A browser flag or forged PAID request cannot
grant access. Anonymous 401, invalid role/clinic or fixture 403, foreign/missing
scoped resource 404. Read-only is enforced server-side, never only by disabled UI.

## 4. Proposed model, versions and provenance

These are design names, not Prisma edits or an approved final clinical schema.

| Entity / field | Proposed purpose and constraints |
| --- | --- |
| LaboratoryRequisition | Keep identity, unique orderItemId, status, template identity, revision and actor metadata |
| `draftSchemaVersion` integer | New structural version, default 1 for existing limited data; version 2 only after approval and explicit supported conversion |
| `fieldPolicyVersion` nullable string | Approved server policy identifier for expanded capture; NULL means legacy limited contract, never inferred approval |
| existing `data.purchase` | Preserve validated historical copy; not PATCHable |
| `data.clinical` for expanded version | Strict typed approved field IDs only, omission preserves and explicit null clears; do not reuse the preview's generic string dictionary |
| Proposed RequisitionDraftVersion | id, requisitionId FK, revision, schemaVersion, fieldPolicyVersion, actorId FK, recordedAt server timestamp, eventKind, clinical delta, optional full clinical baseline, reviewed health revision metadata |
| Version uniqueness | Unique (requisitionId, revision); positive revision; restrictive FKs; immutable after insert under application DB role |
| Baseline | Full clinical values for CREATE or explicit legacy baseline only; subsequent versions store validated changed fields, not patient/health/purchase copies |

Event kinds proposed: CREATE, EDIT, LEGACY_BASELINE, SCHEMA_UPGRADE. Clinical deltas
are sensitive, access-controlled data, not console logs. History does not use
OrderStatusHistory or BehaviorLog. Use server actors and server timestamps, not
browser claims. Approval of retention, access, actor deletion and operational
purge procedures is required before a restrictive FK or append-only trigger is
deployed. Do not cascade-delete history. Do not advertise tamper-proof storage.

For existing rows, a future baseline is recorded as observation of the current
revision at migration time, with a separately defined system-migration principal;
it must not pretend to reconstruct old edits or name the latest editor as the
baseline creator. Reserve explicit provenance for that event before implementation.
Gaps before the baseline stay documented. Unsupported/malformed records fail
closed and remain untouched pending a correction plan.

Health history is not added implicitly. A recorded health timestamp says which
version was reviewed, but cannot reconstruct old health data after later changes.
If BR17 requires complete historical combined review, separately design health
version retention or approved review snapshots. This remains a dependency, not a
claim satisfied by requisition deltas.

All 225 source entries need a reviewed mapping row: source inventory ID, canonical
domain field, source of truth, editable role, type/unknown semantics, constraints,
policy decision and print placement. Existing reference maps to yourReference;
urgency maps to the existing nullable boolean. Signature, barcode and lab-office
notation must not be promoted to real authority fields. A blocked mapping is not
silently represented as an editable free-text escape hatch.

## 5. Proposed API contracts and compatibility

Keep existing v1 health and limited requisition endpoints unchanged. Add an
explicit versioned expanded route, rather than accepting 225 unknown fields into
the current PATCH. Proposed base:

`/api/clinic/appointments/{visitId}/items/{itemId}/requisition/v2`

| Method | Proposed contract |
| --- | --- |
| GET | No writes; authorized read model with supported schema/policy, revision, template, approved clinical values, read-only source displays, capabilities and fixed blocker codes |
| POST | Strict empty body; explicitly requested create only; builds sources server-side; returns 201 new / 200 existing supported draft without overwriting, or 409 unsupported legacy state |
| PATCH | Strict expectedRevision, expectedHealthRevision, schemaVersion, fieldPolicyVersion and data.clinical approved partial fields; reject identity, ownership, purchase, status, signatures and unknown fields |
| GET `.../v2/versions?beforeRevision=N&limit=N` | Proposed authorized bounded history, newest first; strict cursor/limit, no unscoped ID access; permissions/retention gate required before release |

Proposed PATCH illustration using only the already-existing reference field:

```json
{
  "expectedRevision": 4,
  "expectedHealthRevision": null,
  "schemaVersion": 2,
  "fieldPolicyVersion": "APPROVAL_REQUIRED",
  "data": { "clinical": { "yourReference": "SYNTHETIC EXAMPLE" } }
}
```

`APPROVAL_REQUIRED` is a documentation placeholder, not an accepted policy ID.
Null health revision asserts absence; it is not a bypass. Client policy/schema
values assert compatibility with server policy and confer no permission. Reference
limits stay at existing 100 characters unless a policy change is separately approved.
Proposed expanded PATCH rejects empty changes; equal-value explicit saves may
advance revision and record an EDIT event consistently. Reject revision overflow.

Response shape: `{requisition, sources, capabilities, blockers}` with explicit
allowlists. Capabilities are current server hints, never sufficient authority for
the next request. Do not echo arbitrary stored JSON or internal actor credentials.
400 malformed/unknown input; 409 stale revision/source, incompatible schema/policy
or lifecycle conflict; 422 structurally valid but invalid approved fields or unpaid
creation, retaining existing convention; sanitized 500 unexpected failure. Keep
private/no-store headers, bounded body size, no sensitive payload/exception logging.

Expanded browser mutations should require same-origin requests and the project's
reviewed CSRF/session mechanism, strict content type and Fetch Metadata policy.
Current v1 routes reject an Origin mismatch only when Origin is present; do not
describe that as mandatory-Origin enforcement. Specify and test v2 missing-header
behavior explicitly before release. No change to v1 protections is made here.

Compatibility: v1 readers/writers must fail closed for schema 2; update their
version gate before allowing any v2 writes. Old deployed binaries cannot safely
coexist with expanded records. Migration must not replace v1 clinical data with
the preview structure. An explicit schema-upgrade operation needs separate design
approval; do not opportunistically convert on GET or POST.

## 6. Transaction, stale writes and audit atomicity

Proposed v2 mutation sequence:

1. Validate session, ordinary identity, params, body, origin and field policy.
2. Start a short Serializable transaction. Acquire/recheck clinic and order rows,
   then visit, item and requisition in a reviewed common lock order. For multi-item
   operations sort IDs. Parent item lock coordinates absent requisition creation.
3. Reauthorize ownership/approval and reread payment/lifecycle, association,
   historical purchase and template/schema identity under the same transaction.
4. Compare expected draft revision and health presence/timestamp. Missing/changed
   health conflicts even for unrelated fields in this proposed v2 reviewed-context
   contract; v1's independent saving remains unchanged.
5. Merge only validated approved fields. Conditional update by item, DRAFT and
   prior revision; require exactly one row. Increment revision, set current actor.
6. Insert matching immutable version event in the same transaction. Failure of
   either operation rolls back both; never acknowledge a write without its audit.
7. Return committed revision and fresh allowlisted state. P2034/conditional misses
   return 409 without automatic PATCH retry. Lost responses require GET/reconcile,
   not blind replay. Duplicate POST uses unique item constraint and a fresh scoped
   read to return the winner, never upsert-overwrite it.

This lock order is a proposal requiring a complete writer inventory and deadlock
tests, including payment/refund, ownership/revocation, health, item and catalogue
maintenance writers. Existing health takes the visit lock; it must never be made
to acquire earlier locks afterward. Serializable snapshots may predate a lock wait;
retain conditional writes, uniqueness and serialization failure handling. A SQL
transaction cannot ensure real-time revocation beyond its defined serialization
cutoff. BR17 must approve payment/revocation cutoff and coordination; no new
guarantee is asserted from a design or mock test.

## 7. Page navigation and review/print workflow

Keep both pages mounted in the keyed appointment shell so anchor navigation does
not discard inputs. Add an accessible step header and item selector, preserving
each item's controller state. Page 1 save continues to save health only. After
confirmed success offer **Continue to Page 2** with focus moved to the Page 2
heading; do not automatically create a draft or imply Page 1 completeness.

Page 2 lists existing entitled items and eligibility reasons. User explicitly
opens/creates one draft; multiple items remain distinct. Show authoritative source
values read-only and only approved writable controls. Back to Page 1 preserves
draft edits. No eligible item means a clear explanation, not a fabricated booking.
The fixture retains its current saved message and blank-template reference link.

On 409 retain edits, invalidate review and require explicit reload/discard. Failed
reload retains edits. Disable duplicate saves synchronously. Ignore late responses
after unmount/context change. Access loss clears sensitive UI; do not delay
revocation for unsaved work. Existing leave/unload warnings are not a universal
router guard; forced navigation can lose drafts. No real drafts in browser storage.

Combined review remains blocked until health/list/all item controllers are loaded,
clean and conflict-free. Select one item, read fresh sources in a consistent
transaction and compare both revisions plus identity/purchase/template fingerprints.
Do not add clinical data to URLs; revision assertions are not signed proof. Clear
review on edits, reload, context change and existing expiry events. Immediate
remote-change detection is not guaranteed.

Future combined rendering consumes only an authorized immutable rendering DTO:
Page 1 health/identity followed by Page 2 for that item, exactly two pages. No
DOM scrape, browser-stored draft, client patient payload or independently fetched
page fragments. Validate fixed layout, font/glyph support, bounds and missing-value
representations; fail overflow instead of clipping, shrinking or adding pages.
Pin the original PDF bytes and version the renderer separately. Template remains
byte-identical. The Phase 9C raster prototype is test evidence, not approved
accessible clinical output.

No real-data combined print route is proposed for implementation before readiness
approval. Any later route must invoke requireRequisitionStageReady('printing')
plus fresh authorization, proof and source validation. Finalization likewise needs
its guard and a separately approved BR17 proof/snapshot/audit design. Token versus
persisted review, session binding, expiry/replay, key lifecycle if applicable,
retention and reprint are unresolved. No sign/submit/print button is enabled by
this plan. Existing synthetic output remains isolated and warned.

## 8. Migration and deployment plan (not executed)

Expanded JSON alone could fit the existing column, but durable versions and
explicit schema/policy compatibility require an additive migration for this design.

1. Approve field schema, audit retention/access, system-baseline actor/provenance
   and association immutability policy; inventory all current readers/writers.
2. Prepare additive columns and version table, FKs, unique/check constraints,
   immutable-history permissions/triggers and indexes. Do not alter fixture guards,
   health schema or submittedSnapshot semantics. Review existing SQL guard
   compatibility and catalogue integrity queries; do not assume compatibility.
3. Define separately reviewed legacy baseline/backfill with deterministic identity,
   bounded batches and rerun safety; no fabricated historical events. Validate
   malformed/unsupported data read-only before deciding remediation.
4. In a separately authorized disposable local database, apply migrations through
   actual Prisma bookkeeping. Validate checksums, rollback, histories, concurrency,
   ordinary queries and every fixture exclusion. No firxt_dev test writes implied.
5. Prepare backup/restore rehearsal and gated deployment: add compatible schema,
   complete Prisma generation, deploy v1/v2 version-aware code with expanded
   capture off, verify ordinary behavior, baseline approved rows, then explicitly
   enable only approved fields. No mixed old binaries after v2 records exist.
6. Rollback strategy is disable expanded writes and retain data/schema. Never drop
   history/columns or run old incompatible code over v2 records. Restore only via
   separately authorized recovery, considering writes since backup.

No migration file, schema edit, generator run or SQL operation was made in Phase 9D.

## 9. Risk and dependency register

| Risk/dependency | Required resolution / release evidence |
| --- | --- |
| BR01/02/14 mapping and entitlement | Approved mapping/name-only policy; no code inference from source labels |
| BR03/04/05 specimen/timing/fasting | Approved conditional data and unknown/timezone conventions |
| BR06/07/13 identity/representation/history | Per-field source and correction policy; no duplicate editable patient data |
| BR08/09 practitioner/clinic authority | Verified source and role policy; notation is not signing |
| BR10/11/12 urgency/copies/billing | Approved recipients, consent and payer sources; no payment inference |
| BR15 requiredness | Versioned mandatory/conditional/bounds matrix and negative/unknown semantics |
| BR16 corrections/retention | Immutable lineage, deletion/access/notification decisions |
| BR17 proof/audit/concurrency | Approved full-content review proof, writer coordination, cutoff and retention |
| BR18 layout | Gnosis acceptance, name cells, readability, accessible output, physical printer/overflow tests |
| BR19 staff access | Explicit actor/action/clinic matrix; existing owner-only access is not delegation |
| BR20 lifecycle/multiple items | Visit state eligibility, one-item review/output and correction lifecycle |
| Old clients / schema drift | Version gates before v2 writes; no silent upgrades |
| Missed nested/raw consumers | Repeat fixture/query/auth/report inventory and integration regressions |
| Lock/deadlock/response loss | Real disposable concurrency, rollback and uncertain-commit tests |
| Sensitive audit growth | Approved access, retention, encryption/backup controls and size limits |
| No eligible ordinary appointment | Later authorized integration needs legitimate existing test entitlement; never fabricate PAID |

All BR01-BR20 remain PENDING. Groups above assign dependencies, not applicability
exclusions or approval. Existing technical readiness blockers also remain intact.

## 10. Exact implementation sequence and acceptance gates

1. Review/approve this architecture and the 225-row domain/role/source mapping.
   Resolve applicable capture decisions before implementing expanded real-data fields.
2. Build pure versioned validators/view-model adapters and offline tests first;
   keep synthetic IndexedDB and UI entry point isolated.
3. Prepare migration artifacts and version-history repository with transaction
   tests using mocks; no application DB access in that work package.
4. Add version gates to existing readers/writers; implement scoped v2 GET and
   eligibility response, then explicit create/PATCH and atomic version insertion.
5. Extend the existing per-item controller and mount the approved editor under
   AppointmentContent. Preserve HealthForm saves, coordinator, dirty/conflict
   behavior, fixture branch and ordinary limited-draft compatibility.
6. Add field/keyboard/navigation tests, authorization matrix, forged ownership/
   policy/purchase/status rejection, stale health/draft, duplicates, no-auto-create,
   audit-failure rollback, schema incompatibility and fixture denial regressions.
7. Separately authorize disposable migration/SQL/race tests, including payment/
   revocation cutoff, nested/raw consumers and ordinary regression. Mocks do not
   satisfy this gate. Review failures before proceeding.
8. Separately authorize local deployment/backup/migration and legitimate ordinary
   appointment integration. Verify real session/clinic and eligibility without
   fabricated payment. Test Page 1 save, explicit Page 2 flow, reload and conflicts.
9. Only after distinct BR17/18/readiness approval, implement production review-proof,
   immutable rendering snapshot and combined output. Signing/finalization/submission
   remain a separately scoped implementation, not a consequence of draft saving.

Exit criteria per work package require code review, relevant unit/browser/type/lint
checks, official PDF hash verification and applicable real SQL evidence. Keep source
review, mocked tests, disposable tests and authenticated app evidence separately
labelled. Stop at any failed gate; do not substitute synthetic passes for real access.

## Phase 9D deliverable and safety record

Only this document was added. Source inspection and document whitespace checks
were performed; no implementation or runtime tests were needed or claimed for a
documentation-only design. No application code, schema, migration, official PDF,
prototype or fixture changed. No environment/credential read, database connection,
record write, requisition creation, payment/lab call, signing, finalization,
submission, transmission, deployment, commit or push occurred.
