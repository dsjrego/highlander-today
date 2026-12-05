# Highlander Today Content Analytics & Reaction Intelligence Plan

> **Catalog status:** reference. **Role:** domain-plan. **Organization review:** 2026-10-11.
> Original implementation/date statements below are retained source history; current deployment and verification evidence lives in [PROJECT-STATUS.md](../../../PROJECT-STATUS.md).

## Purpose

### Meadow Platform comparison — 2026-12-05

Release scope on Dec 5: owner authorized shipping the analytics changes through `main`, based on `cf65531`.

Reviewed Meadow Platform's local analytics documentation, dashboard, and `backend/core/services/platform_analytics.py` at `b3f45a0f`. The service applies authoritative daily business metrics to both comparison periods and counts campaign page views when any supported tag is present. Highlander already has first-party audience, acquisition, content, event-based outcomes, and report exports. Meadow's transferable distinction is reporting outcomes directly from authoritative tenant records and exposing traffic coverage separately, so a collection outage or browser opt-out cannot suppress operational totals. This comparison uses source and documentation only.

The Highlander adaptation reports tenant memberships by join date, currently published articles by publication date, calendar and marketplace records by creation date, and organization form submissions by submission date. Calendar series contribute one record per saved occurrence. The report uses the selected time zone and an immediately preceding comparison of equal calendar length. Device, channel, content type, and staff filters apply to tracked activity. Conversations lack an authoritative tenant key, so analytics uses the existing content-attributed conversation events.

Measurement Health shows dates with recorded page views for the selected traffic segment and the aligned prior period. A day without views may reflect quiet traffic, a filter, or a collection gap. Acquisition reports the top 30 observed combinations of source, medium, campaign, content tag, and campaign ID by page views, using the existing first-party session-entry attribution. Content and ID tags become available as new events arrive. The authenticated CSV includes community activity, the campaign breakdown, and paired coverage counts.

Local verification on Dec 5: production build, 448 unit tests, typecheck, scoped ESLint, repository standards, nine analytics integration cases, and all seven analytics Chromium cases passed. Coverage includes tenant isolation, saved-record totals with no matching traffic, New York midnight and fall-back boundaries, safe campaign tags, authenticated CSV exports, and the analytics Axe scan. Desktop and mobile screenshots were reviewed. The mobile viewport assertion and final screenshot confirm both community activity comparison columns fit at 390 px without horizontal scrolling. All six existing migrations applied to a fresh loopback-only PostgreSQL 16 `highlander_today_test` container. The implementation introduces no schema change.

### Commercial analytics expansion review — 2026-10-13

**Status:** core suite committed, pushed and deployed to production; live verification passed. **Updated:** 2026-10-13. **Owner:** project maintainer. The owner authorized implementation after reviewing the package and interface concept. Preserve the first-party/privacy/usefulness principles below.

#### Implementation coverage

- Eight reporting areas: overview, acquisition, audience, content, community impact, explorer, measurement health and reports. Responsive charts, prior-period comparison, date/timezone/device/channel/type/staff filters, content expansion, pagination, accessible daily tables, observed-browser retention and an ordered discovery funnel.
- Explicit platform-only community comparison; tenant/user-private saved views preserving timezone/staff filters; authenticated formula-safe CSV; current-view browser print/PDF; report links that require the recipient's own access. No individual visitor identifiers are returned or exported.
- Server-resolved tenant context and fresh trust/membership authorization. Public-content ownership checks cover ingestion and reactions; all query/label/reference reads are tenant-qualified. New browser events cannot assert server-confirmed actions. New marketplace/help-wanted conversations validate the recipient's ownership and are measured once; reaction retries do not inflate action counts.
- Site-wide public route collection, typed content events, foreground/active heartbeats, scroll milestones, one-second/50%-visible homepage impressions, session-entry campaign attribution, and Core Web Vitals via pinned `web-vitals` 6.2.3. Private/management paths and query strings are excluded, including encoded private-path variants. New analytics rows do not store user IDs, raw IPs, form/message bodies or replay.
- Tenant-namespaced browser IDs, 30-minute idle sessions, roughly 90-day browser-ID rotation, bounded count/byte batching and retry deduplication. Honors tenant `analytics_enabled`, DNT/GPC and the public footer's browser opt-out. Browser delivery remains best effort; process-local throttling is not distributed protection.
- PostgreSQL aggregation preserves exact range browser counts and tenant-qualified daily history. Guarded daily maintenance archives before deleting raw data, catches up at most seven expired days per run, retains raw events about 90 days and daily aggregates 25 months, records tenant health and prevents overlapping cron runs with an advisory lock.
- Analytics mobile navigation uses a native disclosure; other admin routes retain their shell. Shared tenant branding and existing admin semantics/tokens are preserved. Reports use actual data and useful empty states, never sample figures.

