# Phase 9C: integration proposal and unresolved decisions

17 December 2026. Proposal only. No appointment/API/database integration authorized
or implemented. The expanded preview schema is not a production clinical schema.

## Future ordinary appointment access

Keep AppointmentContent's existing ordinary Page 1/Page 2 anchors and coordinated
review. Keep the marked fixture on its health-only branch. Server authorization
must reject fixtures independently of hidden UI. Do not attach preview IndexedDB
data to an appointment or import it into a real requisition.

Reuse requireClinic and transactional current ownership/type/approval checks.
Scope the visit through its order to the selected clinic and IN_STORE_VISIT with
the requested blood-test item. Preserve paid-order and historical snapshot checks:
PAID, no CANCELLED/REFUNDED/PENDING_PAYMENT state, valid saved test snapshot,
package name, quantity and prices, pinned template identity, DRAFT/revision rules.
Current package activation does not substitute for historical entitlement.
Page 1 saving must not silently create Page 2, submit it or assert clinical consent.

## Association and data provenance

Retain visit/order/item/requisition associations server-side. Page 1 is the existing
visit health record with its independent revision. Page 2 belongs to one eligible
order item; do not merge item entitlements. An approved explicit field-by-field
source policy must distinguish patient identity, measured health, purchased tests,
clinic/practitioner data and manually reviewed observations. Never copy source
printed codes into purchased mappings. Reload/review must compare both revisions
and current source fingerprints; remote edits invalidate review. No snapshot of
the real health fixture is part of this preview.

## Ownership, persistence and concurrency

Server-owned clinic/actor scope is mandatory; a browser draft ID is not authority.
Use the existing expectedRevision compare-and-update pattern, but first approve
the expanded versioned clinical schema and migration/audit scope. Persist draft
versions and actor/time provenance atomically with mutation, with retention/access
policies approved under BR16/17/19. Reject stale updates without automatic merge;
retain user edits and offer explicit reload. Idempotent create should resolve the
existing item draft, not create a second requisition. Reauthorize every mutation.

The isolated browser history introduced in 9C is an append-only test convenience,
not an audit trail: the browser owner can alter/delete it, there is no authenticated
owner, timestamps are not evidence, and storage can be evicted. Never promote this
store into production clinical persistence. A schema/hash mismatch fails closed;
there is no silent draft migration or field stripping.

## Validation and combined output

Approve required/conditional/exclusive fields and formats before expanding the
server allowlist. Client validation helps editing but the server must validate the
same approved contract. Missing values must not become negative findings. Lab
office and practitioner fields need explicit role permissions; the preview's
editable areas grant none.

Generate a combined document only from an authorized, consistently reviewed
Page 1/Page 2 snapshot and pinned template. Verify layout bounds and overflow,
exactly two pages, template integrity, fonts, accessibility and accepted printer
output. The current raster-backed synthetic prototype is not an approved clinical
renderer. Production must preserve immutable submitted evidence and retained
render/template versions. Invoke server readiness and fresh authorization at any
future output/finalization boundary; signing, submission, transmission and print
release remain blocked. Current isolated outputs carry test warnings.

## Updated unresolved business-rule register

All statuses remain PENDING; this phase supplies no approval or exclusion evidence.
The authoritative owners/statuses remain in the existing stakeholder register.

| Rule | Decision still required |
| --- | --- |
| BR01 | Official purchased-test mapping/name-only acceptance and legacy policy |
| BR02 | Tag-on entitlement and dependency rules |
| BR03 | Specimen type/site/origin, tick/count conventions |
| BR04 | Actual collection timing, timezone and correction |
| BR05 | Fasting requirements and unknown handling |
| BR06 | Verified identity, DOB/age/passport and corrections |
| BR07 | Existing/declined/unknown value representation |
| BR08 | Practitioner authority and signature/stamp policy |
| BR09 | Gnosis clinic code ownership and maintenance |
| BR10 | Urgency, recipients, consent and escalation |
| BR11 | Copy recipients, distribution and two-page examples |
| BR12 | Lab payer/account/amount sources and reconciliation |
| BR13 | Clinical history/indication/therapy provenance |
| BR14 | Conditional services and entitlements |
| BR15 | Mandatory/conditional/unknown/bounds validation matrix |
| BR16 | Corrections, withdrawal, retention and notification |
| BR17 | Snapshot, review proof, concurrency, audit and versions |
| BR18 | Layout, character cells, readability, overflow and reprints |
| BR19 | Staff permissions, access and revocation |
| BR20 | Visit and multi-item lifecycle/output policy |

Before integration: approve those applicable decisions, then separately authorize
schema/API implementation and disposable integration/race testing. No ordinary
eligible appointment currently established by this phase. Do not fabricate one or
change payment evidence. Keep the existing fixture restrictions and readiness gate.
