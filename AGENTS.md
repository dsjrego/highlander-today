# Highlander Today Agent Guide

## Purpose

This file is the stable repo-level instruction surface for Codex-style agents working in this codebase.

Read this file first. Then read [PROJECT-STATUS.md](PROJECT-STATUS.md) for current state, active priorities, and the latest session notes.

Do not duplicate volatile implementation status in this file. Keep changing project memory in `PROJECT-STATUS.md` and stable working rules here.

## Start Here

At the beginning of a new task:

1. Read [PROJECT-STATUS.md](PROJECT-STATUS.md).
2. Open only the plan/spec documents relevant to the active slice.
3. Read [engineering standards](docs/standards/engineering.md), [documentation standards](docs/standards/documentation.md), and the [documentation index](docs/README.md) as relevant.
4. Inspect the actual code paths before proposing or making changes.
5. Treat existing user edits in the worktree as intentional unless explicitly told otherwise.

## Canonical Context Files

- Current state and handoff: [PROJECT-STATUS.md](PROJECT-STATUS.md)
- Deeper historical/reference ledger: [PROJECT-STATUS-REFERENCE.md](docs/history/PROJECT-STATUS-REFERENCE.md)
- Repo setup and architecture overview: [README.md](README.md)
- Shared design-system vocabulary: [DESIGN-SYSTEM-ARCHITECTURE.md](docs/architecture/DESIGN-SYSTEM-ARCHITECTURE.md)
- Admin & management UI guidelines (forms, fields, tables, buttons, editing, states): [ADMIN-DESIGN-GUIDELINES.md](docs/standards/design/ADMIN-DESIGN-GUIDELINES.md)
- Dense admin list standard: [ADMIN-LIST-DESIGN.md](docs/standards/design/ADMIN-LIST-DESIGN.md)
- Workspace/admin migration execution plan: [WORKSPACE-ADMIN-SURFACE-MIGRATION.md](docs/standards/design/WORKSPACE-ADMIN-SURFACE-MIGRATION.md)

Any administration, management, workspace, settings, or otherwise data-heavy surface must follow these design documents in this order:

1. [ADMIN-DESIGN-GUIDELINES.md](docs/standards/design/ADMIN-DESIGN-GUIDELINES.md) — the umbrella rules for layout, field types, button hierarchy/placement, editing patterns, and states.
2. [ADMIN-LIST-DESIGN.md](docs/standards/design/ADMIN-LIST-DESIGN.md) — authoritative for the compact list/table pattern.
3. [WORKSPACE-ADMIN-SURFACE-MIGRATION.md](docs/standards/design/WORKSPACE-ADMIN-SURFACE-MIGRATION.md) — execution plan for migrating existing workspace/admin surfaces onto the canonical patterns.
4. [DESIGN-SYSTEM-ARCHITECTURE.md](docs/architecture/DESIGN-SYSTEM-ARCHITECTURE.md) — shared structural vocabulary and theming/token direction.

Reporter-system work must follow these documents in this order:

1. [REPORTER-AGENT-IMPLEMENTATION-PLAN.md](docs/product/reporter/REPORTER-AGENT-IMPLEMENTATION-PLAN.md)
2. [REPORTER-AGENT-PHASE-1-SPEC.md](docs/product/reporter/REPORTER-AGENT-PHASE-1-SPEC.md)
3. [REPORTER-AGENT-PHASE-1-IMPLEMENTATION-CHECKLIST.md](docs/product/reporter/REPORTER-AGENT-PHASE-1-IMPLEMENTATION-CHECKLIST.md)
4. [REPORTER-AUTONOMOUS-EDITORIAL-ROADMAP.md](docs/product/reporter/REPORTER-AUTONOMOUS-EDITORIAL-ROADMAP.md) for future autonomy, coverage planning, domain-lane, browser-worker, and restricted-source work
5. [REPORTER-INTERVIEW-AGENT-PLAN.md](docs/product/reporter/REPORTER-INTERVIEW-AGENT-PLAN.md) for browser-based interview work

When a domain-specific plan exists, treat that plan as the product and workflow authority before inventing a new approach.

## Product And Architecture Rules

- Highlander Today is a multi-tenant local community platform. Preserve tenant-aware behavior; do not hardcode single-tenant assumptions into new shared code.
- Prefer the existing Next.js + TypeScript + Prisma architecture over adding sidecar services unless a plan explicitly calls for it.
- Use the existing auth, trust, role, and moderation model. Do not bypass those boundaries for convenience.
- Keep public AI/reporting flows constrained, source-grounded, reviewable, and human-approved before publication.
- Reporter must perform evidence retrieval, follow-up research, and claim checking before drafting; headlines/feed teasers are leads. If essential facts remain unsupported, block article preparation with an internal reporting obstacle instead of putting the reporter’s unfinished verification in article copy. Apply this to manual and scheduled reporting; preserve regression coverage.
- Preserve the product’s “local digital infrastructure” posture. Favor accountable workflows over generic platform patterns.

## Codebase Rules

