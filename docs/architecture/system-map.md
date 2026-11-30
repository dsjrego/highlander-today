# System architecture map

> **Status:** current reference. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Application and domain boundaries

Highlander is a tenant-aware modular Next.js application with PostgreSQL/Prisma persistence. This organization keeps the working stack and exposes clearer boundaries; it does not require a service split or a new framework.

| Responsibility | Current location | Contract |
| --- | --- | --- |
| HTTP and page composition | `src/app/` | Validate transport input, establish actor/tenant, delegate domain work, return safe results |
| Shared presentation | `src/components/` | Reusable accessible structures and the canonical design vocabulary |
| Identity and tenancy | `src/lib/auth.ts`, `src/lib/tenant.ts`, `src/middleware.ts` | JWT sessions, tenant membership, trusted request headers, explicit ownership |
| Persistence | `src/lib/db.ts`, `prisma/schema.prisma`, `prisma/migrations/` | One shared database client and reviewed schema history |
| Editorial reporting | `src/lib/reporter/` | Source ingestion, candidates, evidence, policy, drafts, traces, editor handoff |
| Themes | `src/lib/theme/` | Tenant manifests, registry, tokens, generated output |
| Analytics | `src/lib/analytics/` | Tenant-aware event capture and rollups |
| Community domains | `src/lib/`, domain components/routes | Organizations, events, articles, recipes, memory, trust, marketplace |
| Bounded operators | `scripts/`, `vercel.json` | Explicit environment selection, scheduled triggers, and verification |

Verify exact files when working on a domain; this map is an orientation, not a replacement for source inspection.

## Editorial flow

```mermaid
flowchart LR
  Sources[Registered sources] --> Fetch[Bounded server or browser collection]
  Fetch --> Items[Normalized persistent source items]
  Items --> Candidates[Tenant-scoped story candidates]
  Candidates --> Evidence[Reporting run and source packet]
  Evidence --> Draft[Validated analysis and draft]
  Draft --> Review[Human editorial review]
  Review --> Publish[Normal article publication workflow]
```

Collection lanes have distinct operational requirements. A candidate, a generated draft, and a published article are separate states. Model calls cannot confer publication permission. Source material and browser content remain untrusted input.

## Incremental organization direction

For touched workflows, extract pure policy from persistence/orchestration and keep UI sections/hooks aligned with user tasks. Co-locate cohesive domain logic. Avoid central utility modules for unrelated behavior, duplicating shared policy in clients, or splitting files solely to satisfy a line limit. Preserve imports with deliberate compatibility exports when moving public modules.

## Platform vision comparison — 2026-11-21

The supplied Highlander architectural charter extends the existing [SivicOS platform vision](../strategy/SIVICOS-PLATFORM-VISION.md) with resource-specific authorization, reuse across publishing destinations, and independently restorable records and files. SivicOS is the parent platform, Highlander Today is its flagship tenant, and Mode B is the existing strategic home for streaming. The charter's Django/Angular and ChatGPT Sites options are exploratory. The current implementation remains the Next.js/Prisma/PostgreSQL modular application.

1. **Identity and authority.** `prisma/schema.prisma` has a shared `User`, tenant domains and memberships, organization memberships, and separate store roles. `src/lib/workspace-organization-auth.ts` checks the actor's organization membership and status. Permissions also depend on domain-specific role, authorship, and lifecycle checks. An organization relationship alone establishes neither ownership nor editorial authority.
2. **Events and commerce.** `src/app/api/events/route.ts` attaches a tenant-scoped organization and venue to an event. The calendar and detail views reuse its ID. Creation checks the tenant role and validates the organization reference. It does not check authority to act on behalf of that organization. The detail mutation checks submitter or editor, and the approval route sets tenant-wide publication status. A future ticket offer should reference that same event and establish seller authority, payment/order responsibility, and destination approval independently. The application/schema scan found listings and price labels but no ticket or order models.
3. **Video and distribution.** `RecipeMedia` stores recipe-scoped image/embed references and `src/app/api/upload/route.ts` handles images. The application/schema scan found no organization video library, review-to-channel relationship, or Roku sign-in/contribution path. A future slice can use the same user and organization IDs, with a private media asset, a review decision, and a separately authorized channel publication. `HomepageBoxItem` already references content by ID for presentation, without conveying independent publication rights.
4. **Overlapping representations.** `Organization` and `Store` represent directory and commerce roles with separate IDs and no direct link. `Place`, `Location`, and `OrganizationLocation` serve civic geography, event venues, and organizational addresses respectively. These are potential linkages. The review did not measure duplicate records.
5. **Portability.** Structured recipes and Reporter provenance illustrate durable records. The [database rehearsal](../operations/database.md#backup-and-restore) restored PostgreSQL data and checked representative Prisma reads. Uploaded objects and full application recovery were outside that exercise.

The first suggested slice is one organization-managed event with explicit organizer authority and separate editorial approval, using the same event ID in the calendar and publication. Prove the permission boundary and membership revocation before attaching a paid ticket offer. This is a review recommendation, not an adopted roadmap or a release claim. Evidence is the local source/schema and dated recovery notes. Repository standards passed after the review update. Application behavior and production state were outside its verification scope.

Owner feedback (2026-11-21): the current stack feels poorly suited to the platform vision. Treat stack fit as an open architecture question. The existing implementation establishes the migration baseline. No replacement stack or migration was approved. Stack comparison: the current event API consumes middleware-derived identity and role, with policy split between route checks and domain mutations. [Next.js documents its server interface as a backend for frontend](https://nextjs.org/docs/app/guides/backend-for-frontend). Django REST Framework supplies [request authentication and permission hooks](https://www.django-rest-framework.org/api-guide/authentication/) as a backend convention. Its [object permission documentation](https://www.django-rest-framework.org/api-guide/permissions/) still requires explicit list scoping and creation checks. A backend transition would need to preserve current IDs, authorization semantics, and ownership of database migrations. Angular and hosting are independent decisions.

Frontend comparison (2026-11-21): the organization editor has component-managed form state and direct requests for profile, locations, contacts, departments, and memberships. Angular's [reactive forms](https://angular.dev/guide/forms/reactive-forms) and [HTTP conventions](https://angular.dev/guide/http/interceptors) fit those workspaces. Backend permissions still govern access. The public article route reads Prisma in server-rendering code and generates metadata. Replacing that surface would require preserving tenant routing, content and metadata rendering, and URLs. Angular supports [hybrid rendering](https://angular.dev/guide/ssr), but a workspace comparison alone does not establish the value of replacing the public site. Angular remains under evaluation.

## Future architecture decisions

Geographic entities, portable data, source provenance, measurable workflow quality, and explicit contracts are durable foundations. Semantic retrieval, queues, hosted browser workers, and real-time systems require a decision record covering the problem, alternatives, tenant/security implications, failure recovery, cost, and exit path. See [engineering standards](../standards/engineering.md).
