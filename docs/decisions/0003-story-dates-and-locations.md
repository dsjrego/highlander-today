# Story dates and locations

> **Status:** accepted policy; implementation pending. **Updated:** 2026-10-13. **Owner:** project maintainer.

## Decision

The owner adopted this policy on 2026-10-13 after discussing government-origin stories, requested durable documentation, and explicitly confirmed agreement with the recommendations. Stories should identify a verified origin location when it helps readers understand the reporting. Keep origin separate from the places affected by the story.

- Identify the issuing organization and government jurisdiction independently of geography. A federal, state or county jurisdiction does not establish where an announcement occurred.
- Establish announcement/event origin from retrieved source evidence. Washington, D.C., Harrisburg and Ebensburg are useful federal, Pennsylvania and Cambria County examples only when evidence supports them. County governments have county seats; do not automatically assign a capital or headquarters from the issuing organization's identity.
- Describe affected geography separately. A Washington announcement can affect ranchers nationwide; a Pennsylvania announcement made in Patton can have statewide consequences.
- Leave uncertain origin unset. Do not invent a dateline, substitute the tenant's home location, or block an otherwise supported story solely because optional origin metadata is unavailable. An uncertain location central to the story remains subject to normal essential-fact validation.
- Use source-attributed wording for agency material, such as “USDA announcement · Washington, D.C.” when supported. A displayed location must not imply Highlander had a reporter on scene. Traditional datelines require supported editorial context and human review.
- Display the article's actual publication date as publication metadata. Keep event dates and source/announcement dates distinct in the reporting; never substitute either for publication time.

## Implementation requirements

Apply the policy to manual and scheduled Reporter work and to the resulting article presentation. Preserve the issuing organization, jurisdiction, origin, affected geography and supporting provenance as distinct concepts; choose the storage/UI design during implementation using existing tenant-aware geography patterns. Editors must be able to review and correct location before publication. Human publication approval remains required.

Regression coverage should exercise a supported capital origin, an announcement away from the capital, unknown origin, differing origin/affected geography, and distinct publication/event/source dates. Ensure no output implies on-scene reporting without evidence.

## Current capability and scope

The 2026-10-13 code inspection found publication-date metadata in the public article header, but no dedicated origin/dateline display and no publication-date display in the Reporter draft editor. This decision records intended behavior; it does not certify location extraction, storage, editor controls or rendering as implemented or deployed. No location has been assigned to the repaired Rollins draft by this decision.
