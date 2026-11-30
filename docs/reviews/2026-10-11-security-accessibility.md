# Security and accessibility assessment

> **Status:** current assessment baseline; full standards verification incomplete. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Scope and interpretation

Assessed the local Next.js/Prisma application, dependency tree, shared authentication/tenant boundary, reporter conversion, seven HTML rendering sinks, image upload handling, outbound source fetching, and representative browser surfaces. Production SQL was used read-only for recovery, not penetration testing. No deployment, production writes, live identity-provider exercise, or infrastructure penetration test was performed.

This assessment records demonstrated controls and remaining evidence gaps. It does not certify WCAG conformance or ASVS compliance. A complete framework inventory is different from complete verification; the [345-requirement ASVS inventory](2026-10-11-asvs-inventory.csv) deliberately marks unverified controls as such.

## Findings repaired locally

| Finding | Change | Verification |
| --- | --- | --- |
| Stale JWT role/trust/membership authority | Node middleware refreshes account authority from shared DB; deleted/suspended accounts lose authority; lookup failure returns 503 | Unit identity cases; browser role/membership/suspension/deletion checks |
| Deleted-account client-session claims | JWT callback clears claims when account no longer exists | Auth callback regression |
| Cross-origin API mutations | Origin/Fetch-Metadata enforcement; trusted public Host authority; authenticated non-browser callers retained | Origin unit cases and real browser conversion/foreign-origin denial |
| Google email linking accepts unverified identity | Require boolean `email_verified` before lookup/linking | False/missing/string-value callback regressions; actual provider login unverified |
| Global category cache mixes tenant data | Host-resolved community filter and cache key; shared defaults with tenant overrides | Category unit cases and API spoofed-header/foreign-tenant case |
| Unsafe historical/preview HTML | Shared sanitize-html applied at article/recipe rendering boundaries; organization sinks already sanitized | Sanitizer corpus and historical-content browser fixture |
| Reporter analysis converted as article / concurrent duplication | Filter ARTICLE_DRAFT and claim run atomically in transaction; conflicts roll back | Route regressions and concurrent real API conversion |
| Oversized multipart buffered before checking file size | 6MB streaming body cap before parser; retain 5MB file cap and image normalization | Declared/chunked/valid multipart tests |
| DNS rebinding between validation and fetch | Connection lookup validates exact addresses passed to socket; redirects revalidated; redirect bodies cancelled | Lookup regressions plus native fetch public-preflight/private-connect denial |
| Browser embedding/base/form injection | Baseline CSP and existing HSTS/nosniff/frame/referrer policy; disable powered-by header | Build/browser response checks; deployed configuration unverified |
| Sign-in and registration labels unassociated | Input IDs/label associations; announced form errors | Browser field/keyboard checks and axe scans |
| Footer/admin/sidebar text contrast | Semantic footer heading color, darker shared admin muted token, readable sidebar captions | Desktop/mobile axe checks |
| Marketplace select / memoriam link semantics | Persistent select label, named mobile action with visible icon, underlined inline link | Desktop/mobile axe checks |

## Accessibility coverage and limits

