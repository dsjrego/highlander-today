# Vercel Setup And Deployment Guide

> **Catalog status:** current. **Role:** runbook. **Organization review:** 2026-10-11.
> Original implementation/date statements below are retained source history; current deployment and verification evidence lives in [PROJECT-STATUS.md](../../PROJECT-STATUS.md).

## Tenant isolation, security patches and Reporter pause release — 2026-11-30

Owner requested production release. `main` fast-forwarded `bd03e04` → `a7ec178` (commits `49fb7b9` docs reorganization/hardening, `1dfd00e` tenant isolation/cache/Reporter off, `5becf03` and `e195565` security patches incl. zod 4 and browser-test fixes, `a7ec178` CI time zone). [Decision 0004](../decisions/0004-tenant-isolation-and-scale.md) has scope and limits.

- Vercel Production deployment for `a7ec178` succeeded 17:26 UTC. The first push (`e195565`) produced only a Preview while its CI failed; production followed the next push.
- CI for `a7ec178`: audit, standards, migrations, drift, lint, 445 unit, typecheck, integration and build passed; **"Install test browser" failed** (the browser suite was added to CI in `49fb7b9` and had not run in CI yet). Cause, reproduced in Docker on 2026-11-30: Playwright 1.60 refuses to install browser dependencies on Ubuntu 26.04 (`ubuntu-latest`) but installs cleanly on 24.04, so CI is now pinned to `ubuntu-24.04`. Unpin after upgrading Playwright to a version that supports 26.04. CI for `720b03e` then passed every step, including all browser tests. All 45 browser tests passed locally against a database enforcing the policies.
- Live smoke 17:27–17:30 UTC: home, health, login, local-life, events, marketplace, recipes, memoriam, categories, auth providers 200; `/admin/reporter` 307; unauthenticated scheduler 403; cross-origin POST 403. Browser: home and an article render with no app errors; analytics POST 200. Only console error: pre-existing `/api/dev/theme-manifests` 404.
- Reporter automation is off in production because `REPORTER_AUTOMATION_ENABLED` is unset.
- **Pending: production migration `20261130000000_tenant_row_level_security`.** Until applied, row-level security is not enforced (code is compatible either way). Operator runs `npm run db:migrate:production -- --credential-file ~/.zshrc`, reviews the role check (must not bypass row security), then repeats with `--apply`. Automated credential reads were refused in this session.
- Rollback: application `bd03e04` (Production deployment for that SHA, 2026-11-07); no schema change has been applied.

## Assigned-story navigation release — 2026-11-07

