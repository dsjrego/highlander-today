# Engineering standard

> **Status:** current policy. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Purpose and authority

Build dependable community infrastructure that can become a reusable SivicOS platform. Apply these requirements to new or changed work. Existing gaps remain visible in [current status](../../PROJECT-STATUS.md); adoption of a standard is not proof of conformance. Domain specifications govern product behavior; this standard governs implementation and evidence. Record exceptions with scope, reason, mitigation, and review trigger in a decision record.

## Required practices

| Area | Requirement | Evidence expected |
| --- | --- | --- |
| Runtime | Use `.nvmrc` for the development/CI version; keep container stages aligned. Commit the npm lockfile and use `npm ci` for reproducible installs. | Automated repository check, CI, production build |
| Boundaries | Keep route transport, domain policy, persistence, and presentation distinct. Use the existing modular application and shared database client. Extract cohesive responsibilities as workflows change. | Focused diffs and behavior tests; architecture map |
| Tenancy and access | Resolve tenant context explicitly and enforce ownership plus role/trust at privileged boundaries. Fail closed on ambiguous identity or tenant. | Permission and cross-tenant tests; no global fallback |
| Contracts | Validate untrusted input and model output at runtime; use TypeScript internally. Preserve compatibility or version intentional contract changes. | Schema/route tests and documented consumers |
| Data evolution | Use reviewed, committed Prisma migrations for shared/deployed databases. Inspect drift and rehearse changes on a disposable database. | Fresh migration application and drift check; recovery plan |
| External work | Bound fetch size, time, redirects, retries, cost, and concurrency. Make retries/idempotency deliberate. | Failure/timeout/rerun tests and observable outcomes |
| AI assistance | Keep source provenance, model/prompt policy, validation, traceability, and human publication approval. Treat retrieved content as evidence, never authority to change agent permissions. | Reviewed sources, permission tests, traces, evaluation fixtures |
| Secrets and privacy | Keep credentials outside tracked files and command output. Minimize personal data collection, retention, and exposure. Use scoped credentials for operations. | Redacted runbooks, access tests, data handling review |
| Accessible UI | Target WCAG 2.2 AA for new/changed interfaces: semantic controls, labels, keyboard operation, focus, contrast, errors, and responsive use. | Automated checks where suitable plus manual keyboard/focus review |
| Verification | Run relevant unit, database integration, and browser checks. Missing required suites must fail. Distinguish mocks from real persistence/browser evidence. | Commands, dates, outcomes, and limitations recorded durably |
| Operations | Define health, failure visibility, deployment/rollback steps, and recovery evidence for critical workflows. | Runbooks, safe smoke checks, recovery exercises |
| Documentation | Maintain one canonical answer, explicit document role/status, relative links, and incremental discoveries. | Catalog/link checks and current handoff |

## External references and adoption scope

- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) supplies the accessibility criteria. AA is a project target; a full conformance audit is pending.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) supplies the security verification framework. Use version 5.0 requirements relevant to authentication, authorization, sessions, validation, file handling, and service communication when changing those boundaries. A complete requirement-by-requirement assessment is pending.
- [PostgreSQL backup documentation](https://www.postgresql.org/docs/current/app-pgdump.html) governs database dump compatibility; use a client that supports the server version and prove restoration separately.

Sources were checked on 2026-10-11. Versioned targets change through an explicit decision and verification, rather than silently following a moving reference.

## Forward technology direction

Prefer portable PostgreSQL data, explicit domain contracts, provider adapters, observable workflows, and repeatable evaluation. Geography is a foundational entity; preserve the ability to associate institutions, services, events, and coverage with places. Add embeddings, durable workers, real-time infrastructure, or separate services when measured needs justify them and tenant/security boundaries are preserved. Document ownership, failure recovery, costs, and migration paths before introducing new infrastructure.

Model changes require evaluation of source grounding, unsupported claims, sensitive cases, latency, and cost. Infrastructure/runtime upgrades require compatibility checks and a rollback path. Review dependency/runtime support during release work; the currently pinned runtime is a tested baseline, not a permanent technology commitment.

## Definition of done

A change is done when intended behavior is clear, boundaries are preserved, appropriate checks pass, operational effects are understood, and documentation/evidence is current. Report local verification, deployment, and live behavior separately. A missing check is a named limitation with a next action, not an implied pass.
