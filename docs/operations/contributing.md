# Contribution workflow

> **Status:** current runbook. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Orient and choose a bounded change

Read `AGENTS.md`, [current status](../../PROJECT-STATUS.md), and the relevant cataloged specification. Check the worktree before editing. Treat existing changes as intentional. Use the [community charter](../strategy/community-charter.md) to connect the change to a resident/editor/operator need.

Record new discoveries and constraints immediately in the appropriate canonical document. Reconcile contradictory instructions with source and dated evidence; do not silently reinterpret an old plan as an active priority. Keep ordinary work inside the owner's authorized scope.

## Implement and review

Use the pinned runtime (`nvm use`) and lockfile (`npm ci`). Follow [engineering standards](../standards/engineering.md) and the domain's design/workflow authority. Keep tenant, trust, auth, and publication boundaries explicit. Separate transport, policy, persistence, and presentation when changing mixed-responsibility modules.

Review the diff for unintended edits, permissions, failure paths, secrets, schema effects, accessibility, and compatibility. Record material architecture changes with a [decision](../decisions/README.md). Avoid broad unrelated refactors or framework upgrades under a small feature request.

## Verify and hand off

Start with the narrowest meaningful checks, then run the applicable [verification layers](testing.md). Do not substitute mock evidence for database/browser behavior. Record commands, results, date, and limitations. Update current status with the active next action; detailed historical output belongs in a linked review/history record.

A review or pull request should explain the user problem, resulting behavior, verification, and material risks. Distinguish local changes from deployed changes. Commit/push/release actions follow the user's authorization; this workflow does not itself request publication or a deployment.
