# Phase 8C: local PostgreSQL runtime verification

16 December 2026, Asia/Kuala_Lumpur. Final socket recheck at 09:33:28 +08:00.
Read-only inspection; documentation is the only workspace change in this completion.

## Outcome

**Application process and observed local database connections verified. Current
authenticated clinic selection remains unverified.** An independent diagnostic
connection returned `::1:5432/firxt_dev`. Separately, PostgreSQL session metadata
matched all five observed application TCP connections to database `firxt_dev`.
This is stronger than configuration-file inference, but is not a query executed
inside the existing application Prisma client.

## Application process evidence

Read-only Windows TCP and process inspection identified:

| Evidence | Result |
| --- | --- |
| Listener | `::1:3000`, Node PID 29760 |
| Parent | Node PID 29300, Next.js and FiRxt-main workspace classification |
| Listener command classification | Next.js and FiRxt-main workspace |
| Launcher ancestor | Node PID 9088, local runner classification; parent cmd PID 14616 |
| Existing database sockets | Five established connections owned by PID 29760 to `::1:5432` |

Raw command lines and process environments were not printed or dumped. The
process checks returned IDs, executable names and classification booleans only.
This refresh confirms the earlier Phase 8C evidence; Phase 8B's missing listener
was a historical observation and is not the current result.

[package.json](../package.json) maps `dev:local` to
`node scripts/local.cjs next dev`. The [launcher](../scripts/local.cjs) reads
`.env.development.local`, validates PostgreSQL protocol, hostname `localhost`,
port 5432, database path `/firxt_dev` and permitted query parameters, then
explicitly supplies DATABASE_URL to its Next child. It sets the workspace cwd
and binds the application to localhost. Source inspection alone does not prove
the environment captured by an already-running process.

## Independent query provenance and target validation

The authorized diagnostic was an inline Node program using the installed Prisma
client in a **separate process**, not the application's singleton. It consumed
the launcher's existing local configuration in memory, without printing its
contents, credentials or connection string. It did not invoke the launcher,
fixture, migration, seed or any application endpoint.

Before initializing the connection it required:

- PostgreSQL protocol, exact hostname `localhost`, port 5432 and `/firxt_dev`.
- No URL query parameters except `schema=public`.
- All localhost DNS results to be `::1` or `127.0.0.1`.

After validation, the diagnostic pinned its own connection host to literal
`::1`, preventing a subsequent hostname resolution from reaching a remote host.
Only this in-memory diagnostic URL was adjusted; no application configuration
was changed. Prisma automatic environment-file discovery was disabled for this
client, with an explicit datasource and logging disabled. Errors were sanitized.

The diagnostic opened a Repeatable Read transaction and executed
`SET TRANSACTION READ ONLY` before its SELECTs. Identity and read-only mode were
checked before the clinic lookup or session correlation. The requested identity
query used `host(inet_server_addr())` to return the address as plain text:

```sql
SELECT host(inet_server_addr()) AS server_address,
       inet_server_port() AS server_port,
       current_database() AS database_name,
       current_setting('transaction_read_only') AS read_only;
```

| Field | Observed result | Approved target comparison |
| --- | --- | --- |
| server_address | `::1` | PASS: loopback |
| server_port | 5432 | PASS |
| database_name | `firxt_dev` | PASS |
| read_only | `on` | PASS |

The client was disconnected afterward. This identity result, considered alone,
proves only the independent diagnostic connection's target.

## Correlation with the existing application connections

Within that same read-only diagnostic transaction, a restricted
`pg_stat_activity` SELECT returned only database name, client address and client
port for the five already-observed application source ports. It did not select
SQL text, account names, patient information or authentication data.

| Application TCP source (`::1`) | Destination from Windows | Database from PostgreSQL session metadata |
| --- | --- | --- |
| 54244 | `::1:5432` | `firxt_dev` |
| 54245 | `::1:5432` | `firxt_dev` |
| 54246 | `::1:5432` | `firxt_dev` |
| 54247 | `::1:5432` | `firxt_dev` |
| 56872 | `::1:5432` | `firxt_dev` |

Windows confirmed these same five sockets still belonged to PID 29760 and were
established after the diagnostic. Matching address/port pairs across OS socket
ownership and server session metadata corroborate that the observed running
application connections use the intended database. No SQL was injected into the
Next process and no Prisma object was inspected in memory.

This is point-in-time correlation, not an atomic cross-system attestation or a
guarantee about future reconnections. It does not prove that no other code path
could ever create a different connection. No remote connection was attempted.

## Clinic identity and authenticated context

The independent local transaction selected only ID, name and status for the
previously identified clinic row:

| Clinic ID | Clinic name | Approval status |
| --- | --- | --- |
| `cmx49kp80000omzcgescqvu46` | Poliklinik Wangsa Maju | APPROVED |

**This verifies the local row, not the browser's current selected clinic.**
The existing [partner context](../src/lib/active-partner.ts) resolves the
authenticated user's owned businesses and active selection; the existing
[active-partner GET](../src/app/api/partner/active/route.ts) can return the
selected business. Source behavior and an HTTP 200 reported by the user do not
establish the response's clinic identity.

An attempt to access the existing localhost dashboard browser returned
`The browser access host is unavailable`. Earlier native inspection also could
not safely establish the browser URL. No cookies/tokens were extracted, no
replacement session was created, and no authenticated request was impersonated.
No browser navigation or application HTTP request was issued in this completion.

The missing evidence is a response through the existing authenticated browser
context confirming only the selected clinic ID, name and status. It must match
the row above. No diagnostic endpoint or application logging change is needed
to obtain that clinic evidence once safe browser access is available.

## Limitations and Phase 8D recommendation

- Application listener/workspace/launcher: PASS from process evidence.
- Independent local database identity: PASS from SQL.
- Existing application database connections: corroborated as local `firxt_dev`
  through OS/server session correlation; not an in-process Prisma identity query.
- Expected clinic row: PASS from local SQL.
- Current authenticated clinic selection: NOT VERIFIED; browser access blocked.

**Do not proceed to fixture creation yet.** Complete the authenticated clinic
check and retain the catalogue/fixture prerequisites documented in
[Phase 8A](GNOSIS_FR_PE04_PHASE8A_LOCAL_INSPECTION.md) and the
[fixture blocker report](GNOSIS_FR_PE04_LOCAL_TEST_FIXTURE_BLOCKER.md).
Package readiness, activation and participation were not re-audited here and
are not resolved by a successful database identity check. Payment, finalization
and printing restrictions remain unchanged. Phase 8D writes require explicit
authorization and a concrete eligible fixture plan; this report grants neither.

## No-change confirmation

Only this report was created. No database records, application source,
configuration or environment files were created, updated or deleted. No Neon or
other remote database was contacted. No server stop/restart, migration, seed,
reset, diagnostic endpoint, patient/order/appointment creation, payment action,
commit, push or deployment occurred. Existing work and mock tests were preserved;
no test suite was rerun. The temporary independent database session used only
transaction setup and read-only queries, then disconnected.