#### Verification and performance evidence

Final verification passes under Node 22.23.2: production build, lint, typecheck, repository standards/whitespace, 393 units and nine real PostgreSQL cases. The full 31-case Chromium suite passes; an additional platform comparison/shared-link regression also passes (32 distinct browser cases total, including six analytics cases). Coverage includes route/opt-out deduplication, saved views and timezone/staff deep links, tenant-safe exports/reactions/conversation attribution, mobile navigation, accessibility, session boundary ties, cohort eligibility and archive-before-delete. Final desktop/mobile screenshots were visually inspected: compact mobile navigation, readable charts/tables and tenant branding are present. SHA-256 receipts confirm the isolated build and working tree match across 598 source/schema/config/test files.

Migration SQL was rehearsed on guarded localhost `highlander_today_test`, then the reviewed analytics migration alone was applied and registered on localhost:5433 `highlander_today`. The pre-existing pending Reporter migration was preserved. At completion of local verification, production database, hosted cron and application deployment remained untouched; subsequent release evidence is recorded below. No listener was running on port 3000; a fresh Node 22 development preview was started. Local health returns 200; unauthenticated analytics correctly redirects to login. Build/browser checks used an external disposable checkout and did not build over the primary `.next`. New collection/saved-view writes share streamed byte bounds, shared private-path rules include encoded variants, and old client events retain legacy-version labeling.

A 20,000-event fixture with 1,000 browsers and 2,000 sessions initially exceeded the eight-second statement deadline. EXPLAIN ANALYZE measured 18.14s and 886,426 temporary-block reads; timestamp landing/exit joins and a planner-selected cohort nested loop were responsible. Compact daily aggregates, deterministic per-session window ranks and bounded per-browser date arrays removed those scans. Default-JIT report samples complete in 1.08–1.25s with exact expected results: 13,333 page views, 2,000 sessions, 1,000 browsers and 100,005 active seconds. JIT-off experiments did not improve the query, so application/database JIT settings are unchanged. This is a controlled local benchmark, not a production throughput/latency guarantee. All benchmark fixtures are removed after use.

#### Release and operations

Next-step review (2026-10-14, 19:10 UTC): read-only production inspection confirms successful maintenance receipt at 11:35:16 UTC (07:35 EDT), two history days through Oct 13, 59 schema-v2 events in the preceding 24 hours and latest receipt at 12:09:29 UTC. This closes the first-archive uncertainty; a database receipt establishes application maintenance success, not independently attributed provider invocation logs. Collection remains enabled (no disabling setting). Recommended next slice, not owner-approved implementation: establish a 7–14-day measurement baseline and build tenant-scoped weekly email digests, then minimum-volume-aware alerts for traffic changes and collection failures. Existing email delivery should be inspected before implementation; reuse saved-report scopes and privacy/access boundaries. Later admin releases remain separate.

