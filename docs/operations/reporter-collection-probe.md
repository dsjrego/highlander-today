# Collection method experiment

> **Status:** experimental runbook; not a production collector. **Updated:** 2026-10-13. **Owner:** project maintainer.

## Purpose and scope

Owner approved testing a container-hosted collection worker before committing to the production architecture. Use **Collection Method** (HTTP or browser) independently of **Worker Host** (local, Docker-local, AWS). The experiment compares three acquisition variants: the existing production HTTP request header, curl's default request, and sandbox-required headless Chromium. Curl is an HTTP transport variant, not a third adopted product collection method.

The probe has three fixed public targets: PAcast (blocked-header case), Penn Highlands (working RSS control), and Cambria Heights (CDATA RSS control). It uses the same experiment parser for every method so extraction changes do not explain differences between transports. It requires no database, tenant, ingestion token or AI credentials. It cannot ingest, create candidates/drafts, publish, update source settings or install a recurring schedule. Existing production `SERVER_FETCH` / `LOCAL_BROWSER` values and UI labels remain unchanged until a separately tested production change.

## Local test

Use Node from `.nvmrc`, existing repo dependencies, curl and the installed Playwright Chromium browser:

```sh
npm run reporter:probe-collection -- --host-label=local
# A narrower test:
npm run reporter:probe-collection -- --sources=pacast --methods=http,curl,browser --host-label=local
```

Each invocation writes a new timestamped directory under ignored `.tmp/collection-probes/`: `report.json`, a script-free reviewable `report.html`, bounded response bodies as `.body.txt`, diagnostic text on failures, and a PAcast browser screenshot. Reports separate access failure, runtime error, zero extracted records and dated-record success. Listed advisory/media dates are explicitly labeled; no event completion, article origin or verification is inferred from a listing. Feed records are leads; retrieve underlying evidence before drafting.

Only the three source names above are accepted; arbitrary URLs and credentials in URLs are not supported. Each acquisition has a 25-second request deadline and 2 MB capture limit. Curl/browser addresses are checked and pinned to public IPv4. Browser requests are same-host HTTPS GET-only, limited to 60 requests, with service workers, WebSockets, third-party requests, media/images/fonts and downloads blocked. The browser receives a reduced environment and launches with its sandbox required. Captured public content is escaped in the report and its CSP prevents script execution.

## Docker-local test

The image copies only the experiment, shared public-network guard and separately locked experimental dependencies. It contains no application environment files, database client or production credentials. It pins Node 22.23.2 and Playwright 1.60.0.

```sh
docker build -f experiments/collection-probe/Dockerfile -t highlander-collection-probe:pilot .
mkdir -p .tmp/collection-probes/docker
chmod 700 .tmp/collection-probes/docker
docker run --rm --init --read-only --cap-drop ALL \
  --security-opt no-new-privileges \
  --security-opt "seccomp=$(pwd)/experiments/collection-probe/chromium-seccomp.json" \
  --shm-size=256m --memory=1g --cpus=1 \
  --user "$(id -u):$(id -g)" --env HOME=/tmp \
  --tmpfs /tmp:rw,nosuid,nodev,size=256m,mode=1777 \
  --mount "type=bind,source=$(pwd)/.tmp/collection-probes/docker,target=/output" \
  highlander-collection-probe:pilot --host-label=docker-local --output=/output
```

