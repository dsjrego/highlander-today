# Dependency, accessibility/security, and recovery hardening

> **Status:** local hardening and verification active; full standards closure incomplete. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Authorization and independent outcomes

The owner said “Begin” after the coordinated three-phase recommendation. Remediate dependency findings, assess accessibility/security and fix findings, and restore a protected production backup into an isolated destination. Preserve existing organization and reporter model-routing edits. Deployment, production replacement, and destructive production operations are outside scope.

| Workstream | Current result | Remaining limitation |
| --- | --- | --- |
| Dependencies | Next 15.5.27, Sharp 0.35.5, compatible transitive patches, runtime audit zero | 39 developer-tool findings from two unpatched advisory families; no full-tree clean bill |
| Accessibility/security | Shared boundary and observed UI fixes implemented; unit/native transport/container checks pass | Expanded browser run passes; full WCAG/manual and individual ASVS verification incomplete |
| Production recovery | Read-only snapshot backup and isolated restore passed, every public table matched, shared-Prisma reads passed | Provider controls implemented and verified: 7-day PITR, daily snapshots retained 14 days, protected production, initial manual snapshot. Provider restore execution, objects, grants, off-device retention and cutover unverified |

Detailed controls, fixes, framework coverage, and residual work are in the [security/accessibility assessment](2026-10-11-security-accessibility.md) and [ASVS inventory](2026-10-11-asvs-inventory.csv). Architectural consequences are in [ADR 0002](../decisions/0002-current-request-authority.md). Operational recovery procedure is in [database operations](../operations/database.md).

## Dependency evidence

Refreshed full audit: initially 45 findings (9 moderate/35 high/1 critical); after reviewed patches and build-tool classification, 39 (5 moderate/34 high/0 critical). Production-only audit reports zero on 2026-10-11, including added Undici 7.30.0. CI now fails for production advisories at moderate or above.

Updated Next and matched ESLint to 15.5.27, Sharp to 0.35.5, critical transitive Handlebars to 4.7.10, source-map-js to its compatible patched release, and scoped selector-parser override to 7.1.6. Moved Tailwind/typography/PostCSS/autoprefixer into development dependencies because they are build imports; container pruning excludes them from the web runtime. Actual CSS compilation/build and browser checks must validate the parser override.

Braces 3.0.3 and sprintf-js 1.1.3 have no published fix at this check. Their propagated findings affect Jest/Tailwind/ESLint tooling. They remain development/build supply-chain and resource-exhaustion risk: use reproducible locked installs, keep untrusted build inputs out of release jobs, and recheck advisories before release. These mitigations are not an acceptance of arbitrary vulnerable tooling or proof of nonreachability. Review upstream fixes or a maintained replacement; do not force unrelated major upgrades/downgrades merely to hide audit findings.

