# Organization implementation

> **Status:** implemented and locally verified. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Authorization and boundaries

The owner authorized the organization assessment's recommendations, with standards-focused engineering and forward-looking civic/technical principles. Preserve the Next.js/TypeScript/Prisma system, tenant boundaries, human publication approval, and all pre-existing worktree changes. Reliable content precedes Facebook promotion; coverage mix and publishing cadence remain undecided. No deployment, production mutation, or blanket conformance claim is part of this work.

## Implemented organization

- Moved 53 existing canonical documents into purpose-based strategy, architecture, product, standards, operations, and history locations. Root Markdown decreased from 57 to 15: four primary entrypoints and eleven compatibility files. Original status text survives in [the historical snapshot](../history/status-through-session-219.md).
- Added a 68-document lifecycle catalog and generated [index](../README.md), explicit document statuses, portable relative links, and index/catalog checks. Preserved the reporter HTML manual under its domain with a root compatibility link. Five legacy names in the admin content-reference UI are display-only badges, not file lookups.
- Made `PROJECT-STATUS.md` a concise current priority/evidence/handoff view. Stable instructions remain in `AGENTS.md`; detailed changing knowledge belongs in canonical domain documents and dated reviews. Discoveries must be captured after every user input and investigative batch.
- Linked a community charter to existing strategic/trust/SivicOS authorities. Public usefulness, accountability, privacy, fair participation, stewardship, evidence, sustainable economics, and interoperability guide choices. The charter does not invent a party affiliation or authorize viewpoint-based moderation.
- Added engineering/documentation standards, a system map, ADR 0001, contribution/decision workflows, and database/testing/release/recovery runbooks. External references checked on this date: W3C WCAG 2.2, OWASP ASVS 5.0, and PostgreSQL dump compatibility. Accessibility/security standards are review targets, with conformance gaps explicitly visible.
- Reconciled README with Next.js 15, `sanitize-html`, Node 22.23.2, and existing migrations. Retained pre-existing reporter model-routing documentation and source edits. Production guidance now uses reviewed migration history; `db:push` is disposable-local prototyping only.

## Executable safeguards and code boundaries

- CI reads `.nvmrc`; both Docker stages use Node 22.23.2. Editor/line-ending conventions are explicit without bulk source reformatting. The default local shell resolves Node 20.19.0, so checks explicitly selected installed Node 22.23.2.
- Docker context excludes credentials, local output/dependencies, uploads, and test artifacts. The Dockerfile copies Prisma before the generating postinstall, copies the active Next configuration into runtime, installs OpenSSL before native-engine selection and in runtime, and prunes development dependencies after compilation. Migrations and browser workers remain separate operator tasks.
- `check:standards` checks catalog/index completeness, file links, compatibility targets, concise status, runtime alignment, and actual required test layers. Its first link parser could not handle parentheses in App Router paths; that parser was corrected and checks pass.
- `db:inspect` parses an explicitly selected secret source without shell execution, validates the known environment, passes credentials through child environment, and runs only a fixed identity query in a read-only transaction. Invalid-environment rejection was exercised; a valid database query through this new command has not been exercised. Earlier production access evidence remains in the database runbook. No production connection was made in this implementation slice.
- Extracted existing pure source/scope policy into `src/lib/reporter/coverage-policy.ts`, preserving the daily-coverage API and behavior. Larger UI/orchestration splits remain incremental domain work.
- Fresh migration comparison found three naming-only differences on daily coverage item constraints/indexes. Explicit Prisma `map` metadata now matches the existing committed physical names. No new migration or production write was needed; subsequent fresh-schema comparison reports no difference.
- Required empty Jest suites now fail. Integration tests have separate configuration because the unit setup substitutes a mock database URL. Integration/browser harnesses require a localhost database named exactly `highlander_today_test`, never fallback to application/production credentials.
- CI provisions PostgreSQL 16, applies migrations, compares schema, runs unit/integration/type/lint/build checks, then Chromium editorial smoke tests. Hosted execution has not been performed.

## Verification evidence

All results below are local, dated 2026-10-11, using Node 22.23.2. Database tests used disposable container `highlander-organization-tests-20261011`, localhost port 55433, separate from development port 5433.