The seccomp profile comes from [Playwright v1.60.0](https://github.com/microsoft/playwright/blob/v1.60.0/utils/docker/seccomp_profile.json), with `chroot` added to its namespace-setup allowance. Chromium needs that syscall within its user namespace; kernel capability checks still apply. This was verified with a non-root user, all host capabilities dropped and no-new-privileges. Do not substitute privileged mode or disable the browser sandbox to make a test pass. [Playwright's container guidance](https://playwright.dev/docs/docker) explains browser isolation requirements.

## Disposable AWS test

Review the helper first. `--help` and omission of `--run` do not provision anything:

```sh
node experiments/collection-probe/aws-pilot.mjs --help
node experiments/collection-probe/aws-pilot.mjs --run --account=YOUR_12_DIGIT_ACCOUNT --region=us-east-2
```

Use the approved operator CLI credential path; never inject AWS or application credentials into the image. The helper verifies the explicitly supplied account, requires an existing default VPC/public subnet and a locally built image, creates uniquely named trial resources, pushes the image, launches exactly one 0.5-vCPU/1-GB Fargate task, saves its report/CloudWatch/task receipts locally and removes trial resources in `finally`. The execution role can only pull its image and write its own logs; there is no application task role, inbound access, NAT gateway, application secret, service or recurring schedule. The network group permits outbound IPv4 HTTPS only. Runtime is bounded to ten minutes plus startup/cleanup; task stop is checked during cleanup. AWS task/image/log/network usage incurs charges during the trial.

Receipts live under `.tmp/collection-probes/highlander-probe-<id>/`. `receipt.json` is updated as each resource is created and cleaned up. Verify every `cleanup[].removed` value before calling the trial finished. If the operator process is interrupted, recover those exact trial resource IDs from the receipt and stop the task/remove only those resources. Do not delete an existing VPC/subnet. Failed cleanup is surfaced with a nonzero exit; do not silently leave temporary infrastructure running.

This test deliberately keeps Chromium sandbox requirements. Fargate does not expose the custom Docker seccomp setting used locally, so browser runtime compatibility is itself a trial result. A browser startup failure does not mean a source denied access. A local Docker success does not prove AWS networking works. A header-dependent 403 does not prove residential-IP blocking. Test before selecting EC2, Fargate or another worker runtime.

## Evidence and decision gate

Owner-authorized next slice (2026-10-13, “proceed”): verify PAcast with the application’s actual Node HTTP client using an accurate request identity, since AWS curl success alone does not prove that client works. If access succeeds, implement bounded source-specific advisory/media extraction and regression coverage, verify dated records through real tenant-bound ingestion and deduplication, then activate PAcast’s existing cadence after the checks pass. If the actual client remains blocked, use the reusable probe to validate a suitable sandboxed browser host before committing to browser infrastructure. No broad worker service or automatic 403 fallback is needed for this first slice.

2026-10-13 local and Docker-local live results:

| Source | Production-header HTTP | curl | Sandboxed browser |
| --- | --- | --- | --- |
| PAcast | HTTP 403; zero records | HTTP 200; ten dated records | HTTP 200; ten dated records |
| Penn Highlands | HTTP 200; five records | HTTP 200; five records | HTTP 200; five records |
| Cambria Heights | HTTP 200; ten records | HTTP 200; ten records | HTTP 200; ten records |

The initial Docker browser launch failed at namespace `chroot`; the narrowed seccomp adaptation repaired it. The experiment's XML parser handles CDATA; the existing production feed parser is not changed by this work. Unit coverage checks CDATA/entities, source-bound URLs, invalid dates, advisory/media distinction, deduplication/limits, challenge/403 classifications and report escaping. Initial full suite: 71 suites/360 tests passed; focused final parser checks: four tests passed. Final typecheck, application/script lint and repository standards passed (75 catalog entries). Docker HTML report was rendered in Chromium and visually reviewed at 1280 px: nine comparison rows, readable links/dates and no horizontal page overflow. AWS receipts are recorded as they complete.

Before production development, confirm AWS access and runtime isolation, dated non-navigation records, control-feed agreement, failure visibility and complete cleanup. Then decide whether a direct HTTP/header correction suffices for each source or a browser is required. Recommendation following the owner’s sandbox question (2026-10-13): try bounded HTTP collection first for feeds and simple HTML; use an isolated, sandboxed browser for JavaScript/browser-dependent sources. PAcast already succeeds through AWS curl, so browser execution is not yet necessary for it. The tested Fargate setup failed its sandbox requirement; choose a browser host only after that runtime passes the same probe. This is a recommendation, not an adopted hosting decision or authorization for full deployment. The later production slice needs authenticated tenant-bound ingestion, worker availability/leases, retries/backoff, scheduling, source-specific adapters and visible health. Those are deliberately outside this proof of concept.

See [source audit](../reviews/2026-10-11-news-source-audit.md#pacast-addition--2026-10-13), [browser-worker operating context](database.md#institutional-browser-source-trial--2026-10-11), [ECS standalone tasks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/standalone-tasks.html) and [scheduled ECS tasks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/tasks-scheduled-eventbridge-scheduler.html).

AWS trial `highlander-probe-046c1369` completed on 2026-10-13: PAcast HTTP 403, curl HTTP 200/ten dated records; Penn Highlands HTTP/curl five records; Cambria Heights HTTP/curl ten records. All three Fargate browser launches failed before navigation (sandbox namespace/runtime restriction), so no AWS-browser source-access claim is supported. The locally sandboxed Docker browser passes on all three sources. This is evidence to favor a bounded HTTP correction for PAcast before a full browser service; preserve browser host flexibility for sources that truly need it. The trial helper reports all seven cleanup actions successful. Independent AWS queries confirm no ECS clusters in the trial region and no matching trial security group or log group; independent role/repository checks also confirm absence (`independent-cleanup.json`). Saved task, image digest, CloudWatch, structured report and cleanup receipts are in `.tmp/collection-probes/highlander-probe-046c1369/`.

Mobile QA caught page overflow from a long browser diagnostic URL; repaired long-text wrapping and keyboard-accessible table scrolling. Further visual review found narrow table cells breaking labels; a minimum table width preserves legibility with contained horizontal scrolling. Final 390 px render confirms readable table labels, contained horizontal table scrolling and no page overflow.

Final verification: the four focused tests, typecheck, application/script lint, standards (75 entries), whitespace check and desktop/mobile report review passed. Rebuilt reusable local image: `sha256:04668ff6ba73a8b6419c15fd03a14df764c3085539f3220f17f3f4e50391534f`. The AWS trial image digest is preserved in its `image-receipt.json`; only report legend/wrapping/table accessibility changed after that trial, not acquisition or extraction. Production registry, routes, scheduler, parser and publication remain unchanged.

## PAcast production HTTP slice — 2026-10-13

Owner authorized the recommended bounded HTTP fix and activation with “proceed.” Scoped six-file commit `de677df8e1843680d16cbaeb9c856ee4e9505492` was pushed to main from the managed `pacast-http-source/highlander-today` checkout, based on `1dd508e`. Vercel deployment and CI passed; PAcast activated at 17:30:36 UTC on its existing SERVER_FETCH lane. No broad AWS/browser service is authorized by this slice.

Actual Node HTTP access passed with `HighlanderToday-Reporter/1.0 (+https://highlander.today)`: ten validated records using both the primary DNS-pinned client and exact release client. Specialization applies only to the canonical HTTPS PAcast homepage in HTML mode. Other request identities and parsers remain unchanged. The adapter fails closed on markup drift, caps validated records at twelve, and deduplicates advisory→media transitions by production ID. Listing date/location remain provenance metadata; publishedAt and contentText remain null, and underlying document evidence is required before drafting. Candidate activity uses the stable listing date rather than refreshed lastSeenAt.

Clean npm ci, lint, typecheck, 62 unit suites/327 tests and production build (Next 15.5.26; 138 pages) passed. Final formatted-file rerun: 24 focused tests passed. Disposable localhost:5433 `highlander_today_test` verified repeat dedupe (0 new/0 changed), advisory→media (0 new/1 changed), two-tenant isolation, old-listing recency and fixture cleanup. Credentials were derived from local configuration without printing or loading inference keys. Runtime audit remains the deployed baseline (11: seven high/four moderate); full inventory 45 (9 moderate/35 high/one developer critical), with no dependency changes. Standards (75 entries) and whitespace passed.

Production operator collection used the registered PAUSED source only. First collection succeeded at 17:24:28 UTC with ten records; its immediate repeat hit the existing 20-second network timeout. Two later collections at 17:25 UTC both succeeded with HTTP200/ten items and zero new/changed records. Every row preserves date/location, null publication/body, retrieval timestamp and canonical PAcast link. All other source records were unchanged. No candidate generation, model call, drafting or publication occurred. The timeout is retained as evidence; no timeout expansion or new retry policy was added.

Receipts: `.tmp/pacast-http-fix/header-probe.json`, `exact-release-header-probe.json`, `persistence.json`, and private `~/.local/share/highlander-today/source-audits/2026-10-13/pacast-http-production-verified.json`. Private verification scripts are in `.tmp/pacast-http-fix/`. Source routing uses `executionLane`; ingestion tenant ownership is through monitoredSource, not a direct communityId field. Standalone verification resolves existing TypeScript aliases and uses only the reviewed credential location. Preserve the unrelated primary worktree during release. See [Vercel release evidence](VERCEL.md#pacast-http-collector-release--2026-10-13) for hosted status and activation.

Scheduler recheck: active SERVER_FETCH sources are filtered by fetchFrequencyMinutes and selected oldest-first, default limit ten. The existing hosted cron runs daily at 10:15 UTC; a 720-minute per-source setting does not itself create a twice-daily trigger. Enabling PAcast joins that scheduler; actual subsequent execution remains a separate verification boundary.
