import type { ReporterMonitoredSourceType, ReporterCandidateType, ReporterCoverageScope } from '@prisma/client';
import type { ReporterStoryCandidateView } from './story-candidates';

// Pure source/scope policy: no persistence, model calls, or presentation state.
const COVERAGE_SCOPE_LOCAL = 'LOCAL' as ReporterCoverageScope;
const COVERAGE_SCOPE_COUNTY = 'COUNTY' as ReporterCoverageScope;
const COVERAGE_SCOPE_STATE = 'STATE' as ReporterCoverageScope;
const COVERAGE_SCOPE_NATIONAL = 'NATIONAL' as ReporterCoverageScope;
const CANDIDATE_TYPE_ARTICLE_ONLY = 'ARTICLE_ONLY' as ReporterCandidateType;
export const CANDIDATE_TYPE_EVENT_ONLY = 'EVENT_ONLY' as ReporterCandidateType;
const CANDIDATE_TYPE_EVENT_AND_ARTICLE = 'EVENT_AND_ARTICLE' as ReporterCandidateType;
export const DEFAULT_PRIORITY_COVERAGE_SCOPES = [COVERAGE_SCOPE_LOCAL];

const PRIMARY_MONITORED_SOURCE_TYPES = new Set<ReporterMonitoredSourceType>([
  'MUNICIPAL_AGENDA',
  'MUNICIPAL_MINUTES',
  'MUNICIPAL_NOTICES',
  'COUNTY_UPDATES',
  'SCHOOL_BOARD',
  'SCHOOL_ANNOUNCEMENTS',
  'PUBLIC_SAFETY',
]);

const HIGH_CONFIDENCE_MONITORED_SOURCE_TYPES = new Set<ReporterMonitoredSourceType>([
  'EVENT_CALENDAR',
  'COMMUNITY_CALENDAR',
  'PARKS_AND_REC',
  'LIBRARY_EVENTS',
  'SCHOOL_CALENDAR',
  'VENUE_CALENDAR',
  'PRESS_RELEASE',
]);

export function sourceProfileForMonitoredSource(sourceType: ReporterMonitoredSourceType) {
  if (PRIMARY_MONITORED_SOURCE_TYPES.has(sourceType)) {
    return { sourceType: 'OFFICIAL_URL' as const, reliabilityTier: 'PRIMARY' as const };
  }

  if (HIGH_CONFIDENCE_MONITORED_SOURCE_TYPES.has(sourceType)) {
    return { sourceType: 'OFFICIAL_URL' as const, reliabilityTier: 'HIGH' as const };
  }

  if (sourceType === 'LOCAL_NEWSROOM') {
    return { sourceType: 'NEWS_ARTICLE' as const, reliabilityTier: 'MEDIUM' as const };
  }

  if (sourceType === 'COMMUNITY_BULLETIN') {
    return { sourceType: 'NEWS_ARTICLE' as const, reliabilityTier: 'LOW' as const };
  }

  return { sourceType: 'NEWS_ARTICLE' as const, reliabilityTier: 'UNVERIFIED' as const };
}

export function normalizeCoverageScope(value: ReporterCoverageScope | string | null | undefined) {
  if (
    value === COVERAGE_SCOPE_LOCAL ||
    value === COVERAGE_SCOPE_COUNTY ||
    value === COVERAGE_SCOPE_STATE ||
    value === COVERAGE_SCOPE_NATIONAL
  ) {
    return value;
  }

  return COVERAGE_SCOPE_LOCAL;
}

export function normalizeCoverageScopes(values: Array<ReporterCoverageScope | string> | null | undefined) {
  const scopes = Array.from(new Set((values || []).map(normalizeCoverageScope)));
  return scopes.length ? scopes : [...DEFAULT_PRIORITY_COVERAGE_SCOPES];
}

export function candidateMatchesPriorityScopes(
  candidate: ReporterStoryCandidateView,
  priorityCoverageScopes: ReporterCoverageScope[]
) {
  const candidateScopes = normalizeCoverageScopes(candidate.coverageScopes);
  return candidateScopes.some((scope) => priorityCoverageScopes.includes(scope));
}

export function candidateIsArticleEligible(candidate: ReporterStoryCandidateView) {
  return (
    candidate.candidateType === CANDIDATE_TYPE_ARTICLE_ONLY ||
    candidate.candidateType === CANDIDATE_TYPE_EVENT_AND_ARTICLE
  );
}

export function formatCoverageScopes(scopes: ReporterCoverageScope[]) {
  return scopes
    .map((scope) => scope.charAt(0) + scope.slice(1).toLowerCase())
    .join(', ');
}

