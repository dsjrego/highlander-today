# Release, verification, and recovery

> **Status:** current runbook. **Updated:** 2026-10-11. **Owner:** project maintainer.

## Release evidence

Record the commit, target tenant/environment, schema requirements, verification results, deploy identifier/time, and unresolved risks. Use [Vercel setup](VERCEL.md) for provider configuration and [database operations](database.md) for schema/recovery work. Keep secrets out of recorded evidence.

Before release:

```sh
nvm use
npm ci
npm run check:standards
npm run lint
npm run typecheck
npm run test:unit -- --runInBand
```

Run the isolated database integration, production build, and browser suites in the order described in [testing](testing.md). Run `npm audit --omit=dev --audit-level=moderate` (also enforced by CI) and inspect the full `npm audit` inventory. Runtime audit was zero on 2026-10-11; 39 developer-tool findings remain through unpatched braces/sprintf-js. Review current upstream fixes and record remediations or explicitly accepted residual risks before release. Verify migration compatibility and recovery readiness. A local build does not certify deployed configuration.

After deployment, check `/api/health`, tenant routing, credentials/Google login, privileged-access denial for unauthenticated users, public content, and any affected write/review flow. Check cron registration and the last actual reporter decision/source-fetch outcome. A registered cron is not evidence of a successful editorial run. Publication remains an explicit human decision.

## Incident response

1. Record the time, affected tenants/workflows, observed symptoms, and last known good deployment. Preserve relevant error identifiers and source/decision states without copying secrets or unnecessary personal data.
2. Limit the affected capability where practical: pause a broken source or collection lane, stop promotion, or disable a failing scheduled trigger. Keep unrelated community services available.
3. Compare application, environment, schema, and external-provider changes. Use a read-only identity check before database investigation.
4. Select a compatible application rollback or forward fix. A deployment rollback does not reverse schema changes; confirm old-code compatibility before reverting application code.
5. Restore data only through the rehearsed process to an isolated destination first. Any production replacement requires the owner's explicit authorization and a concrete recovery plan.
6. Verify the affected user loop, record the resolution and remaining uncertainty, and add a prevention action with a checkable outcome.

The [2026-10-11 recovery rehearsal](database.md#verified-recovery-rehearsal--2026-10-11) successfully restored a read-only production snapshot and verified all public tables plus representative application reads. The separate [Neon console inspection](database.md#verified-neon-console--2026-10-11) confirms implemented 7-day PITR, daily snapshots retained 14 days, protected production, and an initial manual snapshot. Configured capability is not an executed provider restore; uploaded-object recovery and production cutover remain unverified.

## Operational targets still to establish

Recovery objectives, restore cadence, on-call ownership beyond the maintainer, external error/availability monitoring, and shared rate limiting require explicit implementation and evidence. This runbook defines the process; it does not claim those capabilities are deployed.