**Completed release (Oct 13 local / Oct 14 UTC):** commit `5cd43089f85c33549425cf6206701f1a04507d78` pushed to main; [CI 38487947256](https://github.com/dsjrego/highlander-today/actions/runs/38487947256) passed. Vercel `4bEp9FVPhymApEQPBXBZywduyyN9` READY on highlander.today, exact source/domain correspondence independently verified, 2m05s provider build. Production migration and schema readback passed before application push. Live authenticated dashboard, CSV export (58 rows, no UUID identities), fresh schema-v2 collection and unauthorized/forged-origin denial passed. Both cron schedules are enabled; first maintenance execution is not yet observed. Production staff filtering independently verified: including staff exposes the new public navigation (seven sessions/five browsers/ten views), fresh receipt time and CLS/LCP samples; excluded-staff slice retains its prior figures. Final standards/whitespace pass. The previous application remains compatible with the additive migration. Primary main matches origin/main and all 786 working files/deletions were preserved. Clean release checks: npm ci, lint/typecheck, 363 units, six PostgreSQL cases, nine Chromium cases and build; broader local-tree counts above are separate evidence. Existing dependency audit findings remain separate pre-existing work.

Managed release checkout created at `analytics-release/highlander-today` from main `de677df`; no pre-existing attachments were available. Scope review: middleware now refreshes database authority and uses Node runtime; the identity helper and origin utilities are required release prerequisites. Isolate these changes with regression tests. Origin/main fetch confirms `de677df`; scoped preparation includes its original dependency baseline plus pinned Web Vitals and browser accessibility tooling. An initial patch-selection script rejected a malformed hunk before changing shared files; corrected the parser. Exclude unrelated dependency upgrades, footer styling, article sanitization, Reporter schema physical-name corrections and documentation relocation from the analytics commit.

Release authorization (2026-10-13): owner explicitly requested commit, push and deployment. Current main is `de677df`; preserve unrelated worktree changes. Scope the release in an isolated checkout, include required trusted identity prerequisites, verify its exact artifact and inspect production migration history before applying the additive analytics migration. Production read-only inspection confirms `neondb`, Highlander tenant, 2,283 existing events, all three prior migrations applied (one historical rolled-back attempt), and analytics enum/index/history table genuinely pending. Scoped npm ci passed; release lint/type/unit/database/build/browser checks are running. Existing Vercel CLI credential file is present but API read returned 403; the signed-in in-app Vercel dashboard works. Reuse that provider UI for deployment/environment verification; values remain hidden. Provider UI independently confirms current READY `de677df` deployment on highlander.today and main auto-deployment. Exact release lint/typecheck and 363 units pass. Runtime audit remains the deployed baseline of 11 findings (7 high/4 moderate), no new affected package from this change. Full inventory is unchanged at 45 findings (9 moderate/35 high/1 developer critical); remediation remains separate pre-existing work. Release screenshots copied outside the managed checkout for retention; managed release checkout archived successfully, recoverable attachment confirmed. Final handoff briefly exceeded the 1,200-word status cap by five words; condensed its analytics entry and kept details here. Production drift contains only the expected analytics additions plus pre-existing Reporter constraint/index physical-name differences; no unrelated renames will be applied. The six PostgreSQL analytics integration cases pass in the scoped release. Vercel UI confirms `CRON_SECRET` exists for Production and Preview (value hidden); no environment change needed. Fresh isolated PostgreSQL 17 migration-chain rehearsal passed all four migrations, confirming analytics history table, tenant/event/time index and web_vital enum. Release production build compiled and generated 140 pages; build completed successfully on the deployed Next 15.5.26 dependency baseline; nine browser cases pass, including all six analytics cases plus stale authority/origin/deleted-account checks. Primary repository standards and whitespace checks pass. Scoped 65-file analytics release committed as `5cd43089f85c33549425cf6206701f1a04507d78` on `codex/analytics-release`; only pinned Web Vitals and Axe test tooling change dependencies. Final 390px release screenshot visually confirms compact navigation and readable reports without overflow. The production migration guard rejected an initial attempt because browser artifacts were untracked; no database change occurred. Release ignore rules now exclude generated browser artifacts. Production migration applied through Prisma migrate deploy and independently read back at 2026-10-14 00:03:17 UTC (Oct 13 local): all four migrations applied, web_vital enum, history table and tenant/event/time index present. SQL checksum `8b0dc9af791c9d796a4e05d3dd1d904f4a4d58b8c1681d4878646ea0db0743a9`; private receipt `~/.local/share/highlander-today/analytics-release/2026-10-13/migration.json`. Commit pushed successfully to origin/main. Hosted CI `38487947256` and Vercel `4bEp9FVPhymApEQPBXBZywduyyN9` are in progress for exact `5cd4308`. Primary main/index advanced to `5cd4308` with all 786 working files/deletions preserved byte-for-byte; receipt `/tmp/highlander-analytics-primary-preservation.json`. Post-migration drift now shows only the three pre-existing Reporter physical-name differences; analytics schema matches. Standards and whitespace pass. Provider deployment detail confirms exact `5cd4308`, Production environment and build in progress; artifact URL `highlander-today-r3qrpijgs-dsjrego-9197s-projects.vercel.app`. Vercel `4bEp9FVPhymApEQPBXBZywduyyN9` is READY and promoted to highlander.today, exact `5cd4308` source independently confirmed; 2m05s build, displayed completion Oct 13 2026 20:05:46 EDT. The existing signed-in production browser session can open the dashboard shell with Highlander tenant and eight reports; authenticated measured data loaded successfully (six sessions/four browsers/nine views in the displayed staff-excluded 30-day slice). Live smoke passed at 2026-10-14 00:06:28 UTC: public/auth/health200, credentials+Google present, anonymous analytics307 to login, protected report/views/network/maintenance401, forged headers401 and cross-origin collection403. Private smoke receipt is in the analytics release directory. Authenticated CSV download succeeded; measurement health correctly reports legacy data and first maintenance not yet run. No saved-report configuration or content writes were made in production. Read-only database inspection confirms five new schema-v2 events after public navigation; collection is working. Hosted CI 38487947256 passed. Vercel cron UI initially showed cached pre-release state. A full reload independently confirms enabled analytics maintenance at 10:40 UTC and unchanged Reporter at 10:15 UTC. Hobby displays a one-hour scheduling window. First actual maintenance run remains unverified; do not confuse registration with execution. Clean scoped dependency installation and a fresh read-only production backup/isolated restore rehearsal are running. Artifact inventory is empty; origin is the existing GitHub repository on main. Current deployed release reference is `de677df` (PAcast collector), superseding the earlier hero-image baseline.

1. Preserve the extensive pre-existing worktree changes and prepare a scoped release. Analytics relies on the working tree's fresh identity helper (`src/lib/request-identity.ts`) and trusted-header stripping/forwarding (`src/middleware.ts`, `src/lib/request-security.ts`); these include earlier hardening work and must be present and reverified in the actual release checkout. Do not transplant the analytics endpoints onto older middleware that retains caller-supplied identity headers. Review and commit `prisma/migrations/20261013180000_analytics_vitals/migration.sql` with the application change. It adds the `web_vital` enum value, a tenant/event/time index and `analytics_traffic_daily`. Follow database/release runbooks; do not use `db push` on shared databases. Rehearsal used the existing isolated test schema, not a fresh certification of the entire historical migration chain.
2. Apply the reviewed migration before serving the new collector, regenerate Prisma Client, then deploy the application. Fresh production recovery rehearsal succeeded at 2026-10-13 23:57 UTC: 92 tables/3,785 rows matched snapshot fingerprints, application reads passed; backup 1,551,126 bytes, restore 4.221s, full rehearsal 44.205s. Private receipt/archive: `~/.local/share/highlander-today/recovery/9ee8eeea/`; no production restore performed. A missing enum value can reject a batch containing Web Vitals; the new history table is required by maintenance.
3. Configure the existing protected `CRON_SECRET` through the secret mechanism. `vercel.json` adds daily 10:40 UTC `/api/admin/analytics/maintenance`; preserve the Reporter cron. Missing secret returns 503; invalid bearer returns 401. Production deployment and cron registration are now verified; the first actual scheduled maintenance execution remains pending.
4. Verify the tenant dashboard, anonymous collection, staff exclusion, exports, opt-out, database indexes and first maintenance success after release. The maintenance health entry is stored as tenant site setting `analytics_maintenance`. `analytics_enabled=false` disables collection for that tenant. Recheck traffic, costs and query plans before expanding volume or retention.
5. Raw exploration supports recent ranges up to 90 days. Historical daily browser counts are non-additive; retained daily history is not exposed as an invented whole-range unique audience. Categories/authors describe the top 100 returned content records. Legacy events retain older measurement/provenance gaps; field metrics describe document navigations and available browser samples.

Advanced roadmap items remain separate releases: email digests/notification delivery, user-configurable anomaly rules and arbitrary funnel builders, collaborative annotations, owned-organization workspace reports, authorized search/geographic integrations, source/publish-age analysis, natural-language answers and controlled experiments. There are no placeholder controls claiming these capabilities. The included threshold notices identify changes to inspect and do not claim statistical significance or causality.

Technical references checked 2026-10-13: [Web Vitals library](https://github.com/GoogleChrome/web-vitals), [Web Vitals](https://web.dev/articles/vitals), [Beacon lifecycle delivery](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon), and [PostgreSQL JIT decisions](https://www.postgresql.org/docs/current/jit-decision.html). No new analytics service/provider was provisioned.

Pre-implementation foundations (static review): `src/lib/analytics/client.ts`, `types.ts`, `server.ts`, `rollups.ts`, `src/app/api/analytics/events/route.ts`, `src/components/analytics/`, `src/app/admin/analytics/page.tsx`, the Prisma analytics/reaction/daily models, and `scripts/aggregate-analytics.ts`. Existing event-route unit coverage tests normalization and malformed payloads; it does not establish end-to-end measurement correctness.

Initial static findings (before this implementation; implementation coverage above supersedes these gap statements):

- Admin community resolution can produce an empty query filter when unresolved. Tenant access must fail closed, with separately authorized platform aggregation.
- Content accumulator keys omit community ID; descriptor lookups use content IDs without tenant validation. Event ingestion must verify content ownership, and rollups must include tenant in every grouping/key.
- The browser session ID lasts for the tab session without inactivity expiration; durable visitor storage is not tenant-namespaced. Storage failure, identifier lifecycle, privacy controls and session definitions need explicit handling.
- Client batches are cleared before delivery confirmation, lack event IDs/deduplication, and may exceed the server's 50-event batch limit. Delivery must remain bounded and observable without slowing the public site.
- Metadata is unconstrained, paths include query strings, and ingestion accepts client timestamps. Define allowlisted payloads, safe path templates, timestamp bounds, received time and exclusion rules.
- Content/category summaries sum unique counts across items/days. Distinct visitors for a requested range cannot be obtained by summing daily uniques; define accurate or explicitly approximate range cardinality.
- `homepage_slot_clicked` currently increments content shares. Homepage impressions fire on render rather than demonstrated viewport visibility. Correct metric semantics and attribution before presenting CTR/share metrics.
- The admin report is fixed to 30 days and five content types. Engaged ping counts do not constitute engaged seconds, and current content rollups do not constitute a site-wide pageview total.
- Daily recomputation scans events into application memory. Scheduling, retention, production coverage, traffic volume, operational cost and deployed correctness remain unverified.

Additional static evidence: `vercel.json` schedules Reporter only; no analytics cron is declared there. A rollup npm command exists, but external/production scheduling has not been checked. Tracking call sites exist for homepage, articles, events, marketplace, help wanted and comments; event-name availability is not proof of complete instrumentation across all routes. Prisma raw events/reactions permit nullable tenants; daily rollups require a tenant. The middleware supplies tenant context and must remain the trusted request boundary. Existing dependencies include D3, so no new chart library is necessary merely to prototype charts.

Proposed product package:

1. **Overview/live pulse:** measured visits, estimated unique browsers, engaged sessions, useful actions, trends, prior-period/year comparisons, top movers, freshness and collection coverage. Near-real-time window initially targets 30–60-second updates; distinguish provisional data from finalized rollups.
2. **Acquisition:** landing/exit pages, channel/referrer classification, device/browser, normalized UTM campaigns, first-touch and session-touch attribution, conversion by source. Direct/unknown remain visible. Search keywords/impressions require a separate authorized data integration and cannot be inferred from ordinary visits.
3. **Audience/retention:** new/returning browsers, engagement frequency, cohort retention and aggregate navigation paths. No fingerprinting or cross-tenant identity graph; distinguish browser estimates from people. Coarse geography only with adequate coverage/accuracy labels and small-group suppression; audience geography remains separate from content geography.
4. **Content/editorial:** all platform content types, category/author/source comparisons, active reading seconds, scroll milestones/read-completion approximation, publish-age curves, homepage viewable-impression/CTR placement analysis and related-content journeys. Compare like-age content; avoid rewarding sensationalism or presenting arbitrary usefulness scores as fact.
5. **Community outcomes:** server-confirmed registrations, submissions, messaging starts, event actions, directory/business contacts and other implemented core loops. Distinguish CTA intent from successful completion and real-world outcomes. Organization/member reports are scoped to owned resources and aggregate data.
6. **Explorer:** composable segments, ordered funnels with explicit windows/denominators, retention cohorts, date comparisons, saved views, annotations and accessible drill-down charts/tables. Bounded query dimensions, pagination, caching and query deadlines prevent expensive exploration from harming the public application.
7. **Reports/intelligence:** branded CSV/PDF exports with metric definitions and measurement caveats; scoped saved reports; opt-in scheduled digests/alerts as a future product capability. Baseline/volume-aware anomaly detection with minimum sample sizes, cooldowns and false-positive controls. Optional natural-language questions use authorized aggregate query tools and link every answer to underlying reports; no unrestricted model SQL or causal claims from correlations.
8. **Measurement health:** event-volume/freshness, rejection/deduplication/drop indicators, coverage by route, bot/staff/test exclusions, client-versus-server discrepancies, rollup lag/retry status, retention/deletion jobs and schema/metric version visibility.

Tenant/access design: server-resolved tenant on every event, ingestion/ownership validation, tenant-qualified indexes/grouping/cache keys/saved views/exports/jobs, existing authorization plus tenant membership/resource ownership, deny-by-default unresolved context. Separate tenant administrator, editorial and owned-organization views from an explicitly authorized platform view. Platform comparisons use aggregate measures with controlled access and comparable denominators; never silently combine tenant audiences. Apply per-tenant ingestion/query budgets so one tenant cannot monopolize capacity. Cover leakage through filters, exports, caches and scheduled delivery with adversarial tests.

Recommended implementation stays in the Next.js/TypeScript/Prisma application initially: versioned first-party events → validated bounded ingestion → retained raw events → incremental tenant-scoped sessions/hourly/daily aggregates → one metrics/query service → dashboard/exports. Server-confirmed conversions should use an atomic transaction/outbox where needed. Separate operational request/error telemetry from product events; reconcile their coverage without summing both as traffic. Define UTC event timestamps, tenant reporting time zones/DST, inactivity expiry (proposed 30 minutes), engagement visibility/activity rules, late arrivals, retry/deduplication, deletion and accurate range-distinct semantics before building reports. Browser delivery remains best effort, and dashboards must disclose blocking/consent gaps. Partitioning/SQL aggregation is a likely next optimization; a separate analytics store/worker needs measured event volume, query latency, retention and operating-cost evidence before selection.

Suggested policy defaults for review: pseudonymous analytics, safe route/query/campaign allowlists, no form/message bodies, no persistent raw IPs, no session replay by default, tenant-specific privacy controls, roughly 90-day raw retention and 25-month non-identifying aggregate retention subject to privacy/deletion requirements. These are proposed product defaults, not a determination of legal compliance. Detailed tracking/consent behavior needs jurisdiction-specific review before rollout. Start with 5 KB gzip incremental tracker and sub-50 ms p95 ingestion overhead as engineering targets to benchmark; target typical cached reports under one second and initial uncached reports under two seconds on a documented pilot dataset. Do not claim these targets are achieved.

Interface direction: use the existing shared admin header/sidebar, navy working color/crimson identity accents, tenant theme tokens, persistent labels and compact semantic tables. Show a focused overview with progressive drill-down, comparison trends, responsive charts, annotations, saved segments, keyboard/touch access, reduced motion, and table alternatives. Keep tenant/date/segment context visible throughout. Proposed display name: **Community Intelligence**; not adopted branding. An interactive overview concept uses explicitly fictional sample data outside the app source; it establishes a discussion direction, not approved production UI.

Delivery order: (1) metric/privacy/access contracts, collection correctness, coverage and operational health; (2) polished overview/acquisition/content/impact screens and core date/segment drill-down; (3) cohorts/funnels/explorer/exports/saved reports/alerts; (4) aggregate question answering, controlled experiments and evidence-driven scale improvements. Build the visual shell during foundation work, but never ship sample figures as live metrics. Instrument early; historical campaign/engagement dimensions that were never captured cannot be reconstructed. Acceptance requires known-event fixture reconciliation, cross-tenant rejection and export/cache isolation, session/timezone/unique-count correctness, retry/late-event/deletion tests, real database/browser checks, and measured public-page/query overhead.

The initial interactive concept used fictional sample data and was kept outside application source. The implemented dashboard reads tenant-scoped measurements. Final local evidence and production release limitations are recorded above.

Highlander Today needs a site-wide statistics system that does more than count pageviews. The platform should be able to understand:

- what content people actually consume
- what content causes people to return
- what content leads to useful next actions
- how residents react to stories, events, listings, and future institutional content
- which sections, categories, and topics are helping the community versus creating noise

This system should support editorial judgment, product decisions, community-health analysis, and future ranking/recommendation work without turning the platform into an ad-tech surveillance product.

## Why This Matters

The platform is explicitly trying to become local community infrastructure, not just a publishing surface. That means success is not only:

- traffic
- impressions
- raw click volume

It is also:

- whether people find content useful
- whether content leads to messaging, participation, or real-world follow-through
- whether certain categories or authors produce repeat engagement
- whether the site is becoming more useful over time for the founding community

This analytics system should answer questions like:

- Which Local Life categories produce the most real reading, not just clicks?
- Which stories drive comment activity, shares, saves, or follow-up visits?
- Which event pages lead to trusted-user action or later attendance signals?
- Which marketplace/help-wanted pages cause messaging starts?
- Which content formats appear informative versus ignored?
- Are users bouncing because content is weak, because pages are slow, or because discovery/navigation is poor?

## Principles

1. **Community usefulness over vanity metrics:** prioritize signals that reflect value, not shallow traffic inflation.
2. **Privacy by design:** keep user-level data bounded, purposeful, and internally accountable.
3. **First-party only:** build around Highlander Today events and data ownership, not third-party ad tracking.
4. **Cross-content consistency:** the same system should work across articles, events, marketplace listings, help-wanted posts, roadmap ideas, support pages, and future organization pages.
5. **Anonymous where possible, identified where justified:** use anonymous/session analytics for broad usage patterns and user-linked analytics only when the product reason is clear.
6. **Actionable output:** metrics should feed editorial, product, moderation, and roadmap decisions.

## Scope

The system should eventually cover:

- site-wide traffic and engagement
- per-page and per-content-type performance
- reactions and usefulness signals
- funnel/drop-off analysis
- author/category/section performance
- conversion into core platform loops

Initial focus should be on:

- homepage
- Local Life articles
- events
- marketplace listings and storefronts
- Help Wanted posts
- About/support pages

## Core Questions To Measure

### Consumption

- views
- unique visitors
- returning visitors
- traffic source class: internal nav, direct, search, external referral
- time-on-page approximation
- scroll-depth milestones
- read-completion approximation for articles

### Reaction

- explicit reaction clicks
- save/bookmark intent if added
- comments created
- shares/copy-link clicks
- report-content clicks
- negative friction signals such as very fast exits

### Utility

- message-starts from content
- profile/store/organization click-through after content consumption
- event CTA engagement
- submission CTA engagement
- return visits to the same content or category
- follow-on navigation to related local content

### Editorial/Product Health

- performance by category
- performance by author or source
- performance by topic/tag once tags exist
- performance by homepage slot or card position
- performance by publish age
- content decay curves

## Event Taxonomy

All analytics should be built on a shared event taxonomy rather than page-specific one-off logs.

### Base Event Shape

Each event should capture a normalized set of fields:

- `eventName`
- `occurredAt`
- `communityId`
- `siteDomain`
- `userId` nullable
- `sessionId`
- `anonymousVisitorId`
- `contentType` nullable
- `contentId` nullable
- `pageType`
- `pagePath`
- `referrerType`
- `referrerUrl` sanitized/nullable
- `metadata` JSON for event-specific detail

### Phase 1 Event Set

- `page_view`
- `page_exit`
- `engaged_time_ping`
- `scroll_depth_reached`
- `content_impression`
- `content_open`
- `reaction_added`
- `comment_created`
- `share_clicked`
- `copy_link_clicked`
- `message_started_from_content`
- `cta_clicked`
- `search_result_clicked`
- `homepage_slot_clicked`

### Future Event Set

- `bookmark_added`
- `bookmark_removed`
- `event_interest_marked`
- `roadmap_idea_opened`
- `organization_profile_opened`
- `store_contact_revealed`
- `submission_started`
- `submission_completed`

## Reaction Model

The platform should not rush into generic social reactions, but it should support structured response signals that help answer whether content was useful.

Recommended first-generation reaction set:

- `useful`
- `important`
- `interesting`
- `needs-follow-up`

Possible later additions:

- section-specific reactions
- staff-only editorial quality labels
- post-publication review tags such as `evergreen`, `community-alert`, or `service-journalism`

Reactions should be:

- one reaction per user per content item initially
- changeable/removable
- visible internally first
- public only if there is a clear product reason

## Architecture Direction

### 1. Client Event Capture Layer

Create a small shared analytics client utility that can be called from page shells and interactive components. It should:

- assign or reuse a durable anonymous visitor ID
- assign session IDs
- queue lightweight events
- batch and debounce where reasonable
- avoid duplicate fire on hydration/re-render
- gracefully no-op if analytics is disabled

Likely home:

- `src/lib/analytics/`
- `src/components/analytics/`

### 2. Server Ingestion API

Add a first-party ingestion endpoint such as:

- `/api/analytics/events`

Responsibilities:

- validate payloads
- normalize context from middleware/session
- attach trusted server-known fields
- reject malformed or abusive traffic
- batch-write efficiently

### 3. Storage Model

Keep the raw event log separate from aggregated rollups.

Recommended layers:

- raw append-only event table
- daily aggregate tables
- content-performance rollups
- reaction summary tables

This prevents dashboards from querying the raw event stream for routine product questions.

### 4. Aggregation Jobs

Add scheduled jobs to compute:

- daily page metrics
- daily content metrics
- rolling 7/30/90-day summaries
- category and author rollups
- conversion metrics into messaging/comments/repeat visits

### 5. Admin / Editorial Reporting Surface

Eventually expose internal analytics pages for:

- top-performing content
- underperforming content
- category trends
- homepage slot effectiveness
- reaction/usefulness summaries
- conversion to messaging or other action

This should likely live under a future admin analytics surface rather than inside public pages.

## Suggested Data Model Direction

Exact schema can evolve, but a likely starting point is:

- `AnalyticsEvent`
- `AnalyticsSession`
- `ContentReaction`
- `ContentMetricsDaily`
- `CategoryMetricsDaily`
- `AuthorMetricsDaily`
- `HomepageSlotMetricsDaily`

Potential `AnalyticsEvent` fields:

- `id`
- `communityId`
- `siteDomain`
- `userId` nullable
- `sessionId`
- `anonymousVisitorId`
- `eventName`
- `contentType` nullable
- `contentId` nullable
- `pageType`
- `pagePath`
- `referrerType`
- `referrerHost` nullable
- `occurredAt`
- `metadata` JSONB

Potential `ContentReaction` fields:

- `id`
- `communityId`
- `userId`
- `contentType`
- `contentId`
- `reactionType`
- `createdAt`
- `updatedAt`

Potential `ContentMetricsDaily` fields:

- `id`
- `communityId`
- `date`
- `contentType`
- `contentId`
- `views`
- `uniqueVisitors`
- `engagedViews`
- `avgEngagedSeconds`
- `reactionCount`
- `commentCount`
- `shareClicks`
- `messageStarts`
- `returnVisitorViews`

## Content-Type Strategy

The analytics model should treat content types explicitly rather than forcing everything into article-only assumptions.

Recommended initial enum direction:

- `ARTICLE`
- `EVENT`
- `MARKETPLACE_LISTING`
- `STOREFRONT`
- `HELP_WANTED_POST`
- `ROADMAP_IDEA`
- `STATIC_PAGE`
- `SUPPORT_PAGE`

Later additions:

- `ORGANIZATION`
- `DIRECTORY_ENTRY`
- `JOURNAL_ENTRY`

## Privacy & Governance

This system should be useful without drifting into invasive behavior.

Recommended guardrails:

1. Avoid third-party ad pixels or selling analytics data.
2. Avoid storing unnecessary personal data in analytics tables.
3. Keep raw IP addresses out of long-lived analytics storage unless a specific abuse-prevention need exists.
4. Retain raw event data for a bounded period, then keep aggregates longer.
5. Restrict admin analytics access by role.
6. Treat reactions as product/community data, not public social proof by default.
7. Document what is being collected in future privacy/help documentation.

## How This Connects To Core Loops

### Information Loop

Measure article reads, event discovery, homepage navigation, and repeat visits.

### Interaction Loop

Measure comments, profile clicks, and messaging starts from content pages.

### Transaction Loop

Measure listing discovery, storefront exploration, and trusted-user message starts.

### Participation Loop

Measure event detail engagement, category return behavior, and future organization/community activity.

## Rollout Phases

### Phase A — Analytics Foundation

- define event taxonomy
- add anonymous visitor/session identifiers
- create ingestion endpoint
- log `page_view`, `content_open`, `scroll_depth_reached`, and `cta_clicked`
- create raw event table

### Phase B — Content Performance MVP

- add daily rollups
- add article/event/listing/help-wanted performance views
- track message-start conversions from content
- add internal reporting for top content, category performance, and bounce/engagement patterns

### Phase C — Reaction Intelligence MVP

- add first-generation reactions
- store per-user reactions
- aggregate reaction summaries per content item
- surface usefulness-oriented reporting internally

### Phase D — Editorial & Product Decision Support

- add homepage slot attribution
- add author/source/category trend reporting
- add content-decay and repeat-visit analysis
- connect findings to roadmap and editorial planning

## Recommended Milestone Placement

This work should be treated as a dedicated post-launch intelligence milestone, not as superficial analytics garnish. It is foundational for understanding whether the platform is actually becoming useful in the founding community.

Suggested roadmap placement:

- after the completed weighting/reputation foundation
- before or alongside larger expansion lanes like delivery/jobs or payments

Reason:

- the platform already has multiple live loops
- the next major risk is not just missing features, but lack of clarity about what people actually use and value
- better instrumentation should inform the next wave of product investment

## Practical First Build Recommendation

The first implementation should stay intentionally narrow:

1. instrument homepage, Local Life article detail, event detail, marketplace listing detail, storefront detail, and Help Wanted detail
2. capture page views, engaged-time pings, scroll milestones, CTA clicks, share/copy-link clicks, and message-starts
3. add internal-only reaction capture for articles first
4. build one admin report showing content performance by type/category over the last 30 days

That would be enough to produce real decision-grade signal without overbuilding a full analytics platform too early.

## Open Questions

1. Should reactions be article-only first, or cross-content from day one?
2. Should usefulness reactions be visible publicly, staff-only, or author-visible?
3. Should anonymous visitors be allowed to react, or only signed-in users?
4. How long should raw event retention last before downsampling or archival?
5. Should editorial dashboards emphasize section/category performance first, or content-level performance first?
6. Which metrics should count as primary success metrics for launch-community validation?

## Recommendation

Proceed with a first-party, privacy-bounded analytics system centered on content usefulness, reactions, and conversion into Highlander Today’s core interaction loops. Build the foundation once, design it for all content types, and use it to guide product/editorial decisions instead of relying on intuition or raw traffic alone.
