# Laboratory requisition Phase 1 — prepared, not applied

Review date: 10 December 2026 (Asia/Kuala_Lumpur).

## Current schema inspected

- User, Partner, Order, OrderItem, BloodTestPackage and ClinicVisit have String
  CUID primary keys (PostgreSQL TEXT). ClinicVisitHealthRecord uses visitId as
  its String primary key and has JSON data, with a restrictive visit foreign key.
- OrderItem.orderId is required. Order.userId and partnerId identify patient and
  business. Their required relations use Prisma's default restrictive deletion
  behavior; no existing relation is changed.
- ClinicVisit.orderId is required and unique: Order.clinicVisit is optional.
  Health information is reached through orderItem.order.clinicVisit.healthRecord.
- OrderItem has quantity, unitPrice and totalPrice integers, itemType ProductType,
  optional packageNameSnapshot, includedTestsSnapshot JSON and preparation snapshot.
  Its optional package relation uses ON DELETE RESTRICT.
- BloodTestPackage contains current definitionTestLabels and price. These are
  mutable catalogue data, not substitutes for historical purchase snapshots.
- User.partners represents ownership; no duplicate Patient/Appointment model or
  patient/clinic/order/visit foreign key was added to the requisition.

## Model: LaboratoryRequisition

| Field | Meaning |
| --- | --- |
| id | String CUID primary key, independent requisition identity |
| orderItemId | Required unique String FK; exactly one item per requisition and at most one requisition per item |
| formCode | Required Gnosis form identifier; no unverified value/default supplied |
| formRevision | Required official form revision string |
| templateHash | Required template content hash or stable version identifier; algorithm/actual value intentionally unspecified |
| status | New enum, DRAFT by default or SUBMITTED only |
| data | Required JSON object, default {}; editable clinic-entered draft fields |
| submittedSnapshot | Nullable JSON; required nonempty object at submission; immutable thereafter |
| revision | Integer starting at 1, increments by exactly 1 on each draft update including submission |
| createdAt | Creation timestamp, default database current time; immutable |
| updatedAt | Prisma-managed last update timestamp |
| submittedAt | Nullable timestamp; populated only on submission |
| createdById | Required User FK identifying creator; immutable |
| updatedById | Required User FK identifying most recent editor |
| submittedById | Nullable User FK; required on submission |
| orderItem | Required item relation with restrictive delete/update actions |
| createdBy / updatedBy / submittedBy | Named User relations, all with restrictive delete/update actions |

Inverse fields: OrderItem.laboratoryRequisition and User's
laboratoryRequisitionsCreated/Updated/Submitted arrays. No other models need
inverse relations. User roles/clinic ownership must still be authorized by the
future application; an actor FK establishes existence, not permission.

One package item containing 24, 5 or 28 test labels gets one requisition with all
its purchased labels in its snapshot. Two separately purchased items get two.
Quantity does not multiply requisitions: the requested unit is OrderItem.

## Migration

`prisma/migrations/20261210100000_add_laboratory_requisition/migration.sql`

Prisma generated the structural SQL from before/after schema datamodels offline.
It creates LaboratoryRequisitionStatus and laboratory_requisitions, a primary
key, a unique orderItemId index, status/createdAt index, three actor indexes and
four restrictive foreign keys (one OrderItem, three User). No existing table
records are changed, no requisitions are backfilled and no packages activated.

Additional SQL CHECK constraints require positive revision, nonblank template
identifiers, object draft data and consistent submission fields. JSON null is not
accepted as an object snapshot. DRAFT requires null submission fields; SUBMITTED
requires a nonempty object snapshot, timestamp and submitter.

A new trigger/function on the new table requires insertion as DRAFT/revision 1,
freezes identity and creation audit, enforces revision increments, rejects every
update to a submitted row (including reopening/no-op updates), and rejects every
row deletion including draft deletion. This conservative retention policy avoids
accidental history loss; any discard/correction workflow needs separate approval.
It is not protection against a privileged operator disabling triggers or dropping
objects. No permissions or existing triggers are changed.

## Snapshot and future implementation contract

At submission, atomically capture patient identity used on the form, relevant
visit health data, clinic/practitioner details, purchased package name, quantity,
unit/total purchase prices, all historical test labels, form/template identifiers
and requisition contents. JSONB supports these sections without new duplicate FKs.
The exact Gnosis payload structure and mandatory clinical fields remain to be
defined/validated in the later submission implementation. The database currently
checks object shape and state consistency, not individual clinical fields.

Use OrderItem.packageNameSnapshot/includedTestsSnapshot and purchase prices,
not the current package definition, as historical sources. Older items can have
missing snapshots; reject/flag incomplete submission rather than invent labels or
silently copy today's catalogue. No historical data was queried in this task.

Future edit/submit operations must compare id AND expected revision in their
update predicate, increment revision and set updatedById from the session. The
trigger does not itself establish the caller's expected revision. Submission must
set snapshot/status/submittedAt/submittedById in the same transaction. Client
generation, APIs, payment eligibility, automatic creation, printing and external
lab transmission are not implemented here. Required FKs guarantee at most one,
not automatic creation of a requisition for every purchased item.

## Offline validation and safety

Commands executed via a temporary Node harness outside the project:

```text
prisma validate --schema <isolated-temp>/after.prisma
prisma migrate diff --from-schema-datamodel <isolated-temp>/before.prisma --to-schema-datamodel <isolated-temp>/after.prisma --script
node <isolated-temp>/review.cjs
git -c core.safecrlf=false diff --check
```

The installed Prisma CLI ran with the isolated directory as cwd; schema copies
also lived there. The copies replace env(DATABASE_URL) with a non-resolving,
credential-free offline placeholder. Child environment was explicitly limited to
OS execution/temp paths and disabled update notices. No project runner, env
loader, Prisma client, datasource diff, shadow database or database command ran.

- Prisma validation passed; relations and types accepted.
- Offline schema diff generated only the new enum/table/indexes/foreign keys.
- Static review confirmed migration base equals generated SQL and extra guards
  are present. Trigger behavior was reviewed, not executed against PostgreSQL.
- SHA-256 comparison confirmed all 15 pre-existing migration files (including
  the existing backup and lock file) unchanged byte-for-byte during this task.
  A pre-existing baseline migration modification remains untouched.
- Git diff whitespace check passed.
- An initial shell-quoting attempt failed before execution; a child-process
  EPERM attempt was rerun successfully with permission for offline processes.

No database connection/write, environment-file read, credential access, previous
migration edit, package change, payment change, commit, push or deployment occurred.
The migration has NOT been applied. Database constraint/trigger execution and
migration-history replay remain untested under the explicit offline restriction.
Stop here; applying the migration requires separate approval.