Owner-authorized two-file commit `bd03e043f8276896c9af382af59242a29bad071e` pushed to origin/main from `codex/assigned-story-navigation-release`. Clickable story titles and the Open story action expose the existing story-details route, including blocked assignments. No schema, dependency, environment or permission changes. Exact clean Node 22.23.2 release passed npm ci, lint, typecheck, 408 unit tests/72 suites and production build. [Detailed evidence and inherited dependency audit](testing.md#assigned-story-navigation--2026-11-07). Vercel Git deployment `2LRLr2VvYxMeMDkZZGDH1ZqU2h6N` / GitHub Production deployment `7622768325` succeeded, artifact `https://highlander-today-q4mrv56qq-dsjrego-9197s-projects.vercel.app`; [CI run 42384037926](https://github.com/dsjrego/highlander-today/actions/runs/42384037926) passed. Authenticated live IAB verification confirms both blocked rows now have linked titles and Open story actions. Clicking Open story loads the matching story-details page with Details selected and existing Sources/Blockers tabs. At 15:01:40 UTC (10:01 EST), public/login/process-health/providers200 (credentials/Google), unauthenticated Reporter307 to login and monitored-source API403. Receipt `/tmp/highlander-story-navigation-live-smoke.json`. No production story was changed or generated. Rollback: `5b919e4`, successful prior Vercel deployment `3mP87WvJ1BE3wJHKL1wAhfRHr7iu`. Primary main/index advanced to the release with all 808 files/deletions byte-identical; hash receipt `/tmp/highlander-story-navigation-preservation.json`. Unrelated edits remain unstaged.

## News-section release — 2026-10-16

Owner-authorized 11-file commit `2427ad3b378180de9f68f1bba8287e726447becc` pushed to origin/main from `codex/news-sections-release`. Top-level ARTICLE navigation sections render a newest-publication hero and recent headlines, with optional subsection filters/pagination and no curation. New service scopes category/article reads by tenant, applies shared-category override precedence and trust/archival/publication boundaries. Dedicated Local Life/Community routes retained. Desktop/mobile Article submenus expose an All-section link. Guarded production read-only inspection confirms National is already an active top-level ARTICLE category with two published articles and no children; newest expected hero is `0cf2c5dd-6233-4d22-8184-c9c7f1686e02`. No production category/content writes, migrations, dependency/environment/schedule changes.

Exact Node22.23.2 release: clean npm ci, lint/typecheck, 400 unit tests/71 suites, Next15.5.26 production build and both real isolated-PostgreSQL/Chromium cases pass (9.5s), including full-main Axe, keyboard/mobile navigation, foreign tenant duplicate slugs, Navigation API creation and Local Life compatibility. Fresh migrations pass; three inherited Reporter morning-slate foreign-key/index naming differences remain. Audits retain deployed baseline 11 runtime/45 full findings; broader hardening/dependency/documentation relocation excluded. [Implementation/checks](testing.md#news-sections--2026-10-16). Logs/harness `/tmp/highlander-news-sections-release-*`.

Exact-release screenshot inspected: section controls and lead/headline composition are correct. Artifacts preserved in `/tmp/highlander-news-sections-release-results` before checkout cleanup. Existing baseline navigation still uses the global category accessor, and inherited footer contrast remains outside this slice; the new section's category/article reads are independently tenant-scoped, and accessibility evidence is limited to main news content. Broader local fixes were deliberately excluded.

Primary main/index advanced to the release with all807 working paths/deletions byte-identical; receipt `/tmp/highlander-news-sections-primary-preservation.json`. Local/origin main both match2427ad3, release checkout is clean, and post-advancement primary standards/whitespace checks pass. Exact-SHA [CI38888508480](https://github.com/dsjrego/highlander-today/actions/runs/38888508480) and Vercel `6MCMgksLonx7gaoLZrmjGCEMSm7a` / Production deployment7116925275 succeeded at10:40:27UTC (06:40EDT), URL `https://highlander-today-gv0fx45da-dsjrego-9197s-projects.vercel.app`. Live checks pending. Rollback `21bccfb` / `EKvfSHc91yj1oJYaTMmuSo8wh5jg`, with independently verified successful prior CI/Production. No schema reversal needed.

Live smoke at10:41:49UTC (06:41EDT) passes home/login/National/Local Life/process-health/providers200 (credentials/Google), Navigation307 to login, source API403 and unauthenticated homepage curation PUT401. Live HTML-linked webpack includes `dpl_6MCMgksLonx7gaoLZrmjGCEMSm7a`, independently confirming exact production artifact on highlander.today. Protected receipt `~/.local/share/highlander-today/news-sections-release/2026-10-16/live-smoke.json`. Live-browser harness fixes: compare textContent because CSS renders `NATIONAL` uppercase; use explicit browser.newContext()/context.newPage() for Axe (the convenience browser.newPage() is unsupported by that scanner). These are verification-fixture corrections, not application changes. Remaining browser/visual checks pending. Health is process-only; authenticated production editing/creation/publication not invoked.

Managed release checkout archived successfully; recoverable attachment confirmed, browser artifacts preserved externally. Final live browser at10:43:44UTC (06:43EDT) passes: expected newest hero and older supporting article, canonical article navigation with visible headline, viewport/scrollWidth1280/1280 and390/390, zero main-content Axe violations at both widths. Immediate rendered-text assertion was replaced with a visible accessible-heading wait; no production code changes. Protected browser receipt/screenshots: `~/.local/share/highlander-today/news-sections-release/2026-10-16/live-browser.json` and `national-{1280,390}.png`. Final 1280px/390px live screenshots visually inspected: correct newest hero/supporting headline, readable content and contained responsive layout. Final repository standards/whitespace pass; fresh fetch confirms local/origin main both match2427ad3, scoped source files are clean and unrelated primary edits remain unstaged.

## Homepage hero Remove correction — 2026-10-16

Six-file correction `5b919e45d068288e497967335145f3e5fc3d497d` pushed to origin/main from `codex/homepage-remove-fix`. The existing Remove handler cleared the hero and all supporting links. It now removes only the selected hero, promotes the first supporting item and retains the remaining order. Explicit Save Curation and previous hero-replacement behavior retained. No API/schema/dependency/environment changes. Previous release authorization carried forward to this scoped correction; unrelated work excluded.

Exact Node22.23.2 clean install, migrations, lint/typecheck,404 units/71 suites, Next15.5.26 production build and real isolated PostgreSQL/Chromium regression pass (10.8s). Browser verifies partial/full-list replacement and removal, unchanged database before saving, exact remaining item roles/order after Save Curation and reload. Audit baseline11 runtime/45 full and three inherited Reporter FK/index naming differences remain; no dependency/schema change. [Implementation evidence](testing.md#homepage-hero-removal--2026-10-16).

Exact-SHA [CI38964223133](https://github.com/dsjrego/highlander-today/actions/runs/38964223133) passed. Vercel `3mP87WvJ1BE3wJHKL1wAhfRHr7iu` / GitHub Production deployment7129144607 succeeded at20:46:24UTC (16:46EDT), artifact `https://highlander-today-kijxr9ios-dsjrego-9197s-projects.vercel.app`; live checks passed below. Primary main/index advanced with all807 working files/deletions byte-identical (`/tmp/highlander-homepage-remove-primary-preservation.json`); final standards/scoped whitespace and local/origin-main identity checks pass. Browser artifacts preserved at `/tmp/highlander-homepage-remove-release-results`. Rollback2427ad3; no schema reversal needed. Logs/harness `/tmp/highlander-homepage-remove-*`; temporary managed checkout `homepage-remove-fix/highlander-today`. Production content not modified.

Live smoke20:47:28UTC (16:47EDT) passed home/login/local-life/process-health/providers200 (credentials/Google), Homepage307 to login, monitored-source API403, curation PUT401 without authentication. Live HTML-linked webpack embeds `dpl_3mP87WvJ1BE3wJHKL1wAhfRHr7iu`, independently confirming highlander.today serves this exact release. Protected receipt `~/.local/share/highlander-today/homepage-remove-release/2026-10-16/live-smoke.json`. Authenticated production edits not exercised; real save/reload verified in disposable PostgreSQL. Health is process-only; production selections unchanged.

Managed correction checkout archived successfully; recoverable attachment confirmed after preserving browser artifacts. Unrelated primary edits remain unstaged.

## Homepage hero replacement release — 2026-10-16

Owner-authorized seven-file commit `21bccfbd323e8639018c564257d965ca50d0d3ce` pushed to origin/main from `codex/homepage-hero-replacement`. Replacing an article hero prepends the old hero to supporting links, removes old/new hero duplicates, preserves remaining order and trims the last link at capacity. Explicit Save Curation retained. No API/schema/dependency/environment/schedule changes. Unrelated dirty/concurrent news-section work excluded.

Exact Node22.23.2 release: clean install, lint/typecheck, 383 unit tests/70 suites, Next15.5.26 production build and isolated PostgreSQL/Chromium regression pass (6.4s). Two-link/full-five-link scenarios confirm no persistence before Save Curation, ordered database readback and reload. Fresh migrations pass; three inherited Reporter morning-slate foreign-key/index naming differences remain. Audits retain deployed baseline 11 runtime/45 full findings; separate hardening remains excluded. [Implementation and verification](testing.md#homepage-hero-replacement--2026-10-16). No production content writes.

Exact-SHA Vercel `EKvfSHc91yj1oJYaTMmuSo8wh5jg` / GitHub Production deployment7116638433 succeeded at10:24:43UTC (06:24EDT), URL `https://highlander-today-kv4v86heh-dsjrego-9197s-projects.vercel.app`. [CI38886774462](https://github.com/dsjrego/highlander-today/actions/runs/38886774462) passed (confirmed10:25:18UTC). Rollback `f60522f` / `E1cSzK5x8J6c5J6ZDEdTcWXAYUKg`; no schema reversal required. Release logs/harness `/tmp/highlander-homepage-hero-release-*`; managed checkout `homepage-hero-release/highlander-today`.

Primary main/index advanced to release with all807 working files/deletions byte-identical; receipt `/tmp/highlander-homepage-hero-primary-preservation.json`. Browser artifacts saved to `/tmp/highlander-homepage-hero-release-results`. Final local standards/scoped whitespace and local/origin-main identity checks pass after shortening the release status entry (the word-limit checker counts trailing whitespace as a word).

Live smoke at10:25:04UTC (06:25EDT) passed home/login/local-life/process-health/providers200 (credentials/Google), Homepage307 to login, monitored-source API403 and unauthenticated curation PUT401. Live HTML-linked webpack includes `dpl_EKvfSHc91yj1oJYaTMmuSo8wh5jg`, confirming highlander.today serves the exact production deployment. Protected receipt `~/.local/share/highlander-today/homepage-hero-release/2026-10-16/live-smoke.json`. Authenticated production curation was not exercised; real writes verified in disposable PostgreSQL. Health is process-only; no production content modified.

Managed release checkout archived successfully; recoverable attachment confirmed after preserving browser artifacts externally. Final primary standards/scoped whitespace checks pass; local/origin main both match21bccfb. Unrelated edits remain unstaged.

## Candidate assignment autosave release — 2026-10-15

Owner authorized commit, push and deployment. Scope: reporter dropdown autosave on Candidates, remain on the same screen, pending/error/retry handling and screen-reader feedback. No API/schema/environment changes. Broader dirty-worktree changes must be excluded. Local build/typecheck/lint/standards, 14 targeted units and three disposable-PostgreSQL/Chromium cases passed; exact-release verification and deployment pending. Primary main is `7a75fb4`; no active release attachment exists. Clean managed checkout `candidate-autosave-release/highlander-today` contains five scoped files: assignment control, existing candidate browser suite, and root manual/status/release notes. Exact release clean npm ci --include=dev and lint pass. Disposable test schema migrations apply; drift records only the same three inherited morning-slate FK/index naming differences documented by the prior dismissal release; this change does not touch schema. Primary index is empty, so no staged owner changes will be displaced. Exact standalone typecheck and 375 unit tests (69 suites) pass. Runtime/full audits remain the unchanged deployed baseline: 11 (7 high/4 moderate) and 45 (1 developer critical/35 high/9 moderate). No dependency changes; existing remediation remains separate. Exact production build (Next15.5.26) and all three real disposable-PostgreSQL/Chromium cases pass (15.9s): assignment/publication, autosave pending/failure/retry/reload and compact/durable-dismissal behavior. Inference stubbed; no production content writes. Five-file release commit `a184bc3fd5664fc2f00a2e62fe7df0256b46b008` created; pushed successfully to origin/main. [GitHub CI38723188513](https://github.com/dsjrego/highlander-today/actions/runs/38723188513) passed for the exact SHA; Vercel exact-SHA Production deployment `7090590891` / `6k9o5uWrumcmMQodUEfuW17Jidco` succeeded at06:53:31 EDT, URL `https://highlander-today-3g567l4wu-dsjrego-9197s-projects.vercel.app`. Live highlander.today smoke at06:54:22 EDT passed: home/login/local-life/process-health/providers200 (credentials/Google), Candidates307 to login, monitored-source GET403 and unauthenticated assignment POST401. Live HTML-linked candidate density CSS responds200. Receipt: `~/.local/share/highlander-today/candidate-autosave-release/2026-10-15/live-smoke.json`. Health is process-only. Authenticated production assignment and scheduled reporting not exercised; real writes were verified on disposable PostgreSQL. Rollback remains `7a75fb4` / `4qbfNi86AqYmw2bCtbe3QQXD6QKv`; no schema reversal needed. Primary main/index advanced; all 798 working files/deletions remained byte-identical (`/tmp/highlander-autosave-primary-preservation.json`). The scoped candidate test was copied first after verifying no pre-existing edits. Unrelated changes remain unstaged. Local/origin-main identity, primary repository standards and scoped whitespace checks pass after advancement. Final primary standards/whitespace and local/origin-main identity checks pass. Managed release checkout archived successfully with recoverable attachment confirmed, after preserving all needed browser artifacts in `/tmp/highlander-autosave-release-results`; verification harness/logs `/tmp/highlander-autosave-release-*`. Fetch confirms local/origin main match `7a75fb4`; credential-helper GitHub API independently confirms that exact prior SHA has successful CI and Production deployment `4qbfNi86AqYmw2bCtbe3QQXD6QKv` (rollback). Prior release confirms Git main triggers Vercel Production; saved CLI/API access was unavailable, so recheck exact-SHA GitHub deployment evidence via the credential helper. Canonical docs remain locally relocated; commit only corresponding root manual/release notes to the deployed baseline.

## Candidate dismissal release — 2026-10-15

Owner-authorized17-file commit `7a75fb4e227f14f4dff2a068dcc2d35799d08d85` is pushed to main and deployed. Scope: per-candidate durable dismissal; inline assignment/view/dismiss icons with accessible hidden labels/tooltips; no redundant readiness column; expandable one-line summaries and compact desktop/mobile rows. Canonical admin density clarification adopted. Tenant/edit permissions, linked assignments, collected sources and human publication boundaries retained. Unrelated hardening, dependencies and documentation relocation excluded; baseline root policy/manual notes committed.

Exact-release Node22.23.2 verification: clean npm ci --include=dev, lint/typecheck,375 unit tests in69 suites, production build (Next15.5.26) and two real disposable-PostgreSQL/Chromium workflow cases pass (11.9s). Browser checks cover assignment/publication, durable dismissal through refresh, linked-run/source preservation, cross-tenant denial, failed/pending actions, scoped Axe and <=65px rows at1280px/390px. Paid inference stubbed; production content was not generated, dismissed or published. Runtime/full audits retain deployed baseline11/45 findings; dependency remediation remains separate.

Fresh production read-only logical backup/isolated restore passed:93 tables/3,912 rows, same-snapshot fingerprints and Prisma reads; protected receipt `~/.local/share/highlander-today/recovery/758c6814/receipt.json`. Preflight found only dismissal migration pending. Additive nullable `dismissedAt` migration applied via migrate deploy at06:23:57 EDT; allfive migrations complete, counts unchanged (47 candidates/190 links/19 runs/132 sources). Protected receipt `~/.local/share/highlander-today/candidate-release/2026-10-15/migration.json`. Fresh/production drift retains only three inherited morning-slate FK/index naming differences after the additive change; broader local physical-name corrections were excluded. Rollback application `7916340`/CzgvmsTLVgqFdu5ri2AKTEyxpPJR remains compatible with the added column; no schema reversal needed.

Vercel GitHub status and exact-SHA Production deployment7090066576 report completed/success at06:26:36 EDT: provider `4qbfNi86AqYmw2bCtbe3QQXD6QKv`, URL `https://highlander-today-h6dgulaqj-dsjrego-9197s-projects.vercel.app`. [CI38720050285](https://github.com/dsjrego/highlander-today/actions/runs/38720050285) passed. Live smoke06:27:41 EDT passes home/login/local-life/process-health/providers200 (credentials/Google), Candidates307 to login, source API403 and unauthenticated dismissal POST401. Live HTML-linked CSS contains the new candidate density selectors/min-width, independently confirming current UI assets on highlander.today. Protected smoke receipt `~/.local/share/highlander-today/candidate-release/2026-10-15/live-smoke.json`. Authenticated production interaction and scheduled reporting were not exercised; write workflows verified on disposable PostgreSQL. Health is process-only.

Deployment access discovery: saved Vercel API credential returns403 and official CLI63.1.2 reports Logged out; browser inventory and in-app browser creation unavailable. Existing Git integration deployed normally; Git credential-helper/GitHub API provides exact-SHA Production/CI status without changing access. Do not assume local JS bundle hash matches hosted compilation (local guessed asset404); verify live HTML-linked assets instead. Initial smoke expected403 for new dismissal POST; corrected to the route's proper401 denial.

Primary main/index advanced to release while all798 working files/deletions remained byte-identical; preservation receipt `/tmp/highlander-candidate-primary-preservation.json`. Scoped release harness/logs: `/tmp/highlander-candidate-release-*`; migration preflight helpers `/tmp/highlander-candidate-production-{inspect,preflight,migrate}.cjs`. Browser artifacts preserved outside the managed checkout before cleanup. Local/origin-main both match7a75fb4; final repository standards/scoped whitespace checks pass. Managed release checkout archived with recoverable attachment confirmed; browser results saved in `/tmp/highlander-candidate-release-results`.

## Admin interface release — 2026-10-14

Owner-authorized shared admin release `82ac23aa79772ca4464662dba337ed8238b01ed4` (38 files), followed by the three-file native-scrollbar fix `7916340f5a89e638b8fe8399bb7ae428bc550f5e`, is committed/pushed to main and live. Scope: compact route-aware chrome, sidebar icons/mobile disclosure, shared tables/sections/summaries/icon actions/hover-focus help, dashboard/store/trust tables and aligned bans/audit screens. Existing permissions, confirmations and Reporter publication boundaries retained. No API/schema/dependency/environment/cron changes. Unrelated hardening/documentation migration excluded, including public-footer colors and prior Reporter scroll-region additions. Baseline root policy notes were committed; canonical migration stays local.

Exact verification under Node22.23.2: clean npm ci --include=dev, lint/typecheck, 367 units (68 suites), production build (Next15.5.26), and ten real disposable-PostgreSQL/Chromium admin/store/archive/analytics cases pass. Follow-up lint/typecheck/build and ten-case rerun also pass, explicitly reserving native scrollbar width and checking clientWidth bounds. The initial analytics failure was its old `.analytics-mobile-nav` selector; updated it to the shared class without changing assertions. Headless Chromium’s `--hide-scrollbars` default required an explicit suite override to exercise the native-gutter prerequisite. Broader local 397-unit/21-browser evidence remains separate. Runtime audit retains11 findings (7 high/4 moderate); full audit with explicit --include=dev retains45 (9 moderate/35 high/1 developer critical), matching deployed baseline. Dependency remediation excluded.

Final Vercel artifact `CzgvmsTLVgqFdu5ri2AKTEyxpPJR` is READY/Production with highlander.today and exact7916340 source, URL `highlander-today-htqcftqer-dsjrego-9197s-projects.vercel.app` (1m58s provider build; displayed timestamp2026-10-14 09:27:18 EDT). [CI38571635736](https://github.com/dsjrego/highlander-today/actions/runs/38571635736) and GitHub Vercel status succeeded. Initial82ac23a also passed [CI38570022298](https://github.com/dsjrego/highlander-today/actions/runs/38570022298), deployed READY on `2UtxXKHDf734ZS9btiqm97d8kMi3` (2m10s), and serves as the preceding UI rollback artifact. Pre-task rollback: a8f9f2d / GimoU6uqZUUBuVFagp34YAF36Kwv. All versions use the same schema.

Final live smoke at09:28:04 EDT passed home/login/local-life/process-health/providers200 (credentials/Google), dashboard/stores/trust/audit/Source Monitor307 to login, and protected store/source GET APIs403. Existing signed-in browser session loads the compact dashboard and live tenant tables; numeric cells are right-aligned13px. Native geometry initially exposed the obsolete w-screen/negative-vw breakout (client1265, shell1280/x−7.5, scrollWidth1272). Final authenticated reload confirms shell x0/width1265/right1265 and scrollWidth1265 with innerWidth1280: no horizontal spill. No fabricated session or production writes/inference/publication. Health is process-only; live login completion, status writes and scheduled reporting were not invoked. Write behavior is verified against the disposable database.

Primary main/index advanced without changing any of224 original working paths, then196 follow-up paths (receipts `/tmp/highlander-admin-interface-{primary,layout}-preservation.json`); local/origin main match final SHA. New cases are committed as `tests/e2e/admin-interface.spec.ts`; pre-existing broader editorial tests remain local. Exact browser evidence: `/tmp/highlander-admin-interface-release-results` and `/tmp/highlander-admin-interface-layout-results`. Harness/logs use `/tmp/highlander-admin-interface-release-*`; latest live receipt: `~/.local/share/highlander-today/source-audits/2026-10-14/admin-interface-release-smoke.json`. GitHub credential-helper/API access works; use full SHA for workflow queries. A release-shell Python3.11 certificate failure was resolved with system `/usr/bin/python3`, preserving TLS verification. Managed release checkout archived with recoverable attachment confirmed; final primary standards/whitespace checks pass. Deployed admin browser tab retained for owner review; temporary provider tab closed.

## Assigned Stories archive release — 2026-10-14

Owner authorized commit, push and production deployment. Scoped six-file commit `a8f9f2dd964201e2f49c6aeec936acc7a760bf07` pushed to origin/main. Assigned Stories now offers Archive; default active filter/count excludes archived rows and Archived filter retains View story access. Existing tenant/role-checked PATCH preserves reporting material. No schema/dependency/environment/cron changes. Unrelated primary edits, including Reporter-page accessibility changes, excluded.

Exact release: clean npm ci (explicit dev inclusion), lint/typecheck, 367 unit tests (68 suites), production build (Next 15.5.26), and two isolated PostgreSQL/Chromium archive cases passed (11.5s). Primary tree separately passed 397 units and standards. Runtime audit retains 11 findings (7 high/4 moderate); full audit retains deployed baseline 45 (1 critical/35 high/9 moderate). No dependency remediation included. Primary main/index advanced without changing any of 786 prior paths except intended task documentation; receipt `/tmp/highlander-assigned-archive-primary-preservation.json`.

Vercel production deployment `GimoU6uqZUUBuVFagp34YAF36Kwv` / `highlander-today-gwn30ll3m-dsjrego-9197s-projects.vercel.app` is READY for exact SHA with highlander.today assigned (3m4s provider build); [CI38560805384](https://github.com/dsjrego/highlander-today/actions/runs/38560805384) passed. Live smoke at 08:05:52 EDT passed: home/login/local-life/process-health/providers200 (credentials/Google), Assigned Stories307 to login, source API403, and unauthenticated archive PATCH401. Vercel GitHub status succeeded. Receipt: `~/.local/share/highlander-today/source-audits/2026-10-14/assigned-archive-release-smoke.json`. Health is process-only; authenticated production archiving was not invoked. Rollback: `e2fb654` / `DnXvZ38ApjJyoGSsLmsbKD84ggYa`. No production story archived or inference/publication invoked. Authenticated production interaction and scheduled reporting remain unverified. Release checkout archived (recoverable attachment confirmed) after browser results were preserved in `/tmp/highlander-assigned-archive-release-results`; local/origin main match the release. Final repository standards and scoped whitespace checks pass.

## Source Monitor navigation release — 2026-10-14

Owner authorized commit, push and production deployment of the candidate-creation navigation fix. Release scope is only `ReporterMonitoredSourcesClient.tsx`: retain candidate refresh/notice while removing automatic run-detail navigation. No schema/dependency/environment/cron changes. Primary has extensive unrelated edits; release must exclude them. Local scoped lint/typecheck/standards passed; exact release lint, standalone typecheck and all 363 unit tests (68 suites) passed under Node22.23.2; Exact release production build passed (Next15.5.26, 140 static pages); one-file commit `e2fb654` created, both isolated Chromium cases passed (11.5s): real disposable-database run creation stays on the same URL for successful and failed stubbed queue refresh; successful refresh exposes explicit linked-run navigation. Pushed `e2fb654` to origin/main successfully; first immediate GitHub snapshot has no statuses/workflows yet. Vercel Git deployment `DnXvZ38ApjJyoGSsLmsbKD84ggYa` / `highlander-today-jdsksu0r5-dsjrego-9197s-projects.vercel.app` is READY for exact SHA in Production, with highlander.today domain assigned (2m53s provider build, 2026-10-14 07:30:20 EDT). Primary main/index advanced; all 195 existing changed/untracked files and deletions preserved byte-for-byte (receipt `/tmp/highlander-source-monitor-preservation.json`). Final primary standards pass. [CI38556684731](https://github.com/dsjrego/highlander-today/actions/runs/38556684731) passed; use full commit SHA when filtering workflow runs (abbreviated SHA returned no runs). GitHub Vercel status succeeded. Temporary browser harness/results preserved in `/tmp/highlander-source-monitor-verification/`; clean release checkout contains no further changes. Clean npm ci passed (858 packages); full audit retains the previously deployed 45 findings. No dependencies changed. Added a temporary isolated Chromium check for candidate creation with both successful and failed queue refresh; actual run creation uses the disposable test database, refresh HTTP is stubbed. Runtime audit remains 11 findings (7 high, 4 moderate), matching the deployed baseline; unrelated dependency remediation is excluded. Current main is `5cd4308`; fetched origin/main matches. Managed clean checkout: `source-monitor-navigation/highlander-today`, branch `codex/source-monitor-navigation`. Authenticated Vercel dashboard confirms `5cd4308` / `4bEp9FVPhymApEQPBXBZywduyyN9` is current READY production serving highlander.today; it explicitly identifies main as the deployment trigger.

Live smoke at 11:31:03 UTC passed: home/login/local-life/process-health/providers200 (credentials/Google), Source Monitor307 to login, source-management API403. Receipt: `~/.local/share/highlander-today/source-audits/2026-10-14/source-monitor-release-smoke.json`. Authenticated production candidate creation was not invoked; local Chromium checks used real disposable-database creation. No production inference/publication or data changes performed. Scheduled reporting was not reverified for this navigation-only release. Final standards/whitespace and local/origin-main identity checks pass; temporary release checkout archived after preserving browser evidence outside it. Rollback: `5cd4308`, deployment `4bEp9FVPhymApEQPBXBZywduyyN9`.

## Community analytics release — 2026-10-13

Owner authorized commit, push and deployment. Scoped 65-file commit `5cd43089f85c33549425cf6206701f1a04507d78` on `codex/analytics-release` pushed to main; unrelated hardening/documentation changes preserved byte-for-byte across 786 primary working files/deletions (`/tmp/highlander-analytics-primary-preservation.json`). Exact npm ci, lint/typecheck, 363 units, six PostgreSQL cases, nine Chromium cases and production build passed under Node22.23.2/Next15.5.26. Only Web Vitals6.2.3 and Axe test tooling alter dependencies; existing audit remains 11 runtime/45 total findings. Fresh four-migration chain rehearsal passed. Production backup restored/fingerprint-verified all 92 tables/3,785 rows; private recovery archive `~/.local/share/highlander-today/recovery/9ee8eeea/`.

Prisma deploy applied analytics migration before push (00:03:17 UTC Oct14); enum, index, daily table and migration record independently read back. Remaining schema drift is limited to pre-existing Reporter physical names. Private migration/smoke receipts: `~/.local/share/highlander-today/analytics-release/2026-10-13/`. Vercel `4bEp9FVPhymApEQPBXBZywduyyN9` READY/Production on highlander.today with exact SHA; artifact `highlander-today-r3qrpijgs-dsjrego-9197s-projects.vercel.app`, 2m05s build, completion 20:05:46 EDT Oct13. [CI38487947256](https://github.com/dsjrego/highlander-today/actions/runs/38487947256) passed.

Live smoke at00:06:28 UTC passed public/auth/health200, anonymous analytics307, protected reports/views/network/maintenance401, forged identity401, cross-origin collector403. Existing signed-in session loads real tenant measurements and authenticated CSV (58 rows, no UUID identities). Public navigation produced new schema-v2 events confirmed read-only in production. Full reload of provider cron settings was required to discard stale pre-release UI: analytics10:40 UTC and unchanged Reporter10:15 UTC enabled; Hobby allows a one-hour window. Existing CRON_SECRET confirmed in Production/Preview, value hidden, no environment change. Staff filtering and fresh CLS/LCP samples also verified live. First actual analytics maintenance execution remains unobserved; no production publication/inference or saved-report configuration performed. Final standards/whitespace pass and local/origin main match. Managed checkout archived with recoverable attachment confirmed; verification screenshots remain outside the checkout. [Analytics scope/evidence](../product/community/CONTENT-ANALYTICS-PLAN.md#commercial-analytics-expansion-review--2026-10-13).

## Photorealistic reporter hero-image release — 2026-10-16

Owner authorized commit, push and production deployment. Five-file commit `f60522f75a6680db3c9446a68a8aa71ffd82ce05` on `codex/photorealistic-hero-images` pushed to origin/main: prompt/caption/provenance, generator copy, provider regression, standalone browser fixture and existing manual paragraph. Requests natural lighting/lifelike textures; retains AI disclosure, representative subjects, no fabricated reported scenes/identifiable people and editor selection/save. No schema, dependency, model, environment or scheduling changes. Unrelated hardening, documentation migration and concurrent Source Monitor archive work excluded.

Exact release under Node22.23.2: clean npm ci, lint/typecheck, 375 unit tests (69 suites), Next15.5.26 production build and isolated PostgreSQL/Chromium image workflow passed (12.1s). Browser verifies regeneration failures, selection/save/reload/discard/publish, focus and1280/390px bounds; mobile screenshot inspected. Generation HTTP stubbed; writes only in guarded localhost `highlander_today_test`. Fresh schema migrations passed; drift remains existing Reporter physical index/foreign-key naming. Runtime audit retains baseline11 findings (7 high/4 moderate); full45 (35 high/9 moderate/1 developer critical). Initial browser failure was [Docker disk exhaustion](testing.md#local-docker-disk-exhaustion--2026-10-16), resolved through unused build-cache cleanup; no application repair needed. Primary standards remains over its1,200-word status cap after concurrent unrelated status additions; scoped whitespace passes.

Vercel `E1cSzK5x8J6c5J6ZDEdTcWXAYUKg` completed successfully for exact SHA; GitHub deployment7116128646 independently confirms Production/artifact `highlander-today-ql8tq9rgf-dsjrego-9197s-projects.vercel.app`, success09:56:39UTC (05:56EDT). [CI38883645219](https://github.com/dsjrego/highlander-today/actions/runs/38883645219) passed. At10:00:06UTC (06:00EDT), apex live smoke passed public/login/local-life/process-health/providers200 (credentials/Google), Reporter307 to login, source API403 and unauthenticated hero-image POST401. Live webpack embeds `dpl_E1cSzK5x8J6c5J6ZDEdTcWXAYUKg`, independently verifying highlander.today serves the new deployment. A local-build-derived review chunk URL returned404 because production chunk naming differs; replaced that invalid hash assumption with the live deployment-ID check. Direct artifact URL requires provider sign-in; browser unavailable and CLI auth absent. Git credential-helper/API access verified without exposing credentials. No paid production generation, R2 write or publication invoked; authenticated production interaction/image quality remain untested. Rollback: `a184bc3`, Vercel `6k9o5uWrumcmMQodUEfuW17Jidco`.

Primary main/index advanced to release with all798 working files/deletions preserved byte-for-byte (`/tmp/highlander-photorealistic-primary-preservation.json`); local/origin main match. Browser evidence: `/tmp/highlander-photorealistic-release-results`; logs/harness: `/tmp/highlander-photorealistic-release-*`; private smoke: `~/.local/share/highlander-today/photorealistic-hero-release/2026-10-16/live-smoke.json`. Managed release checkout archived successfully; recoverable attachment confirmed. Final local/origin-main identity and scoped whitespace checks pass.

## Reporter hero-image release — 2026-10-13

Owner authorized commit, push and deployment. Primary checkout is on `main` at `71227de` with unrelated hardening/documentation work; preserve it. Managed release checkout: `reporter-hero-images/highlander-today`, based on fetched origin/main. Existing main exports `readResponseBytes`; no unrelated safe-fetch changes needed. Git fetch succeeds; `gh` is absent. Use existing Git credential-helper/API access or connected GitHub tools for CI. Vercel project dashboard is accessible in the existing in-app browser profile. Broader-tree checks (356 units, build, 11 browser cases, one local live image) do not certify the scoped release. Main lacks the broader Playwright harness and axe dependency; add a self-contained hero-image browser case/config using existing committed Playwright/Sharp dependencies. No schema/text-model/dependency changes planned. Production OpenAI/R2 configuration names still need checking; exact release checks pending.

Exact release: clean npm ci, lint, typecheck, 61 unit suites/317 tests, production build (Next 15.5.26) and standalone PostgreSQL/Chromium hero-image workflow passed (8.0s). Browser inference stubbed; Save/reload/Publish used only disposable test database. Keyboard focus and 1280/390px screenshots verified. Audit matches baseline: 11 runtime findings (7 high/4 moderate), 45 total (9 moderate/35 high/1 developer critical); no dependency changes. Dashboard confirms rollback `71227de` READY, OpenAI key and all five R2 settings present, no image-model override; values hidden. Git credential-helper/API access verified. No environment changes. Initial extracted-test unused helper removed before passing checks. Release branch `codex/reporter-hero-images`; whitespace passed. Twelve-file commit `726e43818b3b3a857a833705dbc0745ec154d110` pushed to main. Vercel deployment `JA7bdBGhbZnpZjZGAT9uZr7MXJEm` / `highlander-today-r4zhhw2k3-dsjrego-9197s-projects.vercel.app` is READY (1m40s provider build, dashboard 2026-10-13 05:48 EDT); deployment detail independently confirms Production/Current, highlander.today domain and exact SHA. [CI run 38378722911](https://github.com/dsjrego/highlander-today/actions/runs/38378722911) passed. Primary main/index advanced with all 749 working files/deletions preserved byte-for-byte; receipt `/tmp/highlander-hero-primary-preservation.json`.

Hosted CI and Vercel Git status succeeded. Live smoke at 09:49:22 UTC: home/login/local-life/process-health/providers 200, credentials/Google present, Reporter 307 to login, source-management/registered cron API403, unauthenticated hero-image/editorial/upload POST401, www308 to apex. Receipt: `~/.local/share/highlander-today/source-audits/2026-10-13/hero-image-release-smoke.json`. No production image generation, storage writes or publication invoked; authenticated production interaction and actual scheduled execution remain unverified. No schema/cron changes. Exact artifact/domain correspondence independently verified in the provider dashboard.

Final repository standards (74 entries), whitespace, and local/origin-main identity checks passed. Browser screenshots/results were moved outside the disposable release checkout before cleanup; no primary working files were removed. Managed checkout archived successfully (recoverable attachment confirmed); install/build outputs are reproducible from the commit. Temporary deployment-check browser tab closed.

## Headline link layout release — 2026-10-13

Headline link release authorized — 2026-10-13: owner requests commit, push and production deployment of the completed one-line supporting-title/thumbnail-height layout. Fetch confirms primary main and origin/main at `726e438`; no attached worktree available. Scope release to `HomepageBoxCardClient.tsx`, preserving broader hardening and documentation migration. Prior local component lint/standards and ten Chromium CSS scenarios passed. Exact release preparation and deployed verification pending; prior hero-image deployment is the rollback reference.

Managed release checkout created at `headline-link-layout/highlander-today` from origin/main; clean dependency installation started under Node 22.23.2. Existing authenticated in-app Vercel project dashboard remains accessible. No production settings changes needed.

Provider baseline independently rechecked: `726e438` / `JA7bdBGhbZnpZjZGAT9uZr7MXJEm` is current READY production with highlander.today domain. Dashboard confirms pushing main triggers production.

Exact release npm ci passed (856 packages). Full dependency inventory remains the prior release baseline: 45 findings (9 moderate, 35 high, one developer critical); no dependency changes in this CSS/markup release. Isolated lint/typecheck/unit/build checks use localhost `highlander_today_test`, production NODE_ENV and no inference keys; primary build directory is untouched.

Exact release lint, standalone typecheck, 61 unit suites/317 tests, production build and ten Chromium compiled-CSS scenarios passed (40 rows, both card variants, five widths). Runtime audit rechecked: unchanged 11 findings (7 high, 4 moderate), matching the deployed baseline; dependency remediation remains separate broader local work.

Scoped one-file commit `1dd508e3283ab81a066868513fbddc024cd6add2` created on `codex/headline-link-layout`; whitespace passed. Production build completed under Next 15.5.26 with all 138 static pages.

Commit pushed to origin/main successfully. GitHub CI `38391687411` and Vercel production `Hx6y8DR6LQoPj46NMMCzjosAkfYj` in progress. Provider detail confirms exact SHA and Production environment, URL `highlander-today-juw0vmpeg-dsjrego-9197s-projects.vercel.app`; build is at lint/type checks. Primary main/index advanced to release with all 749 working files/deletions preserved byte-for-byte (receipt `/tmp/highlander-headline-primary-preservation.json`); unrelated changes remain unstaged.

Post-push local/origin-main identities match `1dd508e`; repository standards (74 entries) and scoped whitespace checks pass.

Provider dashboard confirms `Hx6y8DR6LQoPj46NMMCzjosAkfYj` READY, Production/Current Domains highlander.today and exact `1dd508e` source (2m15s build; displayed completion 2026-10-13 07:41 EDT). [CI run 38391687411](https://github.com/dsjrego/highlander-today/actions/runs/38391687411) passed. Live homepage loads the owner’s two More Headlines rows; geometry/smoke checks pending.

Live smoke at 11:41:48 UTC passed: home/login/local-life/process-health/providers200 (credentials/Google), Reporter307 to login, source API403, www308 to apex. Homepage HTML contains new truncation markup. Receipt: `~/.local/share/highlander-today/source-audits/2026-10-13/headline-layout-release-smoke.json`. Browser DOM measurements confirm both production headlines have 24px single-line titles, 48px text/thumbnail height, title/date bounds within thumbnails; long title clips, short title remains complete. No production writes or scheduling/authenticated-login checks invoked; no schema/environment/dependency/cron changes.

Live 375px mobile verification also passed: both title/date blocks remain within 48px thumbnails, titles stay 24px high, long title clips and short title fits; no horizontal page overflow. Final standards/whitespace and local/origin-main identity checks pass. Temporary browser viewport reset and verification tabs closed.

Managed release checkout archived successfully; recoverable attachment confirmed. Install/build outputs are reproducible from `1dd508e`; external verification receipts remain available.

## PAcast HTTP collector release — 2026-10-13

Owner authorized the recommended scoped HTTP fix and activation with “proceed.” Isolated six-file commit `de677df8e1843680d16cbaeb9c856ee4e9505492`, branch `codex/pacast-http-source`, based on current origin/main `1dd508e`. Honest PAcast-only identity, bounded fail-closed listings, stable production IDs and source-date recency; no dependencies, schema, cron, model calls or publication changes. Clean npm ci, lint, typecheck, 62 unit suites/327 tests, build (138 pages), disposable PostgreSQL tenant/dedupe/date checks passed. Final formatted-file focused rerun: 24 tests passed. Production operator collection while PAUSED succeeded with ten records; immediate repeat initially timed out, then two bounded retries succeeded with zero new/changed items. Other sources unchanged. Production receipt lives in the private source-audit directory. Provider baseline independently confirms `1dd508e` / `Hx6y8DR6LQoPj46NMMCzjosAkfYj` READY on highlander.today and main Git auto-deployment. Runtime audit rechecked under pinned Node: unchanged deployed baseline (11 findings: seven high/four moderate); dependency remediation remains separate owner work. Commit pushed to origin/main successfully. Primary main/index advanced with all 760 working files/deletions preserved byte-for-byte; receipt `/tmp/highlander-pacast-primary-preservation.json`. Provider dashboard confirms Vercel `4N6MY5xcpUhHKMiD7Amn8t2MYFM9` READY, Production/highlander.today, exact de677df SHA; URL `highlander-today-a7yn2t95l-dsjrego-9197s-projects.vercel.app`, 2m29s build at 13:29:45 EDT. [GitHub CI 38438770457](https://github.com/dsjrego/highlander-today/actions/runs/38438770457) passed. Live smoke at 17:30:05 UTC passed home/login/local-life/process-health/providers200, credentials/Google present, Reporter307 to login, source API403, www308 to apex. Receipt: private `pacast-http-release-smoke.json`. Guarded serializable activation completed at 17:30:36 UTC: PAcast ACTIVE/SERVER_FETCH/720 minutes; all other source rows unchanged. Registry: 15 total, 13 active, one paused, one archived. Private receipt `pacast-http-source-activated.json`. Production ingestion was exercised through the exact release collector as an authorized database operator; hosted authenticated collection and the next actual scheduled run remain unverified. Existing daily 10:15 UTC cron is unchanged; 720 minutes is eligibility, not a twice-daily trigger.

Independent read-only production transaction at 17:31:50 UTC confirmed ACTIVE/SERVER_FETCH/720 minutes, ten stored records, latest fetch SUCCESS, HTTP200/no source error and 13 active/one paused/one archived. Private receipt `pacast-http-source-independent-readback.json`. Final standards (75 entries) and whitespace passed; managed scoped worktree archived successfully with recoverable attachment confirmed. Local main and origin/main both match de677df; temporary verification tab closed. No schema/environment/schedule change.

## Purpose

This file is the single operator-facing reference for Highlander Today’s Vercel setup.

Use it for:

- production environment-variable setup
- auth configuration
- upload/storage configuration
- reporter scheduler / cron configuration
- deployment and redeploy steps
- production verification

If `README.md` and this file overlap, use this file for Vercel-specific operator work and use `README.md` for broader repo setup.

## Current Production Baseline

Current intended production assumptions:

- app hosting: `Vercel`
- production domain: `https://highlander.today`
- secondary public hostname: `https://www.highlander.today`
- DNS: `Cloudflare`
- uploads: `Cloudflare R2`
- production upload CDN/base URL: `https://cdn.highlander.today`
- active launch auth providers: `credentials` + `Google OAuth`
- Facebook OAuth: intentionally deferred
- reporter morning-desk scheduler: `Vercel Cron`

## Before You Start

Make sure you have:

- access to the correct Vercel account/team
- access to the correct Vercel project
- access to the production env vars area
- access to the Google Cloud project for OAuth
- access to Cloudflare / R2 if upload settings need to be changed

## Vercel Project Checklist

In Vercel, confirm:

1. The correct project is selected.
2. Production is connected to the correct repository and branch.
3. The production domain is `highlander.today`.
4. Any redeploy you expect to use is happening against the production deployment, not only a preview deployment.

## Production Environment Variables

These are the main variables Vercel production needs.

### Required For Auth

```env
NEXTAUTH_URL=https://highlander.today
NEXTAUTH_SECRET=<strong-random-secret>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

Rules:

- `NEXTAUTH_URL` must be exactly `https://highlander.today`
- `NEXTAUTH_SECRET` should be a strong random secret
- Google values must match the production Google OAuth app

### Required For Uploads

```env
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=highlander-today
R2_PUBLIC_URL=https://cdn.highlander.today
```

Rules:

- `R2_PUBLIC_URL` must be the final public asset base URL
- it should not be the private R2 API endpoint
- `R2_ACCOUNT_ID` is enough for the app to derive the S3-compatible endpoint automatically

### Recommended For Login Geolocation

```env
MAXMIND_ACCOUNT_ID=...
MAXMIND_LICENSE_KEY=...
```

If these are missing:

- login still works
- geolocation enrichment is skipped

### Required For Transactional Email

```env
BREVO_API_KEY=...
EMAIL_FROM=hello@highlander.today
EMAIL_FROM_NAME=Highlander Today
```

If these are missing:

- invitation and transactional sending will be disabled

### Required For Reporter Scheduler

```env
CRON_SECRET=<strong-random-secret>
REPORTER_SCHEDULER_TOKEN=<optional-secondary-secret>
```

Rules:

- `CRON_SECRET` is the important Vercel cron variable
- Vercel cron will automatically send `Authorization: Bearer <CRON_SECRET>`
- `REPORTER_SCHEDULER_TOKEN` is optional for non-Vercel or manual bearer-token calls

### Required For Reporter Analysis And Drafting

```env
OPENAI_API_KEY=...
REPORTER_MODEL_PROVIDER=openai
REPORTER_MODEL_NAME=gpt-6-luna
REPORTER_MODEL_REASONING_EFFORT=medium
REPORTER_MODEL_SOURCE_ANALYSIS=gpt-6-luna
REPORTER_MODEL_SOURCE_ANALYSIS_REASONING_EFFORT=medium
REPORTER_MODEL_ARTICLE_DRAFT=gpt-6-luna
REPORTER_MODEL_ARTICLE_DRAFT_REASONING_EFFORT=medium
REPORTER_MODEL_INTERVIEW=gpt-6-luna
REPORTER_MODEL_INTERVIEW_REASONING_EFFORT=medium
REPORTER_MODEL_FACT_EXTRACTION=gpt-6-luna
REPORTER_MODEL_FACT_EXTRACTION_REASONING_EFFORT=medium
REPORTER_MODEL_FOLLOW_UPS=gpt-6-luna
REPORTER_MODEL_FOLLOW_UPS_REASONING_EFFORT=medium
REPORTER_MODEL_CLASSIFICATION=gpt-6-luna
REPORTER_MODEL_CLASSIFICATION_REASONING_EFFORT=medium
REPORTER_MODEL_ESCALATION=gpt-6-luna
REPORTER_MODEL_ESCALATION_REASONING_EFFORT=medium
```

The owner-selected policy pins every OpenAI reporter task to `gpt-6-luna` with
`medium` reasoning, including sensitive evidence and bounded retries. Risk, task,
retry and policy metadata remain recorded. Stale per-task/global model or reasoning
settings cannot restore GPT-5.6 or change the approved reasoning level. Keep deployment
variables aligned for older deployment compatibility. Candidate ingestion, clustering,
scoring, validation, readiness, and triage remain deterministic.

## Step-By-Step: Add Or Update Vercel Environment Variables

1. Sign in to `https://vercel.com`.
2. Open the Highlander Today project.
3. Go to `Settings`.
4. Open `Environment Variables`.
5. Add or update each required variable.
6. Set them for `Production`.
7. Save the changes.
8. Redeploy production after saving.

Important:

- Vercel will not apply new env values to an already-running production deployment until you redeploy.

## Production Auth Setup

Highlander Today production auth currently uses:

- credentials login
- Google OAuth

### Required Vercel Auth Variables

```env
NEXTAUTH_URL=https://highlander.today
NEXTAUTH_SECRET=<strong-random-secret>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

### Google OAuth Production Settings

Use this redirect URI in Google Cloud:

- `https://highlander.today/api/auth/callback/google`

Recommended allowed origins / domains:

- `https://highlander.today`
- `https://www.highlander.today`

### Production Auth Operator Checklist

1. Confirm `NEXTAUTH_URL` is exactly `https://highlander.today`.
2. Confirm `NEXTAUTH_SECRET` is present.
3. Confirm the Google client ID and secret in Vercel match the intended production app.
4. In Google Cloud Console, confirm the production redirect URI is present.
5. Redeploy production.
6. Test credentials login on `https://highlander.today/login`.
7. Test Google login on `https://highlander.today/login`.

## Production Upload Setup (Cloudflare R2)

Production uploads are already designed to use Cloudflare R2.

### Required Upload Variables

```env
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=highlander-today
R2_PUBLIC_URL=https://cdn.highlander.today
```

### Fresh-Environment Operator Sequence

1. Create the R2 bucket, for example `highlander-today`.
2. Create an R2 API token with object read/write access scoped to that bucket.
3. Save the access key ID and secret.
4. Attach the public custom domain to the bucket.
5. Create the needed DNS record in Cloudflare.
6. Add the five upload variables to Vercel Production.
7. Redeploy production.
8. Test a production upload from a wired form.
9. Confirm the returned URL uses `R2_PUBLIC_URL` and not `/uploads/...`.

### Common Upload Failure

If production says:

- `Upload storage is not configured for production`

then at least one required R2 variable is missing or incorrect in Vercel.

## Reporter Scheduler / Vercel Cron

Highlander Today includes a Vercel cron configuration for the complete reporter morning-desk pipeline. One authenticated run fetches due public sources, refreshes durable story candidates, evaluates the daily coverage goal, creates a reporter run for the selected lead, and generates editor-reviewable analysis/article drafts when the source packet already clears the deterministic readiness gates.

### Current Scheduled Path

The scheduled route is:

```text
/api/admin/reporter/daily-coverage/run/highlander-today
```

### Current Schedule

The repo `vercel.json` currently schedules it:

- once per day at `10:15 UTC`

This daily cadence was chosen because Vercel Hobby plans only allow daily cron execution.

### Important Behavior

- Vercel cron invokes route handlers with `GET`
- the route is already coded to accept that
- the route uses `CRON_SECRET` bearer auth automatically

### Scheduler Setup Steps

1. Add `CRON_SECRET` to Vercel Production.
2. Optionally add `REPORTER_SCHEDULER_TOKEN` if you want a second manual bearer-token path.
3. Redeploy production so Vercel reads `vercel.json`.
4. In Vercel, open `Settings`.
5. Open `Cron Jobs`.
6. Confirm the cron job appears for `/api/admin/reporter/daily-coverage/run/highlander-today`.
7. After the first scheduled run, verify the morning decision and ranked candidates in `/admin/reporter` and the full source/candidate detail in `/admin/reporter/sources`.

### Manual Testing

You do not need to wait for the cron.

You can test the same runner manually:

- source fetching alone can still be tested with `Run Due Sources` in `/admin/reporter/sources`
- the complete morning pipeline can be tested by calling `/api/admin/reporter/daily-coverage/run/highlander-today` with bearer auth

### If The Cron Job Does Not Appear

Check these in order:

1. Was the updated code pushed to the production branch?
2. Did production deploy after the code landed?
3. Does `vercel.json` exist in the repo root?
4. Are you looking at the correct Vercel project?
5. Are you looking at the production project settings, not only a preview deployment?

## Deployment Commands And Preflight

Use the repo-side env check before production deployment work:

```bash
npm run deploy:check-env -- --mode production --env-file .env
```

This checks:

- `NEXTAUTH_SECRET`
- `NEXTAUTH_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- MaxMind presence
- R2 presence
- email presence
- `CRON_SECRET`
- `REPORTER_SCHEDULER_TOKEN`

### Main Verification Commands

Before or around deployment, the main verification sequence is:

```bash
npm run lint
npm run test:unit
npm run typecheck
npm run build
```

## Step-By-Step: Redeploy On Vercel

1. Push the intended code to the production branch.
2. Sign in to Vercel.
3. Open the Highlander Today project.
4. Open `Deployments`.
5. Find the latest production deployment.
6. Use the deployment menu.
7. Click `Redeploy`.
8. Wait for the deployment to finish.
9. Verify the deployment status is successful.

Use this after:

- changing env vars
- changing `vercel.json`
- changing auth setup
- changing upload/storage settings

## Production Smoke Test Checklist

After deployment, verify these:

### Site / Domain

- `https://highlander.today` loads
- `https://www.highlander.today` resolves correctly if expected

### Auth

- credentials login works
- Google login works
- no callback URL mismatch appears

### Uploads

- upload a test image from a wired form
- confirm the returned URL uses the CDN/R2 public host

### Reporter Scheduler

- confirm cron appears in Vercel settings
- manually test `Run Due Sources` in `/admin/reporter/sources`
- after the scheduled run, confirm source health / fetch records update

### Email

- if applicable, verify any protected email test route or live invitation flow

## Database / Production Schema Reminder

Deploying application code does not apply or verify schema history. Use reviewed committed migrations through `npm run db:migrate:deploy`, following [database operations](database.md) and [baseline instructions](../../prisma/migrations/README.md). Inspect migration state/drift and backup/restore readiness before a production change. `db:push` is limited to disposable local prototyping.

Select Node 22 for the hosted runtime and confirm the provider's effective version during release; local/CI/container verification uses `.nvmrc` (22.23.2). No hosted runtime setting was changed by the organization work.

## Known Deferred / Non-Launch Items

These should stay visible:

- Facebook OAuth remains intentionally deferred
- reporter scheduling is a bounded one-pass morning pipeline, not a durable background queue; failed runs remain visible through the cron response and reporter source/decision state
- broader production hardening such as multi-instance persistent rate limiting is still a future concern

## Troubleshooting Quick Reference

### Auth failure after deploy

Check:

- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- Google redirect URI
- whether production was redeployed after env changes

### Upload failure after deploy

Check:

- all `R2_*` vars
- `R2_PUBLIC_URL`
- whether production was redeployed after env changes

### Cron appears but route does not work

Check:

- `CRON_SECRET`
- route path in `vercel.json`
- production deploy completed successfully
- `/admin/reporter/sources` shows fetch history or errors

### Cron does not appear at all

Check:

- code with `vercel.json` actually reached production
- the deploy happened after that code landed
- you are viewing the correct Vercel project

## File Maintenance Rule

Keep this file focused on Vercel operator setup.

When Vercel-facing requirements change:

- update [VERCEL.md](VERCEL.md)
- update `.env.example` if env vars changed
- update `scripts/check-deployment-env.ts` if the env validation contract changed
- update `README.md` only when the general repo-facing setup story also changes


## Scoped feed-access release — 2026-10-11

Production alias verified READY on `dpl_7fNtNjkoQ6nLGbuyAGY9k6ag7cCQ`: deployed base `80fad913a001de48af8d8ae8c8ddc7a15a479a54` plus only the one-line public IPv4-range correction. No broader dirty-worktree changes were uploaded. [Source audit](../reviews/2026-10-11-news-source-audit.md#pennsylvanianational-expansion--authorized-2026-10-11) contains source/build/smoke evidence and limitations. This supersedes the model-settings-only deployment as the live application artifact; approved model environment settings were not changed.

CLI 60.1.3 `vercel curl` forwards a trailing `--cwd` to system curl, which rejects it. For protected-deployment smoke checks, set the actual process/subprocess working directory to the linked project and use `vercel curl /api/health --deployment <deployment-url> -- --silent --output /dev/null --write-out '%{http_code}'`. Let the CLI handle protection bypass; never expose bypass credentials in arguments or logs. Verified pre-promotion health/public responses 200 and source-management denial 403.

## Shared admin header release — 2026-10-12

**Completed:** owner-authorized commit, push and production deployment. Main and origin/main both resolve to `c68f621b7ff9451511a6fadd0a49ba5e588b9195`. Header commit `0c8f44e` follows `2b86eb6`, which records the already-deployed one-line public IPv4 correction. Final commit `c68f621` changes only CI timezone/runtime configuration. Broader uncommitted code, dependency, security and documentation-migration work was preserved and excluded; original-layout documentation was staged separately from the local migration. No schema, production environment, editorial or publication changes were made.

**Production evidence:** Git integration automatically deployed the pushed commits; no duplicate CLI deployment was submitted. Final deployment `dpl_C7rGaDq1NRhUy6FHBAzy7ezMiUSQ` is READY (2m17s build), URL `https://highlander-today-con9w57e9-dsjrego-9197s-projects.vercel.app`. Independent `vercel inspect https://highlander.today` confirms the live alias and `www.highlander.today` point to this artifact. Final `/`, `/login`, `/api/health` responses are 200; unauthenticated `/admin/reporter` redirects to login and monitored-source API returns 403. Public CSS contains the shared header row, muted weight-500 title and compact mobile search. Earlier `/about` smoke also passed. Pre-release rollback artifact is `dpl_7fNtNjkoQ6nLGbuyAGY9k6ag7cCQ` (`https://highlander-today-ndolkcyln-dsjrego-9197s-projects.vercel.app`). Production authenticated header interaction was not tested: this chat exposes no signed-in Highlander browser tab/Chrome session, and no production session was fabricated.

**Verification:** a clean managed `admin-header-release` checkout passed `npm ci`, lint, typecheck, 48 unit suites/188 tests, and a production build (Next 15.5.26). The local browser harness tested that clean server at 1280/390px: Reporter/Articles/Events title/search alignment, muted weight/color, no overflow, keyboard route selection, focus trap/Escape/restore, palette accessibility, and legacy content-approval search. Final [GitHub CI run 38233275392](https://github.com/dsjrego/highlander-today/actions/runs/38233275392) passed. Initial run 38232916273 failed seven timezone-dependent assertions across five event/browser-collector suites because the hosted runner used UTC while fixtures expect America/New_York. The narrow CI follow-up sets TZ before Node starts and reads `.nvmrc` instead of Node 18.

**Environment and access:** shell defaults were Node 23.7.0/npm 6.14.18; initial clean install failed before checks. Explicitly prepend installed `.nvm/versions/node/v22.23.2/bin` to PATH in a non-login shell (npm 10.9.8), without modifying the lockfile. Vercel project API confirms GitHub `dsjrego/highlander-today`, production branch main, Next.js, default build/install commands and project Node 24.x; successful remote build is separate from local Node 22 evidence. `vercel.json` is already tracked despite an ignore match and retains the existing `15 10 * * *` daily-coverage cron. `.vercel/project.json` remains ignored; no env files were copied. CLI 63.1.2 authenticates via the existing credential location documented in the database runbook. GitHub connector needs reauthentication; Git HTTPS and API access through the existing Git credential helper worked with credentials held in memory, never printed. For job logs, follow the GitHub redirect to the signed blob URL without forwarding Authorization or printing that URL.

**Residual scope:** the unchanged deployed-base lockfile has 11 runtime-classified audit findings (7 high/4 moderate, including Next/Sharp and build tools classified as production dependencies). The broader patched local tree's prior zero-runtime audit does not certify this scoped release. Dependency hardening remains separate. No scheduled reporter execution, Google/credential login completion or production write flow was forced. The clean release worktree was archived after verification (recoverable attachment confirmed); the primary dirty worktree retains all earlier edits. Final local repository-standards and whitespace checks passed.

## Reporter submenu release — 2026-10-12

Owner authorized commit, push and deploy. Scope: nested Reporter sidebar links and removal of the two header buttons; preserve unrelated dirty worktree changes. Local typecheck/lint/standards/build, parent-reordering unit regression and isolated PostgreSQL/Chromium navigation passed. Scoped commit `7914eca` created, including the parent-reordering regression; broader edits excluded. Pushed main successfully. Git integration deployment `dpl_B2y4XdSEmCD9xUR2HWqfVAs1VpB8` is READY (2m20s); [CI run 38235717517](https://github.com/dsjrego/highlander-today/actions/runs/38235717517) passed. Clean checkout installation/lint and all 49 unit suites/189 tests passed; Clean build compiled and generated pages; absent DATABASE_URL produced handled category-query warnings in the environment-free checkout. Browser runtime will use the isolated test database. Clean build completed successfully; Scoped browser regression passed against that exact clean release: header buttons absent, both destinations reached, child active state and collapsed navigation verified. Live /, /login and /api/health return 200; unauthenticated Reporter redirects to login and source API denies access (403). Live CSS includes the submenu rules. Deployment aliases include highlander.today/www.highlander.today. Authenticated production interaction remains unverified; no production session fabricated.

Independent alias inspection confirms production points to this deployment. Clean release worktree archived after verification; primary worktree changes preserved. Previous header deployment remains the rollback artifact.

## Reporter labels release — 2026-10-12

Owner authorized commit, push and deploy of the completed desk-link removal and Assigned Stories section title. Default reporter assignment awaits clarification of AI versus human identity; no assignment or data changes included. Existing unrelated changes preserved. Targeted ESLint, standards and whitespace checks previously passed. Commit `c0bdc33a509c140586b985a6e0ae9b19b1648cb7` pushed; CI run `38237447893` and deployment `dpl_8cpKXHC8WmUkjotL2sJMn4KJjqcW` READY (2m24s); live highlander.today/www aliases verified. Public home/login/health return 200, Reporter redirects to login and source API returns 403. [CI run 38237447893](https://github.com/dsjrego/highlander-today/actions/runs/38237447893) passed. Authenticated production UI was not tested; release source diff confirms the label/link changes. This is a two-text/deletion-only UI release; no new test added.

## Reporter tabs release — 2026-10-12

Owner authorized commit, push and deployment of the four-tab page with persistent Morning Reporter Desk. Local typecheck/lint/standards, isolated build and Chromium/PostgreSQL regression passed (default/order, keyboard, reload, legacy run filters, mobile no overflow, scoped accessibility). Primary build collided with a running dev server; verification moved to a temporary copy without stopping that server. Broader user edits remain excluded; no assignment/schema/environment changes. Scoped commit `10ce986` pushed. CI run `38239416546` and deployment `dpl_HacQhiR1qi48f4j77P93j4LtQGAJ` in progress. Committed-source verification uses a git-archive copy and existing local node_modules; hosted CI/build independently verify the committed lockfile. Committed-source build passed; scoped Chromium/PostgreSQL browser regression passed against committed source. Production deployment READY (2m15s); live home/login/health 200, Reporter redirects to login, source API403. Authenticated production tab interaction remains unverified. [CI run 38239416546](https://github.com/dsjrego/highlander-today/actions/runs/38239416546) passed.

Independent alias inspection confirms highlander.today/www point to this artifact. Browser harness/tests remain in the broader local worktree; release includes only the page, tab component and root guideline note. Previous labels deployment is the rollback artifact.

## Reporter simplified publishing release — 2026-10-12

Owner authorized commit, push and deployment. Scope: explicit story assignment, one Prepare Draft action, plain status labels, and one Review & Publish page. Human editorial approval, tenant/role checks, source provenance, unresolved-issue and interview safeguards remain enforced. No schema/environment/cron changes. Local verification: 259 unit tests, 12 production-browser cases and build passed; inference was stubbed while database writes/publication used the disposable test database. Final contributor link adjustment subsequently passed typecheck/lint. Exact staged release installed from the committed lock using npm ci in an external temporary directory; 51 unit suites/209 tests passed. Full local-tree results above include unrelated work and are separate evidence. Exact staged release lint and production build passed; current canonical documentation standards passed. The unchanged committed dependency baseline still reports 11 runtime-classified audit findings (7 high, 4 moderate), matching the preceding release; broader local dependency fixes remain excluded. Exact staged production build passed all five new workflow browser cases (11.7s): assignment, short form, concurrent assignment/publication, tenant/role rejection, and explicit issue correction. AI draft HTTP response was stubbed with real test-database persistence; no paid inference or production publication performed. Committed and pushed `7597aa0` to `main`; Vercel Git integration deployment `dpl_HStgxgAZpDsnybbtqtjmYtj4GVex` READY (2m47s build); GitHub CI run `38244467588` passed (lint, unit, typecheck, production build). Rollback reference: prior production `10ce986`, deployment `dpl_HacQhiR1qi48f4j77P93j4LtQGAJ`. Preserve unrelated hardening/documentation work.

Live alias independently verified: highlander.today and www.highlander.today point to the release. Home, login and health return 200; unauthenticated Reporter redirects to login; `/api/admin/reporter/monitored-sources` returns 403. An initial smoke used nonexistent `/api/admin/reporter/sources` (404); corrected to the actual monitored-sources route. Authenticated production workflow and live paid inference remain untested; isolated browser/database checks establish the write workflow. No production story was generated or published.


## Reporter research release — 2026-10-12

Owner-authorized commit, push and deploy completed for `31b76de95781183814ab9e0800a734dade8647c2`. Scope: automatic public article/citation retrieval, primary/independent evidence search, passage-grounded claim checking before manual/daily drafting, bounded revision and incomplete-reporting conversion/publication guards. GPT-6 Luna/medium and human publication approval retained. No schema/environment/cron changes. Unrelated local hardening and documentation migration excluded; all 737 existing working files/deletions were preserved byte-for-byte when primary main/index advanced.

Exact release: clean npm ci, lint, standalone typecheck, 57 unit suites/250 tests, production build (Next 15.5.26) and five existing Reporter PostgreSQL/Chromium workflow cases passed. Generation HTTP was stubbed in browser checks; real review/publication writes used only the disposable local test database. New research prompts appear in both manual/scheduled function traces. Earlier public live-model trials separately confirmed research and a four-paragraph grounded brief. [GitHub CI run 38252987604](https://github.com/dsjrego/highlander-today/actions/runs/38252987604) passed.

Production Git deployment `dpl_8B9EdVuJMnWE5YewY4PV1V7iQwKt` READY (2m34s), URL `https://highlander-today-9xv41jcd9-dsjrego-9197s-projects.vercel.app`. Independent alias inspection confirms highlander.today/www. Live smoke 13:09 UTC: home/login/local-life/health 200; credentials/google providers present; Reporter login redirect; monitored-source and cron APIs 403; unauthenticated draft POST 401; www redirects to apex. Enabled daily cron retains `15 10 * * *`, correct path, now bound to this deployment. Latest prior desk decision/fetch are 10:57 UTC today, before this release; no new scheduled run or production story generation/publication was invoked. Authenticated production research/login completion remain unverified. Original unpublished production draft unchanged.

Operational finding: delayed Git dispatch prompted one direct CLI attempt, `dpl_3ULo8UjWRvjCJb3V6srxSrBc6f7v`, BLOCKED with `TEAM_ACCESS_REQUIRED`/isVerified false. CLI incorrectly printed “ready”; provider state governs. No access settings changed. Existing Git integration separately deployed the exact commit successfully. Rollback artifact: `dpl_BLq1wCAybuKZMk6FZhz4ihzxSkUs`, SHA `cbfd926`.

Runtime audit retains the deployed baseline’s 11 findings (7 high/4 moderate); full audit has 45 including one developer-tool critical. Direct htmlparser2 10.1.0 was already transitive, with no advisory; unrelated package upgrades remain separate. Research supports HTML/plain text, eight attempts, one follow-up, 150-second budget; PDF/interactive evidence/contact remain outside scope. Detailed [research evidence](../reviews/2026-10-11-news-source-audit.md#incomplete-reporting-in-unpublished-measles-draft--2026-10-12).

Release checkout archived after verification (recoverable attachment confirmed). Final repository standards/whitespace checks passed; local/remote main all match `31b76de`. Unrelated primary worktree edits remain preserved. Health is process-only; database access was verified separately through the read-only audit.


## Reporter review actions release — 2026-10-12

Owner-authorized commit `5d51299d7213668be375c6c928ffe4104352e2cd` pushed to main. Footer: Cancel → Re-Run → Save → Publish. Forced Re-Run bypasses retrieval/assessment caches, uses current reporting/writing, refreshes editor/sources/notes and preserves category. Prior drafts/saved article retained until explicit Save/Publish; failures preserve edits. Role/tenant/review/publication checks retained. No schema/environment/cron/dependency changes. Scoped 12-file release excludes broader local work; 737 working files/deletions preserved byte-for-byte when primary main/index advanced.

Exact release: clean npm ci, lint, standalone typecheck, 57 unit suites/252 tests, production build (Next 15.5.26), and eight PostgreSQL/Chromium browser cases passed (17.7s). Generation HTTP stubbed; writes restricted to disposable localhost test database. Runtime audit retains baseline 11 findings (7 high/4 moderate). Broader local 291-test result is separate evidence. Production deployment `dpl_2MySn8QGjMZvxTWciiwzTWm96eeq` READY (2m24s provider build), URL `https://highlander-today-dcnwv4yor-dsjrego-9197s-projects.vercel.app`; independent alias API verifies highlander.today/www both point to this artifact. [CI run 38276745293](https://github.com/dsjrego/highlander-today/actions/runs/38276745293) passed. Live smoke 16:23:55 UTC: home/login/local-life/process-health 200, credentials/google providers present, Reporter login redirect, source-management/registered-cron API403 and draft POST401. Cron retains its daily `15 10 * * *` definition bound to this deployment; registration is not evidence of a new scheduled run. An initial nonexistent cron smoke path returned 404 and was corrected. Authenticated production review/paid generation remain untested; exact-release disposable-database browser checks establish the interaction separately. Private receipt: `~/.local/share/highlander-today/source-audits/2026-10-12/review-release-smoke.json`. Rollback: `31b76de`, deployment `dpl_8B9EdVuJMnWE5YewY4PV1V7iQwKt`. No production story generation/publication invoked.

Final review-release repository standards (73 catalog entries), whitespace and local/origin-main identity checks passed; both refs match `5d51299`. Release checkout archived after verification (recoverable attachment confirmed); its clean install/build outputs are reproducible.


## Reporter article images release — 2026-10-12

Owner-authorized eight-file commit `cd3040db1eecfbf614a53e4b46ee0cf9e6d838f2` pushed to main. Scope: Reporter featured-image upload/preview/removal, caption/photo credit, guarded Save/Publish persistence, upload pending state, and shared uploader accessibility. Existing inline uploads retained. Re-Run retains featured image/caption. No schema/environment/cron/dependency changes. Unrelated local work excluded; all 737 primary working files/deletions preserved byte-for-byte on main/index advancement.

Exact release: clean npm ci, lint, standalone typecheck, 57 unit suites/259 tests, production build (Next 15.5.26) and nine PostgreSQL/Chromium workflow cases passed (26.7s), including image retention/save/reload/removal/failure and accessibility/mobile checks. Upload/generation HTTP stubbed; database writes disposable-local only. Production required upload environment names verified present without credential values; this does not certify live storage writes. Runtime audit retains baseline 11 findings (7 high/4 moderate). Broader local 298-test result is separate evidence.

Deployment `dpl_9EzsoarNVKatdZu5ANDa2tVusftV` / `https://highlander-today-bb03pmns8-dsjrego-9197s-projects.vercel.app` READY (1m42s provider build); independent alias API verifies highlander.today/www point to this exact artifact. Live 17:41:38 UTC checks passed: public/login/local-life/process-health 200, credentials/google providers present, Reporter login redirect, source/cron API403 and draft POST401. Cron definition retains `15 10 * * *` bound to this deployment; no scheduled run invoked. [CI run 38285633204](https://github.com/dsjrego/highlander-today/actions/runs/38285633204) passed. Rollback: `5d51299`, deployment `dpl_2MySn8QGjMZvxTWciiwzTWm96eeq`. No production uploads, article generation or publication invoked.

Final smoke 17:42:06 UTC additionally confirms `/api/upload` and Reporter editorial POST return 401 unauthenticated. Private receipt: `~/.local/share/highlander-today/source-audits/2026-10-12/images-release-smoke.json`. Health is process-only. Authenticated production review/storage writes were not exercised; disposable-database browser checks establish the interaction separately.

Final standards (73 catalog entries), whitespace and local/origin-main identity checks passed for `cd3040d`. Release checkout archived after verification (recoverable attachment confirmed); ignored install/build outputs are reproducible.

Archive release completion — 2026-10-12: 6a0975120bf1ae32f93a7dd96c3ddcee961183d6 is the current READY production deployment per authenticated Vercel dashboard, deployment BiCcQCDpQhJnUthADjGpUw3mGyuL, highlander-today-ozszd7n68-dsjrego-9197s-projects.vercel.app, serving highlander.today. CI 38289415748 succeeded. Live smoke at 18:23:25 UTC passed: home/login/local-life/health/providers 200 (credentials/Google), Reporter 307 to login, monitored sources and registered cron route 403, unauthenticated archive PATCH/upload/editorial/draft POST 401. Receipt: ~/.local/share/highlander-today/source-audits/2026-10-12/archive-release-smoke.json. No production story was archived. Health is process-only; authenticated archive behavior verified locally against real disposable PostgreSQL. Cron registration/actual scheduled execution were not reverified in this browser-only provider check. CLI access/refresh credentials remain invalid independently of the working dashboard session. Rollback cd3040d; all 739 working files/deletions preserved on primary ref advancement.


## Reporter evidence and structured drafting repair — 2026-10-12

Owner-authorized commits `47dd8a2` and `71227de` repair malformed supporting quotes, prioritize relevant story evidence and reserve primary/follow-up capacity, omit only unsupported incidental details, reject failed caches, preserve central claims/attribution, and require strict structured draft output with incomplete/refusal rejection. Fixed GPT-6 Luna/medium and human publication remain intact. No schema/dependency/environment/cron changes. All 741 primary working files/deletions were preserved byte-for-byte while main/index advanced; unrelated work is excluded.

Exact final source: lint, 283 unit tests, production build/type checks and ten PostgreSQL/Chromium workflow cases pass. Initial browser rerun encountered stale disposable Next category data; preserving/removing only the verification fetch cache produced an unchanged ten-case pass in 22.3s. Inference is stubbed in browser checks; the affected production story separately completed a real backend replay with three relevant documents and zero draft issues, remaining unpublished. [Detailed evidence](../reviews/2026-10-11-news-source-audit.md#rollins-grazing-story-passage-check-investigation--2026-10-12).

Initial `47dd8a2` deployed READY on `E91Ks9oJi2e9ZcZqmEVRTMHLXgj4` (2m25s) and CI `38319894366` passed. Final `71227de2b0ea1b9b01da34b720271792296b9a20` deployed READY on `A2RL9F36k3D2i22vLqRQX7x82u8t` / `highlander-today-cluy0qyfn-dsjrego-9197s-projects.vercel.app`; authenticated provider dashboard confirms highlander.today alias (2m28s provider build, 19:16 EDT). [CI run 38321060441](https://github.com/dsjrego/highlander-today/actions/runs/38321060441) passed. Live 23:17 UTC checks passed: home/login/local-life/process-health/providers 200 (credentials/Google), Reporter login redirect, source/cron API403, unauthenticated draft POST401. Receipt: `~/.local/share/highlander-today/source-audits/2026-10-12/evidence-release-smoke.json`. Authenticated production UI/login completion and scheduled reporting were not exercised; real authorized backend inference separately repaired the story without publication. Rollback reference is the initial repair `47dd8a2`; preceding application release is `6a09751`. Existing dependency-audit baseline is unchanged.
