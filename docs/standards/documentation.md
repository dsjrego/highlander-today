# Documentation and knowledge standard

> **Status:** current policy. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Entry points and authority

- `AGENTS.md`: stable working rules.
- `PROJECT-STATUS.md`: short current priorities, state, evidence, risks, and next actions.
- `README.md`: setup and repository orientation.
- [Documentation index](../README.md) and [catalog](../catalog.json): canonical locations, roles, review status, and legacy paths.
- `docs/standards/`, `docs/strategy/`, `docs/architecture/`, `docs/product/`, `docs/operations/`, `docs/decisions/`, `docs/reviews/`, `docs/history/`, and `docs/archive/`: purpose-specific detail.

Executable source/configuration establishes current implementation; dated checks establish verified behavior; deployment evidence establishes deployed state. Reconcile contradictory prose immediately. Product policies and domain specifications establish intended behavior even when implementation falls short.

## Document lifecycle

Every canonical document must be cataloged with path, role, status, and review date. New authored documents also state status, update date, and owner in the document. Use these catalog statuses:

| Status | Meaning |
| --- | --- |
| current | Adopted policy or maintained reference; implementation claims still need evidence |
| reference | Retained domain specification/plan requiring reconciliation before treating its implementation claims as current |
| proposed | Unadopted option or future work |
| historical | Past evidence or superseded plan; not present operating instructions |

The catalog's organization review date does not imply all implementation details were retested. Legacy documents retain original dates and claims to preserve context. Root compatibility files point to one canonical document and must not grow duplicate content.

## Discovery capture

After every user query/comment and investigative batch, save new useful facts, decisions, constraints, failures, and verification results before continuing. Update the relevant canonical entry; add a short status link when necessary. Record the date, evidence, scope, and uncertainty. Avoid repeating unchanged facts or turning current status into a transcript.

Store historical detail in `docs/history/`; store durable operating procedures in `docs/operations/`; store architecture decisions in `docs/decisions/`. Keep current status under 1,200 words; exceeding the limit signals a need to summarize and link detail.

## Links and maintenance

Use repository-relative Markdown links and repository-relative code paths. Commands run from the repository root unless explicitly stated otherwise. Do not put operator-specific absolute file links or credential-bearing URLs in documentation. Preserve old externally referenced paths with small compatibility entrypoints where needed. Run `npm run check:standards` after changes.
