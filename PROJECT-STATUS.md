# Highlander Today — Current Status

> **Updated:** 2026-12-05. **Owner:** project maintainer. **Scope:** handoff; historical evidence is not certification.

## Purpose and current priority

Highlander Today is community infrastructure for Cambria Heights / Cambria County and the flagship SivicOS implementation. Follow the [community charter](docs/strategy/community-charter.md), [strategic decisions](docs/strategy/STRATEGIC-DECISIONS.md), and [trust principles](docs/strategy/TRUST-PRINCIPLES.md).

Priority: dependable content before advertising; quotas unadopted. [General-assignment/beat direction](docs/product/reporter/REPORTER-AUTONOMOUS-EDITORIAL-ROADMAP.md#owner-reporter-framing--2026-10-15) (2026-10-15).

Revenue (2026-10-19): owner is considering ads. [Proposed sponsorship pilot/evidence](docs/strategy/MONETIZATION-PLAN.md#advertising-discussion--2026-10-19); audience/demand unverified, implementation unapproved.

[Platform vision review](docs/architecture/system-map.md#platform-vision-comparison--2026-11-21) (2026-11-21). [Participation discussion](docs/strategy/COMMUNITY-ANCHORING-LAUNCH-STRATEGY.md#community-participation-discussion--2026-11-28) (Nov 28).

## Working system

- Next.js 15, TypeScript, React, PostgreSQL/Prisma, NextAuth JWT sessions, shared tenant-aware services, semantic design classes, and tenant themes.
- Articles, events, organizations/directory, recipes, community memory, marketplace, messaging, trust/moderation, and homepage curation have implementation foundations. Feature presence is not quality evidence.
- Reporter code includes registered sources, server/browser collection lanes, durable candidates, source packets, interview workflows, traced/validated drafts, and a scheduled morning desk. Coverage scopes include local/county/state/national; daily draft target defaults to three. Publication remains human-only.
- Owner policy (2026-10-12): every OpenAI Reporter task/retry uses GPT-6 Luna (`gpt-6-luna`) / `medium`. Local routing checks pass; all three Vercel targets have aligned settings. Release `cbfd926` deployed READY; live health/access checks pass. [Migration evidence](docs/reviews/2026-10-11-news-source-audit.md#luna-migration-request--2026-10-12).

## Evidence and environment distinctions

| Evidence | Date | Scope and limitation |
| --- | --- | --- |
| Reporter workflow | 2026-10-12 | Simplification `7597aa0` deployed READY; CI/live health/access checks passed. Exact release: 209 unit tests, five workflow browser cases and build passed. Four main tabs, sidebar submenu and Assigned Stories retained. Explicit assignment; default reporter unresolved. [Manual](docs/product/reporter/REPORTER-USER-MANUAL.md), [release evidence](docs/operations/VERCEL.md#reporter-simplified-publishing-release--2026-10-12). |
| Shared admin header | 2026-10-12 | Header `0c8f44e` and CI fix `c68f621` deployed; clean build/unit/browser checks passed. [Release evidence and dependency findings](docs/operations/VERCEL.md#shared-admin-header-release--2026-10-12). |
| Neon connection and Highlander community verified | 2026-10-11 | Read-only identity query; not a source-health, schema-drift, backup, or production-behavior audit |
| Repository organization assessment | 2026-10-11 | Static/configuration/sample-code review; [findings and repair order](docs/reviews/2026-10-11-project-organization.md) |
| Organization implementation | 2026-10-11, complete locally | [Implementation/evidence](docs/reviews/2026-10-11-organization-implementation.md): 72-document catalog, standards/runbooks, runtime alignment, enforced CI layers; Docker build/start/Prisma smoke passed |
| Local application verification | 2026-10-11 | Lint/typecheck/build, 238 unit tests (latest source/DNS checks), 3 real database integration tests, 12 browser cases passed; expanded scans cover 15 public routes plus editorial/dialog/workspace at two widths. Final parent-aware category regression passes in the unit suite; it follows the browser/container builds. Hosted CI and production behavior not verified |
| Dependency inventory | 2026-10-11 | Runtime audit now zero; 39 developer-tool findings remain through unpatched braces/sprintf-js; Next/Sharp and compatible transitive patches applied. See hardening review |
| Reporter model migration | 2026-10-12 | Luna/medium settings saved for production, preview and development; local 259 unit tests passed. Exact release: 219 unit tests/build passed; production READY and CI passed. No paid inference test. |

Local `.env` points to `127.0.0.1:5433/highlander_today`. Production is Neon `neondb`; the verified access path and operator credential locations are in [database operations](docs/operations/database.md). Integration/browser tests must use a distinct localhost `highlander_today_test` database. Never infer environment from a convenient shell alias.

## Active work and next actions

[Tenant isolation and scale](docs/decisions/0004-tenant-isolation-and-scale.md) (2026-11-30), `a7ec178` live; [production migration pending](docs/operations/VERCEL.md#tenant-isolation-security-patches-and-reporter-pause-release--2026-11-30): row-level security on 34 tenant tables, Reporter automation off (`REPORTER_AUTOMATION_ENABLED`). Django/Angular unadopted; throttling/scaling deferred.

[Leadership standup](docs/operations/leadership-standup.md): Daily 8:00 a.m. Eastern. Nov 30 audit confirmed another empty slate. Patton still has no recorded fetch. Verified the last documented release sorts never-fetched sources after previously fetched ones before applying its ten-source limit. [Audit evidence](docs/operations/database.md#patton-desk-source-check--2026-11-14). No confirmed standup commitments.

[Story navigation](docs/operations/VERCEL.md#assigned-story-navigation-release--2026-11-07) (2026-11-07): `bd03e04` live; CI/navigation verified.

[Borough sources](docs/reviews/2026-10-11-news-source-audit.md#borough-source-discovery--2026-10-17) (2026-10-17): registered Patton ACTIVE; Hastings/Carrolltown PAUSED for collection failures.

Homepage curation (2026-10-16): Remove fix `5b919e4` live; [CI/checks passed](docs/operations/VERCEL.md#homepage-hero-remove-correction--2026-10-16).

News sections (2026-10-16): `2427ad3` live; [CI, 400 units/build, live desktop/mobile/accessibility checks pass](docs/operations/VERCEL.md#news-section-release--2026-10-16). National uses ARTICLE and an automatic latest-story hero, no curation.

[Source Monitor archive](docs/operations/testing.md#source-monitor-story-archive--2026-10-16) (2026-10-16): local archive preserves records; build/browser/unit checks pass. Undeployed.

[Candidate autosave](docs/operations/VERCEL.md#candidate-assignment-autosave-release--2026-10-15): `a184bc3` live (Oct15); CI/local/live checks pass.

[Candidate dismissal](docs/operations/VERCEL.md#candidate-dismissal-release--2026-10-15) (2026-10-15): `7a75fb4` live; migration,CI/live checks pass; unrelated edits preserved.

[Admin sidebar filter](docs/operations/testing.md#admin-sidebar-filter--2026-12-05) (2026-12-05): local build and desktop/mobile Chromium checks passed. Earlier admin interface `7916340` has [release evidence](docs/operations/VERCEL.md#admin-interface-release--2026-10-14) and [local checks](docs/operations/testing.md#admin-design-refinement--2026-10-14).

[Analytics expansion](docs/product/community/CONTENT-ANALYTICS-PLAN.md#meadow-platform-comparison--2026-12-05) (2026-12-05): adds saved-record totals, daily traffic coverage, and expanded campaign reporting. [October release evidence](docs/product/community/CONTENT-ANALYTICS-PLAN.md#commercial-analytics-expansion-review--2026-10-13).

School-source audit (2026-10-13): [24 candidates](docs/reviews/2026-10-11-news-source-audit.md#cambria-school-source-discovery--2026-10-13); four feeds pass, eight fail CDATA parsing (including Cambria Heights). No registrations changed.

Collection probe (2026-10-13): [evidence](docs/operations/reporter-collection-probe.md). AWS curl passes; Fargate sandbox fails; trial cleaned up. PAcast HTTP fix `de677df` live; ACTIVE with ten records deduplicated. Next scheduled run unverified.

Reporter photorealistic heroes: `f60522f` live Oct16; [CI/checks/evidence](docs/operations/VERCEL.md#photorealistic-reporter-hero-image-release--2026-10-16) pass.

Owner adopted [story dates and locations](docs/decisions/0003-story-dates-and-locations.md) on 2026-10-13: verified origin, separate jurisdiction/affected geography, no automatic capital datelines, and distinct publication/event/source dates. Location implementation remains pending.

[Reporter recovery](docs/reviews/2026-10-11-news-source-audit.md#rollins-grazing-story-passage-check-investigation--2026-10-12) `71227de` live; Rollins Editor Ready/unpublished (Oct12).


1. **Dependable news sources before advertising (Reporter automation paused 2026-11-30).** [Source audit](docs/reviews/2026-10-11-news-source-audit.md): 18 sources, 14 ACTIVE (12 server, 2 browser), three PAUSED, one ARCHIVED. DNS fix is live. Scheduled feeds remain unverified. WTAJ still fails. County/PennDOT browser credentials and scheduling remain unconfigured.
2. Finish geography and desk selection. Baseline: 16 no-story decisions, zero drafts, and candidates missing the required Patton place. Broader sources retain null placeId. Repeat `npm run reporter:audit-sources` and follow the database runbook for browser-worker requirements.
3. Proposed 7–14 day pilot: measure freshness, draft yield, editing effort, and failures. Owner requires strong farm, ranch, and agricultural economics coverage. Categories, quotas, and source mix remain unadopted. Verify deployed scheduling separately.

4. Finish standards assurance gaps tracked in the [security/accessibility assessment](docs/reviews/2026-10-11-security-accessibility.md): shared throttling, password/session workflows, full script CSP, manual UI/individual ASVS evidence and deployed checks. Runtime dependency patches are verified; 39 developer-tool findings remain. Preserve reporter model-routing work and complete deployment evidence separately.
5. Improve mixed-responsibility reporter modules incrementally as their workflows change. Broader infrastructure requires evidence and a decision record.

## Known gaps and constraints

Owner authorized hardening on 2026-10-11. Local fixes, isolated backup restoration and Neon recovery controls tested; standards closure/provider restore incomplete. [Evidence](docs/reviews/2026-10-11-hardening.md). Preserve worktree. Broader hardening undeployed; model-settings redeploy verified above.

- Backup/isolated restore passed: 92 tables/3,145 rows plus Prisma reads. Neon verified 2026-10-11: 7-day PITR, daily 00:00 UTC snapshots/14-day retention, protected production branch, initial nonexpiring manual snapshot. Scheduled execution, provider restore, uploaded objects, production migration/drift and cutover unverified. Shared/deployed databases require committed migrations; `db:push` only for disposable-local prototyping.
- Shared rate limiting, password-change/recovery/session invalidation, nonce script CSP, recovery objectives/off-device/object backup, manual WCAG coverage, and individual ASVS controls still need implementation/verification. The [assessment](docs/reviews/2026-10-11-security-accessibility.md) records scope and gaps; it does not claim certification.
- Neon console, production endpoint and recovery configuration verified 2026-10-11; [access/settings/recommendations](docs/operations/database.md#verified-neon-console--2026-10-11). Existing Chrome unavailable here.
- Reporter conversion filters ARTICLE_DRAFT and claims conversion atomically; unit regression and real concurrent browser/API tests pass, producing one unpublished article.
- Production PostgreSQL 17.11 and vector 0.8.0 verified read-only today. No embeddings workflow is certified here.
- Browser collection remains a separate lane with source-specific operational requirements. Restricted/authenticated collection is not implicitly authorized by ordinary source configuration.
- Preserve roles, tenancy, provenance and human publication review. Recovery/source changes and model redeploy were authorized; broader local changes remain undeployed.

## Start points

- [Documentation index and lifecycle catalog](docs/README.md)
- [Engineering standard](docs/standards/engineering.md) and [knowledge/documentation standard](docs/standards/documentation.md)
- [System architecture map](docs/architecture/system-map.md)
- [Database](docs/operations/database.md), [release/recovery](docs/operations/release-and-recovery.md), [testing](docs/operations/testing.md), and [Vercel](docs/operations/VERCEL.md) runbooks
- [Historical reference](docs/history/PROJECT-STATUS-REFERENCE.md) and [complete prior status snapshot](docs/history/status-through-session-219.md)
