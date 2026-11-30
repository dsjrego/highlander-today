# ADR 0001: Standards and canonical project organization

> **Status:** current; accepted by owner instruction on 2026-10-11. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Context

The project accumulated useful plans and historical implementation notes, but conflicting runtime/setup guidance and mixed historical/current status made reliable work harder. The owner authorized organization improvements grounded in the system's civic purpose and required incremental knowledge capture.

## Decision

Keep the modular Next.js/TypeScript/Prisma architecture. Organize canonical documentation by purpose under `docs/`, retain stable root entrypoints required by established instructions, catalog document lifecycle explicitly, and keep a concise current status separate from historical evidence. Adopt measurable engineering and community principles. Enforce inexpensive drift checks in CI and add real database/browser verification for critical boundaries. Preserve all pre-existing work and human publication control.

## Consequences

Older links needed by agent workflows continue to work through compatibility files. Legacy plans retain their content and original dates but are not silently certified as current. Standards become reviewable requirements with named evidence gaps. Larger domain refactors and new infrastructure remain incremental decisions, guided by actual operational need.

## Alternatives considered

Leaving the root collection unchanged preserves ambiguity. A wholesale application rewrite would add risk without resolving current knowledge and operations gaps. Moving files without a catalog, rewritten links, or compatibility entrypoints would break established workflows.