Target: [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Playwright/axe scans use WCAG 2.0/2.1/2.2 A/AA tags at 1280×900 and 390×844 (editorial scans use 900px height). Public coverage: home, sign-in, registration, Local Life list and a published article detail, events, directory, recipes, marketplace, help wanted, memoriam, search, about, mission, and story request. The published article fixture includes unsafe historical HTML and waits for fetched content before checking. Route results record the resolved URL so a redirect is not misrepresented as coverage of another surface.

Authenticated coverage: reporter list/detail, open draft dialog, and member workspace, with nonempty deterministic editorial data. Keyboard checks cover skip-link activation, main focus, Escape, and dialog focus return. Public reflow checks detect document-width overflow at 390px. Tests fail for violations; no rules are suppressed.

Remaining evidence: additional populated event/organization/recipe/marketplace/memorial details and editors; all workspace/admin tabs; error/loading/validation and consent flows; alternate tenant themes/dark modes; keyboard completion of every user journey; screen-reader review with assistive technology; 200%/400% zoom and 320px reflow; reduced motion, touch target sizing, contrast of all dynamic states; authored images/media alternatives. Automated tags do not cover every success criterion, and 390px overflow checks do not establish WCAG 1.4.10 conformance. Browser focus assertions do not substitute for a screen-reader audit.

## ASVS 5.0 assessment by control family

The [versioned OWASP source](https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/docs_en) contains 345 requirements. Inventory attribution: OWASP ASVS v5.0.0, Creative Commons Attribution-ShareAlike 4.0. The local CSV records identifiers/levels and project evidence, not a reproduction of the requirement text. Nine individual requirements have scoped evidence, three have explicit gaps, one has partial evidence, 12 WebRTC controls are inapplicable to the present implementation, and 320 need requirement-specific verification. No individual status means a deployed-system pass.

| Family | Evidence examined | Remaining work |
| --- | --- | --- |
| V1 Encoding/sanitization | React escaping, shared sanitizer, Prisma ORM, source URL/address validation | Complete sink/input corpus; all outbound paths and egress configuration; regex/resource bounds |
| V2 Validation/business logic | Zod route/model contracts, reporter permission tests, atomic conversion | All route contracts, concurrency/resource budgets, idempotency beyond conversion |
| V3 Web frontend | Header config, Origin checks, NextAuth cookies, HTML sinks | Nonce script CSP; deployed cookie/TLS/cache/header verification; full browser isolation policy |
| V4 API/web services | REST handlers, shared middleware, sampled tenant/role checks | Every route/verb access matrix; request/body/time limits beyond upload; CORS/cache policy |
| V5 Files | MIME allowlist, 5MB file/6MB body caps, 40M-pixel Sharp cap, generated paths, production storage fail-closed | Deployed R2 permissions/headers, retention/object backup, malicious decoder corpus |
| V6 Authentication | Credentials bcrypt, Google verified email, trust model, login/register throttling | Password change/recovery; common-password blocklist; durable abuse controls; MFA/step-up policy; provider login verification |
| V7 Sessions | JWT verification, fresh DB authority and deletion handling | Session lifetime/concurrency policy, logout/revocation of stolen tokens, password-change invalidation, deployed cookie checks |
| V8 Authorization | Permission helpers, current tenant memberships, tested spoofing/foreign-tenant denial | Complete per-resource/per-verb ownership matrix and all public metadata paths |
| V9 Tokens | NextAuth signed/encrypted JWT path and fixed secret configuration | Key entropy/rotation/storage, issuer/audience needs, deployed secret management |
| V10 OAuth/OIDC | NextAuth Google client and verified email linking | Live state/PKCE/redirect/logout/configuration evidence; provider-managed controls distinguished from app controls |
| V11 Cryptography | Library bcrypt/token crypto, TLS clients, protected recovery credentials | Key inventory/rotation/lifecycle and deployment secrets; encryption at rest evidence |
| V12 Communication | HTTPS source support, private-address rejection, Neon SSL | Actual deployed TLS/HSTS/proxy chain; infrastructure egress/service identity |
| V13 Configuration | Node/lockfile/Docker alignment, runtime advisory gate, excluded build secrets | Provider/IAM/security patch inventory, build trust, hosted CI proof, connection budgets |
| V14 Data protection | Sampled explicit public projections; protected dump/receipt; privacy-oriented trust model | Data inventory/retention/deletion/export, consent, cache behavior, backup encryption/off-device custody |
| V15 Coding/architecture | Modular tenant-aware app, standards/ADR, unit/database/browser layers | Complete threat model, dependency reachability and tooling mitigation, systematic design review |
| V16 Logging/errors | Activity/login traces and generic sampled API errors | Durable security-event/alert evidence, retention/access, sanitization; production console removal needs review |
| V17 WebRTC | No WebRTC/TURN/signaling implementation found in source | Reassess if interview or realtime features add these capabilities |

## Remaining release and maturity work

- **Before relying on this as production security evidence:** deploy through reviewed release steps and verify real proxy/TLS/cookies/tenants, login providers, authorization denials, uploads, and security logging. Independently verify hosted CI. No deployment is part of this task.
- **Authentication/abuse priority:** process-local rate limiting is not a shared horizontal/serverless control. Choose and implement a durable store with tests. Add a designed password-change/recovery/session-invalidation workflow and a maintained compromised-password blocklist. Existing 8-character minimum meets ASVS V6.2.1's floor; 15 is recommended, not claimed as a mandatory failed requirement.
- **Browser defense:** current CSP constrains object/base/frame/form behavior but does not restrict scripts. Adopt a tested nonce policy with production Next.js and OAuth behavior, rather than imply the partial header is full CSP protection.
- **Operational recovery:** logical production backup/restoration passed; Neon controls are implemented and verified (7-day PITR, daily snapshots retained 14 days, protected production, initial manual snapshot), while provider restore execution, first scheduled execution, manual snapshot retention review, R2 object recovery, owner/grant recreation, protected off-device retention, and recovery objectives remain separate work. See [database operations](../operations/database.md).
- **Standards closure:** verify the remaining individual ASVS requirements and manual WCAG criteria/surfaces. Use this inventory as an owned backlog; do not turn unverified rows into passes based on a successful build or zero automated violations.

Latest execution outcomes live in the [hardening review](2026-10-11-hardening.md). Reassess on authentication, tenancy, upload/fetch, framework, hosting, or theme changes.