Primary references: [braces advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), [sprintf-js advisory](https://github.com/advisories/GHSA-hp3w-g68c-fv3c), [Next advisory](https://github.com/advisories/GHSA-4jqv-mc3x-m676), [Sharp advisory](https://github.com/advisories/GHSA-wq5f-xc86-pv6w).

## Application changes and evidence

Fresh account/trust/membership authority now governs authenticated middleware requests; deleted/suspended accounts lose authority, and DB failure returns 503. Existing trusted-header stripping/forwarding remains intact. JWT session refresh clears deleted-account claims. Google linking requires boolean verified email. Unsafe cross-origin API mutations are rejected; authenticated workers without browser Origin remain supported. Public Host identifies origin/tenant/redirect authority; forwarded host is not an allowlist.

Category queries/cache keys now use the community, with tenant overrides of shared defaults. Seven HTML sinks were inspected; article/recipe previews/details now sanitize at rendering boundaries, complementing the existing organization sanitizer. Upload bodies are bounded at 6MB before parsing, retaining the 5MB file cap and image normalization. Reporter conversion filters article drafts and atomically claims the run, rolling back duplicate conversion. Baseline CSP constrains object/base/frame/form behavior; it is not a nonce script policy.

Source fetch now validates the exact DNS addresses passed into its socket, closing the preflight/connection DNS-rebinding race. Native fetch regression confirms public preflight followed by private connection answer is denied. Use Undici 7.30.0: version 8 Agent proved incompatible with Node 22 built-in fetch handlers (`invalid onRequestStart`). Next URL+init fetch preserves the dispatcher through its wrapper; Request-object merging must not replace this path. Redirect bodies are cancelled before revalidation. [Official Undici fetch documentation](https://github.com/nodejs/undici/blob/main/docs/docs/api/Fetch.md) describes dispatcher support.

Accessibility fixes cover persistent sign-in/registration labels and error announcements, shared footer/admin/sidebar contrast, marketplace select labeling, memoriam link semantics, and named keyboard-focusable reporter scroll regions. Expanded fixtures include a published child-category article with unsafe historical HTML, authenticated editorial content, a draft dialog, and member workspace. Tests record resolved URLs, wait for dynamic content, and do not suppress axe rules. Full manual/theme/surface coverage remains incomplete.

## Recovery evidence and safe reuse

Production read-only identity: Neon `neondb`, PostgreSQL 17.11, plpgsql 1.0/vector 0.8.0; 92 public tables, database size 18,071,552 bytes at inventory. Use `npm run db:rehearse-recovery -- --credential-file ~/.zshrc` with pinned Node and Docker. The script parses the saved credential without shell execution and accepts no arbitrary restore destination.

Successful receipt: `~/.local/share/highlander-today/recovery/7d905562/receipt.json`, archive alongside it. Protected directory/files 700/600. Dump contains private production data: do not attach, commit, or copy into project documentation. The run used a read-only exported repeatable-read snapshot, PostgreSQL 17 dump client and pgvector 0.8.0 restore image; verified all 92 public-table inventories, counts and order-independent row fingerprints (3,145 rows), plus representative shared-Prisma read-only queries. Archive 596,961 bytes; checksum in private receipt. Backup 13.525s; restore 3.239s; total 41.078s. Owned restore containers were removed automatically. Timings are measured rehearsal results, not adopted RTO/RPO.

Durable troubleshooting: PostgreSQL 17 pooled startup rejects `statement_timeout`; corresponding unpooled host works with read-only guards. PostgreSQL initialization briefly exposes a temporary socket server: require TCP readiness and explicit TCP clients. Standalone ts-node CommonJS checks must override inherited bundler resolution with `moduleResolution: node`. Do not start the restored application during a read-only data check: community resolution can upsert default settings. Failed-attempt private diagnostics/backups remain outside the repo for operator review.

Provider controls were implemented on 2026-10-11 after the owner said “implement what you believe needs to be.” Project/branch/compute match the verified production SQL endpoint. **7-day PITR, daily 00:00 UTC snapshots retained 14 days, and protected production** are saved and verified after fresh navigation/reload. An initial manual snapshot at 16:22:49 UTC is visible (41.54 MB, expires never); first scheduled snapshot execution and provider restore remain unverified. No plan upgrade, production SQL writes, application deployment or credential/network change was performed. Current Launch storage rates were checked before saving. [Database operations](../operations/database.md#verified-neon-console--2026-10-11) records policy, access, evidence, manual snapshot retention, cost basis and remaining recovery limits. Existing Chrome remains unavailable to this chat; no credential/cookie copying was attempted.

## Verification ledger

| Check | Result on 2026-10-11 |
| --- | --- |
| Unit suite | 230 tests / 58 suites pass, including native DNS-rebinding connection denial |
| Isolated PostgreSQL integration | Three tests pass; all three committed migrations applied; owned disposable test database container removed after verification |
| Typecheck / lint | Final full typecheck and lint pass after parent-aware category and test typing changes |
| Production build | Passed with patched security dependencies; latest scroll-region UI build and subsequent browser run passed |
| Browser suite | 12 of 12 pass, including 15 public routes at two widths, authenticated editorial/dialog/workspace scans, session revocation, origins, conversion race, and category isolation |
| Production dependency audit | Zero advisories; full tree retains 39 developer findings |
| Docker build/runtime | Passed: nonroot production image; health, headers, current authenticated Node middleware/Prisma/session, anonymous denial, native Sharp smoke; temporary smoke network/container cleaned |
| Production logical recovery | Passed; scope/timings above |
| Neon console recovery configuration | Implemented and verified after fresh navigation: 7-day PITR, daily 00:00 UTC / 14-day snapshots, protected production; initial manual snapshot visible. Provider restore and first scheduled run not executed |
| Repository standards | Passed at 72 catalog entries including assessment documents; final diff whitespace and recovery-script syntax checks pass; Neon configuration implementation follow-up also passes repository standards (72 entries) and whitespace checks; application tests were not rerun for provider/documentation-only changes |
| Hosted CI / deployed behavior | Not executed or claimed |

Earlier failed checks informed fixes: Google profile typing, public/internal origin ports, multipart/DNS transport regressions, and actual contrast/labels/scroll access. Browser startup once ran before build completion and failed on a missing manifest; build and browser are now sequenced. Category fixture data must precede cache-populating requests; Local Life fixtures use child categories because the listing filters parentCategory. Next.js intentionally normalizes loopback redirect hostnames, so revocation tests assert the denied destination path while origin construction has separate unit coverage.

## Remaining actions

Browser suite passes (12/12, 42.8s). Final diff review added parent-aware category deduplication and a regression preserving equal child slugs in different sections. The final category change follows the browser/container builds; its direct verification is the unit suite and typecheck. Test-only Jest typing repairs use type-only `Mock` imports: runtime imports changed next/jest mock hoisting. Final full typecheck, lint and all 230 unit tests (58 suites) pass with runtime globals preserved. Provider recovery settings are implemented and verified; first scheduled execution and an isolated provider restore still need execution evidence. Manual baseline snapshot has no automatic expiry; review its retention alongside off-device/object recovery and recovery objectives. Full authentication/abuse, manual accessibility, per-requirement ASVS, production operations, and recovery limits remain explicit in the assessment; local patch completion does not imply all three broad assurance programs are fully closed.