| Check | Result and scope |
| --- | --- |
| Repository standards | Passed, 68 catalog entries, runtime and portable links |
| Prisma generation | Passed, client 5.22.0 |
| Fresh migrations | All three committed migrations applied to isolated PostgreSQL 16 |
| Fresh-schema drift | No difference after explicit physical-name mapping |
| Unit suite | 204 tests across 51 suites passed; negative-provider fixture logs are expected |
| Integration suite | Three tests passed: real ingestion dedupe/change detection, durable candidates, tenant separation, failed-fetch rollback |
| Typecheck and lint | Passed; typecheck repeated after final browser fixture changes |
| Production application build | Passed, Next.js 15.5.26, 138 static pages |
| Browser suite | Three tests passed against the built application and real isolated database |
| Whitespace check | `git diff --check` passed |
| Docker build/native-engine smoke | Passed; container started, HTTP health returned 200, Prisma connected to the isolated test database; Jest/Playwright/ts-jest/Handlebars absent from runtime |
| Dependency inventory | 45 npm advisories: 9 moderate, 35 high, 1 critical; triage pending |

Browser evidence covers anonymous/spoofed-header rejection, trusted editor preview and Escape, conversion into an unpublished article draft, duplicate-conversion protection, and cross-tenant denial. Draft content is deterministic test data; no live model-quality claim follows.

The first browser attempt failed because the fixture editor lacked a location relationship: auth refresh correctly routed to location completion. Supplying a real current-resident relationship and birth date resolved it without changing product guards. An incidental development theme endpoint 404 remains a separate production-UI cleanup observation.

The first container attempt exposed missing OpenSSL and incompatible Prisma native-engine loading; it was canceled and corrected. `/api/health` checks process liveness only, so native Prisma connectivity needs a separate smoke query.

`npm explain handlebars` identifies the critical advisory as development tooling: `ts-jest` → `handlebars@4.7.9`. npm reports a fix available. This inventory does not establish application exploitability; assess production reachability and test updates separately, without a blind lockfile upgrade.

## Remaining work and limitations

- Triage dependencies before the next release; do not infer a clean security posture from functional checks.
- Production source-health, migration drift, backups/restore, hosted CI, deployed behavior, complete WCAG/ASVS assessment, and model quality remain unverified here.
- A pre-existing conversion concern remains: the route picks the newest draft without filtering `ARTICLE_DRAFT`; the smoke fixture contains an article draft only. Mixed analysis/article conversion needs a dedicated regression/fix slice.
- Next product work is a tenant-scoped read-only audit of real sources, candidates, daily decisions, and usable drafts, then an evidence-based editorial pilot before advertising.

Release guidance explicitly requires dependency-advisory review. No application source imports Playwright/ts-node/Prisma CLI, and their omission from the web runtime was verified.

Dependency triage also identifies direct dependency findings for `next` (moderate) and `sharp` (high), among other build/test/style packages. Excluding development dependencies does not resolve the full advisory backlog. Several automatic fix suggestions entail major changes or older versions, reinforcing the need for reviewed compatibility work. The corrected Docker application compilation/type/static-page phase completed successfully without the former OpenSSL initialization error.

README self-review found remaining wording that treated feature presence as live verification and a quick-start sequence that deferred `.env` creation until after migration commands. Clarify implementation versus deployment evidence and require local environment setup before migrations. The intermediate OpenSSL-corrected image build completed; final image verification includes the subsequent development-dependency pruning change.

The final Docker build intentionally excludes `.env` and has no live database credentials. Compilation/types and all 138 static pages completed, but existing optional build-time category lookups logged missing `DATABASE_URL` and used their fallback. Native OpenSSL errors are gone. Record this distinction: credential-free image compilation is not evidence of database-backed content rendering; the isolated runtime Prisma smoke check must supply the test database explicitly.

Final Docker image build passed, including development-dependency pruning (`highlander-organization-check:20261011`, image SHA `528865fa400c9b4034b2131a839d10ce74dc57d64ea8f6c4fdc5497fd9f5d51b`). The container started in 988 ms and health returned HTTP 200. A separate Prisma query confirmed `highlander_today_test` connectivity; Jest, Playwright, ts-jest, and Handlebars were absent. Both owned test containers and the temporary image were removed successfully. Existing development databases were preserved.
