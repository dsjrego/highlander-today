# Database access and schema operations

> **Status:** current runbook. **Updated:** 2026-10-11. **Owner:** project maintainer.

Commands run from the repository root. Select the environment explicitly; a local `.env` does not identify production.

## Environment inventory

| Environment | Connection source | Known identity and evidence |
| --- | --- | --- |
| Development | Ignored repo `.env` | `127.0.0.1:5433/highlander_today`; local configuration inspected 2026-10-11 |
| Production | Authorized Neon credential via `HIGHLANDER_PRODUCTION_DATABASE_URL` | Pooled host `ep-tiny-darkness-aesq40rw-pooler.c-2.us-east-2.aws.neon.tech`, database `neondb`; read-only connection and Highlander community verified 2026-10-11 |
| Integration/e2e | `HIGHLANDER_TEST_DATABASE_URL` | Separate localhost database named `highlander_today_test`; test harness refuses other destinations |

Operator recovery detail: a saved production URL was found in `~/.zshrc` alongside `dbvectorprod`. Vercel project linkage is `.vercel/project.json` (`highlander-today`); CLI auth was present in `~/Library/Application Support/com.vercel.cli/auth.json`. These are credential locations, not portable dependencies or permission grants. Do not source the entire shell profile, print credentials, or copy them into tracked files.

The earlier production check found the community slug `highlander-today` and an empty legacy `communities.domain`. Active tenant-domain records were not inspected; the empty legacy value alone does not establish a tenant-resolution failure. That identity query alone does not verify migration state or source activity. The separate recovery rehearsal below verifies a logical backup and isolated restore.

## Read-only identity check

Preferred: inject the appropriately scoped URL through an authorized secret mechanism into `HIGHLANDER_PRODUCTION_DATABASE_URL`, then run:

```sh
npm run db:inspect -- --environment production
```

For this operator's existing saved credential, the explicit compatibility path is:

```sh
npm run db:inspect -- --environment production --credential-file ~/.zshrc
npm run db:inspect -- --environment local --credential-file .env
```

The script parses a connection without executing shell content, validates environment selection, passes credentials through child-process environment, and runs a fixed identity query inside a read-only transaction. It does not accept arbitrary SQL. Use a read-only database role for inspection when available; session read-only mode is an additional guard, not a replacement for scoped credentials.

The installed PostgreSQL 10 client needed `PGOPTIONS='endpoint=ep-tiny-darkness-aesq40rw -c default_transaction_read_only=on -c statement_timeout=10000'`, `PGSSLMODE=require`, and `PGCONNECT_TIMEOUT=10`. The inspection script handles the Neon endpoint option; modern supported clients should be preferred. Network approval requirements depend on the execution environment.

## Schema changes

1. Inspect the canonical `prisma/schema.prisma` and existing migration SQL. Create and review a migration in an isolated development database; use additive changes/backfills before removing or tightening data structures.
2. Rehearse the committed history with `npm run db:migrate:deploy` on a fresh test database. Compare its resulting schema to the intended Prisma schema; a successful apply alone does not establish absence of drift.
3. For an existing shared database, inspect migration state and schema drift before applying anything. Follow [baseline instructions](../../prisma/migrations/README.md). Never mark migrations applied merely to suppress an error.
4. Confirm the intended environment, tested recovery path, expected locks/data effects, and application compatibility. Apply reviewed pending migrations through `npm run db:migrate:deploy` with an authorized deployment connection.
5. Generate the client, deploy compatible application code, verify health and affected flows, and record the migration/deployment evidence separately.

`db:push` is available for disposable local prototyping only. It is not the production rollout procedure. Do not reset shared databases or run structural/demo seeds during routine deployment. Bootstrap accounts and tenant records through explicit, scoped operator steps.

## Backup and restore

Before a production schema change, identify the recovery point, acceptable loss window, restore destination, and authorized operator. Provider snapshots/branches may help; their existence, retention, and restore behavior must be verified rather than assumed.

For a logical backup, use a compatible `pg_dump` (the installed version 10 cannot dump a newer-major server). Inject `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`, and `PGSSLMODE` through the secret mechanism; avoid credentials in command arguments. Set a private umask and store the dump in protected storage outside the repository:

```sh
umask 077
pg_dump --format=custom --no-owner --no-privileges --file "$HIGHLANDER_BACKUP_FILE"
```

For a rehearsal, reconfigure those variables to a new, isolated restore database; inspect its identity before restoring:

```sh
pg_restore --exit-on-error --no-owner --no-privileges --dbname "$PGDATABASE" "$HIGHLANDER_BACKUP_FILE"
```

Check migration records, representative tenant/content counts, and critical application reads against the restored copy. Record restore time and results. The 2026-10-11 hardening rehearsal below supplies separate restore evidence. [PostgreSQL documents the client-version restriction](https://www.postgresql.org/docs/current/app-pgdump.html).


## Verified recovery rehearsal — 2026-10-11

Run `npm run db:rehearse-recovery -- --credential-file ~/.zshrc` with Node from `.nvmrc` and Docker running. The command only restores into a new temporary localhost database it owns; it never accepts a production restore destination. It validates the known source database/tenant, PostgreSQL 17, vector 0.8.0, and read-only transaction state. Use the corresponding unpooled Neon host for PostgreSQL 17 clients: pooling rejected startup `statement_timeout`. Credentials pass through child environments, never command arguments.

An exported repeatable-read snapshot pins the custom-format dump and all-table count/fingerprint checks to the same data. The temporary restore uses `pgvector/pgvector:0.8.0-pg17`; readiness and clients use TCP explicitly, avoiding the temporary bootstrap server. Shared-Prisma reads run in a read-only transaction with Node module resolution explicitly configured. The restored web server is intentionally not started: normal community resolution can upsert settings.

Successful receipt: `~/.local/share/highlander-today/recovery/7d905562/receipt.json`; archive alongside it as `production.dump`. Directory mode 700, files 600. Receipt contains checksum, source identity, verification scope, and timing; archive contains private production data. Keep it outside version control and ordinary artifact attachments. This single local backup has no established retention/off-device policy; move it only to an approved protected backup destination and recheck checksums. Rehearsal containers are removed automatically; failed-attempt diagnostics/backups remain private for operator review.

Verified 92 public tables / 3,145 rows, all row counts and order-independent row fingerprints matching; representative communities/domains, articles, reporter runs, and monitored-source Prisma reads passed. Archive 596,961 bytes. Backup 13.525 seconds; local restore 3.239 seconds; full rehearsal 41.078 seconds. This is measured rehearsal time, not an adopted recovery-time objective.

Limits: owners/grants excluded, no production cutover, no uploaded-object restore, and no provider restore execution. The separate console inspection below verifies configured recovery capability. Adopt recovery point/time objectives and exercise those separate paths before claiming complete disaster recovery. See the [hardening assessment](../reviews/2026-10-11-hardening.md).

## Verified Neon console — 2026-10-11

Access: owner signed in using the correct account in the Codex in-app browser. Existing Chrome was unavailable to this chat. Reuse the signed-in console session; SQL credentials alone do not establish console-management access. Never copy browser cookies, login tokens or database passwords into documentation.

| Item | Console evidence |
| --- | --- |
| Organization | `org-muddy-bar-41626544` |
| Project | `highlander_today` / `icy-resonance-16430431`, AWS US East 2 (Ohio), Launch plan |
| Branch | Default `production` / `br-spring-poetry-ael0aaf9`; one branch, never expires |
| Primary compute | `ep-tiny-darkness-aesq40rw`, matching the production SQL endpoint used for the logical recovery rehearsal; PostgreSQL 17, 0.25–2 CU |
| PITR history | **7 days saved** on 2026-10-11; console reports “Successfully updated history retention settings.” Previously 6 hours. Increasing retention accumulates future history; it does not recreate discarded history. Fresh Backup & Restore navigation confirms **7 day history window**. Its earliest-time control shows Oct 4, 2026 12:22 EDT; no restore has tested historical availability |
| Snapshots | **Daily at 00:00 UTC, auto-delete after 14 days**, saved successfully 2026-10-11; initial manual snapshot also created successfully at 2026-10-11 16:22:49 UTC (0.33s provider-reported capture); one snapshot visible, expires never (manual snapshots do not inherit scheduled 14-day deletion; row menu exposes only Delete snapshot). Keep this initial baseline under explicit operator retention review. Fresh page navigation verifies schedule and snapshot (41.54 MB). First scheduled execution not verified |
| Branch protection | **Protected**, verified after reload; “Unprotect this branch” appears and Delete project is disabled with protected-branch explanation. Protection covers branch archive/delete/reset and compute/project deletion |
| Networking | No IP restrictions reported; not a complete network/TLS assessment |
| Neon object storage | 0 kB; this does not establish anything about externally hosted R2 uploads |

Read-only navigation: [Backup & Restore](https://console.neon.tech/app/projects/icy-resonance-16430431/branches/br-spring-poetry-ael0aaf9/restore), [Postgres settings](https://console.neon.tech/app/projects/icy-resonance-16430431/settings/postgres), [General settings](https://console.neon.tech/app/projects/icy-resonance-16430431/settings/general). Expand the Postgres database sidebar if links are collapsed; allow the page to finish loading before using element references.

Implemented operating controls, authorized by the owner on 2026-10-11 (“implement what you believe needs to be”):

- Seven-day PITR history, saved successfully and verified by fresh navigation to Backup & Restore.
- Daily snapshots at **00:00 UTC**, retained **14 days**; weekly/monthly extensions remain off. This is 20:00 Eastern during daylight saving time and 19:00 during standard time, on the preceding local date. Schedule saved successfully and verified after fresh navigation.
- Production branch protected, verified after reload with a Protected badge, Unprotect action, and disabled project deletion. Protecting the branch also protects its compute/project against deletion and the branch against reset/archive; it does not prevent ordinary SQL writes.
- Initial manual snapshot created at **2026-10-11 16:22:49 UTC**, 41.54 MB, provider-reported capture 0.33s. Manual snapshot expires **never**, independently of the scheduled 14-day policy; keep this baseline under operator retention review. First scheduled execution is not yet verified.

Current [Neon pricing](https://neon.com/pricing), checked in the browser 2026-10-11: Launch history $0.20/GB-month based on changes in the chosen window; snapshots/scheduled backups $0.09/GB-month. These controls fit the existing Launch plan; no upgrade was performed. Actual added cost depends on retained change/snapshot volume, so rates are not a bill estimate. Recovery objectives and protected off-device backup custody still need adoption.

Operational notes: the history slider End key had no effect; Right arrows advanced discrete options to 7d. The first branch-protection success toast left stale Not protected text; reload confirmed the saved state. Increasing retention does not recreate discarded history; the displayed seven-day earliest-time control is not evidence that a restore to every past point was exercised. The web reader rejects current Neon pricing/docs responses served as Markdown; the browser rendered pricing successfully.

Screenshots are saved outside the repository under `~/.local/share/highlander-today/recovery-controls/2026-10-11/`. No credentials or private rows are included. No production SQL data, application deployment, credential, network allowlist or plan changes were made.

Provider recovery configuration implementation and fresh-page verification are complete. Provider restore execution, R2 object recovery, owner/grant recreation, off-device retention and cutover remain unverified. Recheck time-sensitive settings before a release or incident.


## Repeatable production source audit — 2026-10-11

With Node from `.nvmrc` and `psql` available, run `npm run reporter:audit-sources -- --credential-file ~/.zshrc` from the repository root, or inject `HIGHLANDER_PRODUCTION_DATABASE_URL` through the approved credential path. The runner reads the credential file as text; do not source it or print its contents. It accepts only the reviewed production pooled host and `neondb`, enforces read-only repeatable-read SQL, checks exactly one Highlander tenant, and runs the fixed SELECT inventory in `scripts/sql/audit-reporter-sources.sql`. Endpoint changes require review of the runner guard before reuse.

Evidence is saved privately under `~/.local/share/highlander-today/source-audits/YYYY-MM-DD/` (directory 700, new files 600); stdout prints a bounded receipt, not raw rows or credentials. Inventory includes source/fetch health, ingestion counts and samples, candidates, daily decisions, draft yield and article linkage. Keep raw evidence outside version control and ordinary attachments. Command verified against production on 2026-10-11 at 16:45 UTC. See the [news-source audit](../reviews/2026-10-11-news-source-audit.md) for measured findings, public feed checks and remaining uncertainty. This command does not collect sources, generate drafts or publish.


## Institutional browser source trial — 2026-10-11

County minutes and PennDOT District 9 are ACTIVE / LOCAL_BROWSER after validation and two guarded operator sample imports. See the [source trial evidence](../reviews/2026-10-11-news-source-audit.md#countypenndot-extraction-trial--authorized-2026-10-11). This lane is excluded from Vercel server-fetch scheduling; ACTIVE alone does not launch a browser.

The maintained local worker now has institution-specific adapters. From a host running the updated checkout and installed Playwright browser, supply `REPORTER_SOURCE_INGEST_TOKEN` (matching the destination application's configured ingestion token) and `REPORTER_SCHEDULER_TOKEN` through the approved secret mechanism, then run:

```sh
REPORTER_LOCAL_BASE_URL=https://highlander.today npm run reporter:worker:local-browser -- --community-slug=highlander-today --limit=2
```

This is one pass; it does not install a recurring schedule. The worker lists due sources, processes them sequentially, submits records or failure receipts, then exits. Dependable operation still needs protected machine credentials, an available host, scheduling, overlap prevention, retries/backoff and visible worker health. Do not put tokens in arguments, tracked files or logs. Production environment inventory did not list an ingest token during the Oct 11 trial; no unattended production worker/schedule is verified.

Owner authorized a separate capture-only HTTP/browser container experiment on 2026-10-13. Local Docker browser access and AWS curl access to PAcast passed; the tested Fargate configuration could not start Chromium's required sandbox. The disposable AWS task/resources were cleaned up, with independent absence checks. See the [probe runbook](reporter-collection-probe.md) for commands, receipts and the production decision gate. This does not establish recurring collection or activate PAcast. Preserve the county/PennDOT adapters' fail-closed behavior; do not revert those records to generic SERVER_FETCH (county 403; PennDOT navigation contamination).

County collection currently covers commissioners minutes for the current year; it discovers official PDF links and upload dates, preserving meetingDate separately. PDF bodies still require retrieval/review before factual drafting. PennDOT selects Cambria in title/summary rather than depending solely on incomplete county tags. Both use true dated records and bounded discovery; historical backlogs do not become fresh news on retrieval. Source-specific DOM changes should fail visibly and trigger revalidation.


## Pennsylvania/national source registry — 2026-10-11

Five owner-authorized ACTIVE/SERVER_FETCH RSS sources were added without altering existing records: Public Source and Allegheny Front (STATE), Stateline, KFF Health News and ProPublica (NATIONAL). Each has 720-minute cadence and null placeId, with relevance/reuse conditions in its notes. Shared-service initial collection stored five dated feed samples per source. The [canonical audit](../reviews/2026-10-11-news-source-audit.md#pennsylvanianational-expansion--authorized-2026-10-11) records IDs, endpoints, rights, operational limitations and release evidence. Private `expansion-*` receipts are in the existing dated source-audit directory. Reuse the read-only audit above for current health; do not confuse sample collection with deployed scheduled editorial yield.

AWS/container references checked 2026-10-13: [ECS standalone tasks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/standalone-tasks.html), [EventBridge Scheduler integration](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/tasks-scheduled-eventbridge-scheduler.html), [Playwright Docker guidance](https://playwright.dev/docs/docker) and [IP-based blocking](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-ip-rep.html). Scheduled one-pass tasks are a candidate architecture, not a deployed or source-access-tested configuration.

## Collection-method proof of concept — 2026-10-13

Owner authorized a bounded experiment before full development. The [canonical probe runbook](reporter-collection-probe.md) covers implementation, Docker/one-off AWS commands, isolation, receipts and cleanup. Local and Docker PAcast collection succeeded with curl/browser; production-header HTTP remains 403. Two RSS controls pass all methods with the experiment parser. No production settings or parser were changed; AWS results must be recorded separately.

### Patton desk source check — 2026-11-14

The documented read-only production audit at 07:59 Eastern verified the
Highlander tenant and saved a private inventory under
`~/.local/share/highlander-today/source-audits/2026-11-14/`. The November 14
desk saved a no-story decision with zero slate items or drafts ready for review.
Patton Borough News and Notices was active with no recorded fetch. Cambria
Heights School District News succeeded with zero items, and WTAJ failed.
Broader feeds returned items, and recent active candidate samples had no Patton
place. Patton is in the server lane. The local scheduler sorts by last fetch
ascending (PostgreSQL puts nulls last) and then takes up to ten due sources.
The inventory shows 12 active server sources, ten with a November 14 fetch,
and zero lifetime fetches for Patton. This is consistent with first-time
sources being starved; the deployed scheduler ordering and fresh borough
material were not independently verified in this audit.

November 15 follow-up: the same read-only audit verified ten fetches, no
lifetime Patton fetch, zero school items, a WTAJ failure, and an empty desk
slate. Release `bd03e04`, documented as deployed November 7, has the same
scheduler ordering and ten-source limit as the working tree. This explains
why Patton could be skipped on mornings when ten previously fetched sources
are due. Current deployment identity and Patton's first fetch remain unverified.

November 16–30 read-only checks around 08:00 Eastern again found empty slates
and no Patton fetch. Private daily inventories are filed by date under
`~/.local/share/highlander-today/source-audits/`.
