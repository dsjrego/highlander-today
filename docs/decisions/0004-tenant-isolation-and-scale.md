# Tenant isolation and scale

> **Status:** accepted; release in progress. **Updated:** 2026-11-30. **Owner:** project maintainer.

## Context

On 2026-11-30 the owner said the stack feels undersized for a multi-tenant platform spanning the U.S. and raised moving the server layer to Django (keeping PostgreSQL), with Angular as a possible later frontend. The assessment that day found the scale limits are architectural rather than language/framework limits, and would carry over to any rewrite:

1. Tenant separation relied only on application code remembering a `communityId` filter (36 of 92 tables carry it).
2. Every request resolved its tenant from the database (up to four lookups, uncached), and some paths fell back to "the first community".
3. Scheduled jobs are hard-coded to one tenant (`vercel.json` names `highlander-today`).
4. Rate limiting is in-process, so it does not hold across server instances.
5. One database, no cache layer or separate background workers.

Measured size then: 152 API route files, about 48k lines of server TypeScript (11k in Reporter), 92 Prisma models, 81 test files.

## Decision

- Fix items 1 and 2 now. Items 4 and 5 are deferred; the owner expects to address them when more servers are needed. Item 3 is deferred with the Reporter (below).
- **Django/Angular are not adopted.** They remain an open, separate decision; if pursued, use an incremental (strangler) migration against the same PostgreSQL database with a single owner of schema migrations.
- **Reporter automation is off** until the owner re-enables it.

## Implementation (branch `tenant-isolation-and-reporter-off`)

**Database-enforced isolation.** Migration `20261130000000_tenant_row_level_security` enables and forces PostgreSQL row-level security on 34 tables with a `communityId` column. Policies allow only rows for `app.current_community_id`; when that setting is absent (migrations, scripts, platform tools) every row is allowed. On `categories`, `analytics_events` and `content_reactions`, rows with a null community are shared with every tenant. Superusers bypass row-level security; Neon's owner role does not, because `FORCE` applies.

`src/lib/tenant-scope.ts` wraps the shared Prisma client so each query runs in a short transaction that first sets the tenant. The tenant comes from `runWithTenantScope`/`runAsPlatform` when given, otherwise from the trusted `x-community-id` header or the request host. Callback transactions set it once; array-form `$transaction([...])` is refused while a tenant is set (the four existing uses were converted). `TENANT_RLS_SCOPING=off` is the emergency fallback.

Platform-level code runs under `runAsPlatform`: site provisioning (`/api/admin/sites*`, `createCommunity`, the site detail page), super-admin coverage areas, platform analytics comparison, and the global browser-worker listing. Analytics reports and saved views run scoped to the authorized community; scheduled Reporter routes run scoped to the community they name.

**Tenant lookup.** `resolveCommunityIdByDomain` caches results per server instance (60 s, failures 10 s, not cached on errors, 1,000 entries), and shares one lookup among concurrent requests. Site/domain admin changes clear the local cache; other instances catch up within the TTL. Middleware now sets `x-community-id` for every visitor on a known domain, not only members. Default site settings are ensured once per community per process instead of on every request.

**Reporter off.** `REPORTER_AUTOMATION_ENABLED` must be exactly `true` for scheduler/machine-token calls to the daily-coverage run, run-due source collection, and the browser-worker due-source listing. When off they return HTTP 200 with `skipped: true`. Staff-initiated Reporter actions are unaffected. The Vercel cron entry is unchanged and becomes a no-op.

## Release preparation (2026-11-30)

- Runtime `npm audit` found new advisories, including a critical Next.js unauthenticated remote-code-execution issue in image optimization that also affects the deployed site. Patched to next 15.5.29, sanitize-html 2.18.2, undici 7.30.2, and zod 4.6.7 (major upgrade). Runtime audit is now zero.
- Zod 4 changes handled: `ZodError.errors` → `.issues` (same list; API `details` wording changes); `.uuid()` → `.guid()` to keep zod 3's lenient ID format so existing non-RFC IDs keep validating; `z.record` takes a key schema; `.default()` now supplies output values.
- Browser testing exposed a request hang: the tenant lookup's own query asked for the tenant again and waited on itself. Tenant lookups now run at platform scope (their tables are not tenant-protected); an integration test reproduces the hang without the fix.
- Browser tests found two more issues, now fixed: array-form `$transaction([...])` (seven call sites) now runs with the tenant statement prepended in the same atomic batch; and the scoped wrapper is skipped in browser bundles, where Prisma is an inert stub that throws when touched. `TENANT_RESOLUTION_CACHE=off` disables the tenant cache for fixtures that edit tenant routing directly in the database (set in `playwright.config.ts`).
- The isolation integration test creates a temporary ordinary role when the test database connects as a superuser (as CI does), since superusers bypass row-level security.
- Final local verification: typecheck, lint, standards, runtime audit 0, 445 unit, 21 integration (as owner and as superuser), schema drift none, production build, and all 45 browser tests against a database enforcing the policies.
- `npm run db:migrate:production -- --credential-file ~/.zshrc [--apply]` checks the production role (reports whether it bypasses row-level security), prints migration status and a point-in-time restore target, and applies only with `--apply`. The operator runs it; credentials are never printed.
- Order: deploy code first (it is safe without the migration: with no policies the setting is ignored), then apply the migration, then verify. Rollback of the migration is `DISABLE ROW LEVEL SECURITY` per table or `TENANT_RLS_SCOPING=off`.

## Known limits

- Not covered: `tenant_domains` and `user_community_memberships` (read across tenants for routing and sign-in), and child tables that inherit their tenant through a parent (comments, images, etc.). Unknown hosts get no tenant setting and keep current behavior.
- Each scoped query now uses a short transaction (extra round trips). Latency on Neon has not been measured.
- A browser worker that posts results for several communities through one domain would be scoped to that domain's tenant.
- Code paths not exercised by tests may still need `runAsPlatform` or `runWithTenantScope`; watch for empty results or row-level-security errors after deployment.

## Verification (2026-11-30, local only)

Typecheck, lint, standards, 445 unit tests, and production build passed. On a disposable PostgreSQL 17 + pgvector 0.8.0 container, every migration applied as a non-superuser owner, `prisma migrate diff` reported no drift, and 19 integration tests passed, including 10 isolation checks: unfiltered reads, direct-id reads, forged writes, cross-tenant update/delete, interactive transactions and raw SQL, no setting leak between queries, shared null-community rows, request-derived tenant, platform scope, and the off switch. Not verified: deployed behavior, browser walkthroughs, performance, or production migration.