- Canonical Prisma schema path is `prisma/schema.prisma`. Do not create or rely on a root-level `schema.prisma`.
- Database access should use the shared `db` path already established in the repo.
- Active auth configuration lives at `src/app/api/auth/[...nextauth]/route.ts`.
- Do not reintroduce a Prisma session adapter for auth; this project relies on JWT-session behavior.
- Middleware-provided request headers for `/api/*` are part of the active contract. Do not silently remove or bypass that assumption in route work.
- The canonical article route family is `/local-life/*`. Legacy `/articles/*` behavior is compatibility-only.
- Categories and navigation are database-driven. Do not hardcode category names, slugs, or menu structure when dynamic data already exists.

## UI And Design Rules

- Owner clarification (2026-10-15): compact table controls may use persistent visually hidden labels when their visible selector text or column context already identifies the field. Keep accessible names. Omit status columns that merely repeat the control state, inert action text, and repeated per-row headings. Keep row controls and icon actions on one line; constrain preview text and reveal longer detail on demand.

- Owner preference (2026-10-14): admin tools must be compact, polished, and consistent. Use data tables for collections and item-level icon actions with accessible names and hover/focus tooltips instead of verbose action links. Build reusable controls and styling in shared components/CSS wherever possible. Preserve concise text for navigation, field labels, and consequential save/confirm actions where it improves comprehension.

- Reuse the shared structural vocabulary from [DESIGN-SYSTEM-ARCHITECTURE.md](docs/architecture/DESIGN-SYSTEM-ARCHITECTURE.md): `page-header`, `section-*`, `card-*`, and related semantic classes.
- For any administration, management, workspace, settings, or data-heavy surface, follow [ADMIN-DESIGN-GUIDELINES.md](docs/standards/design/ADMIN-DESIGN-GUIDELINES.md). It is the standing answer for layout, field types and form controls, button hierarchy and placement, editing patterns (inline-expand by default), and empty/loading/error/validation states — build to it instead of asking case by case.
- For admin record-management surfaces, default to the compact `admin-list` table pattern documented in [ADMIN-LIST-DESIGN.md](docs/standards/design/ADMIN-LIST-DESIGN.md). Do not render collections as stacked full-editor cards.
- When a screenshot, mockup, or reference HTML is provided for a workspace or management surface, treat that artifact as the authority for shell, composition, spacing, and visual hierarchy; apply the generic admin/workspace guidelines inside that structure rather than replacing it.
- Prefer shared semantic theme classes and tokens over route-local hardcoded colors. Use brand (`--navy` / `--crimson`) and status tokens only; no decorative gradients or oversized radii on tool surfaces.
- Every form control has a persistent `<label>`; placeholders are example text, not labels. Mark required/optional consistently.
- When one admin area mixes management and creation, prefer nested secondary tabs such as `List` and `+ Form` rather than one long mixed panel.
- Keep mobile behavior and accessibility in scope. Shared shell/header/dialog changes should preserve keyboard, focus, and screen-reader behavior.

## Working Style

- Inspect existing patterns in nearby files before adding abstractions.
- Keep edits scoped to the task. Do not opportunistically refactor unrelated areas.
- Do not overwrite or revert user changes in a dirty worktree unless explicitly asked.
- Prefer incremental improvements over broad rewrites.
- Add tests in proportion to risk, especially for shared behavior, route logic, Prisma-backed flows, permissions, and reporter workflows.

## Verification Expectations

For code changes, run the narrowest meaningful verification first, then broader checks as needed.

Common commands:

- `npm run check:standards`
- `npm run typecheck`
- `npm run lint`
- `npm run test:unit`

Reporter, route, and service changes should usually include targeted unit coverage when practical.

## Database And Local Development Notes

- Local Postgres runs on port `5433`, not `5432`.
- Theme manifests are generated by `scripts/generate-theme-manifests.js` via package pre-scripts. If a new manifest file is added under `src/lib/theme/manifests/`, restart the relevant dev/build command rather than hand-editing the generated registry.
- Schema changes use reviewed committed migrations for shared/deployed databases; follow [database operations](docs/operations/database.md). `prisma db push` is limited to disposable local prototyping. Regenerate Prisma Client after schema changes.

## File Maintenance Rule

Keep this file stable and instruction-focused.

Update `AGENTS.md` when repo working rules change.
Update `PROJECT-STATUS.md` when implementation state, priorities, or active cautions change.

After every user query/comment and every investigative query or tool-result batch, persist any new useful knowledge before proceeding to the next investigation or ending the turn. This includes user decisions and constraints, operational discoveries, verified access paths, environment distinctions, troubleshooting workarounds, and verification results. Do not defer discovery capture until task completion. Update an existing canonical entry rather than append duplicate history; if nothing new was learned, no documentation change is necessary.

Keep `PROJECT-STATUS.md` as the entrypoint and link detailed findings to the appropriate reference/runbook. Record the date, evidence, verification scope, and remaining uncertainty so future sessions can use the knowledge without repeating discovery or confusing historical results with current checks. Store credential locations and safe retrieval instructions only; never copy passwords, tokens, or credential-bearing connection strings into documentation. Recheck time-sensitive state when needed, using the recorded access path.
