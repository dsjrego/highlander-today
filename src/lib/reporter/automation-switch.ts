/**
 * Owner decision (2026-11-30): automatic Reporter runs are off until explicitly re-enabled.
 * Scheduled/machine-triggered collection and drafting only run when
 * REPORTER_AUTOMATION_ENABLED is exactly "true". Staff-initiated actions are unaffected.
 */
export function isReporterAutomationEnabled() {
  return process.env.REPORTER_AUTOMATION_ENABLED?.trim().toLowerCase() === 'true';
}

export const REPORTER_AUTOMATION_DISABLED_MESSAGE =
  'Automatic Reporter runs are disabled (set REPORTER_AUTOMATION_ENABLED=true to re-enable).';
