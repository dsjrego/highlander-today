# ADR 0002: Current request authority in Node middleware

> **Status:** adopted locally. **Updated:** 2026-10-11. **Owner:** project maintainer. **Authorization:** coordinated hardening request.

A signed JWT establishes the account that authenticated, but embedded roles, trust, tenant domains, and memberships can outlive revocation. API routes depend on middleware-provided identity headers; retaining that contract while closing stale-session privilege requires current authority at the shared boundary.

Use stable Next.js 15.5 Node middleware and the shared Prisma client to fetch current account/trust/memberships for each authenticated matched request. Deleted accounts become anonymous, suspended accounts receive no identity, and database failures return 503 without retaining token privileges. Continue stripping incoming identity/tenant headers before forwarding verified values. Use the actual Host authority for tenant selection, redirects, and mutation-origin comparison; forwarded host is not an allowlist. Cross-origin unsafe API requests are rejected; non-browser authenticated callers without Origin remain supported.

The alternative of short JWT expiry leaves a revocation window; route-by-route checks are easier to omit and duplicate existing policy. This choice adds a database read to authenticated middleware requests and couples those requests to database availability. Monitor database latency/connections before introducing any cache; a cache needs an explicit revocation guarantee. Deployment platforms must support Node middleware. No database schema change is required.

Categories resolve the current community from Host and key their cache by community ID. Shared defaults remain available; tenant records with matching slugs take precedence. Unknown production hosts return no categories. This prevents the earlier global cache from mixing tenant metadata and build-time empty category results.

Evidence: [hardening review](../reviews/2026-10-11-hardening.md), identity/origin/category unit coverage, and browser stale-token/revocation/concurrency checks. Local verification and deployment are distinct. Reassess when upgrading Next.js, changing proxies/hosts, changing session policy, or scaling database traffic. Reverting the authority refresh reopens the revocation gap and requires an equivalent current-state enforcement boundary.

Reference: [Next.js 15 middleware runtime](https://nextjs.org/docs/15/app/api-reference/file-conventions/middleware#runtime).
