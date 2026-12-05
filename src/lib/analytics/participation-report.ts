import { Prisma } from "@prisma/client";
import {
  participationMetrics,
  type ParticipationReport,
} from "./participation";
import type { AnalyticsFilters } from "./report-types";

/** Report saved domain records, including activity without any tracking event. */
export async function getParticipationReport(
  tx: Prisma.TransactionClient,
  communityId: string,
  { start, end, timezone }: AnalyticsFilters,
): Promise<ParticipationReport> {
  const [result] = await tx.$queryRaw<
    Array<{ participation: ParticipationReport }>
  >`
    WITH dates AS (
      SELECT ${start}::date AS start_day, ${end}::date AS end_day
    ), period AS (
      SELECT start_day, end_day, start_day - (end_day - start_day + 1) AS prior_day
      FROM dates
    ), bounds AS (
      SELECT start_day, end_day, prior_day, ${communityId}::uuid AS tenant,
        prior_day::timestamp AT TIME ZONE ${timezone} AT TIME ZONE 'UTC' AS from_utc,
        (end_day + 1)::timestamp AT TIME ZONE ${timezone} AT TIME ZONE 'UTC' AS to_utc
      FROM period
    ), activity AS (
      SELECT 'joins' AS metric, m."joinedAt" AS happened_at
      FROM user_community_memberships m, bounds b
      WHERE m."communityId" = b.tenant AND m."joinedAt" >= b.from_utc AND m."joinedAt" < b.to_utc
      UNION ALL
      SELECT 'publications', a."publishedAt"
      FROM articles a, bounds b
      WHERE a."communityId" = b.tenant AND a.status = 'PUBLISHED'
        AND a."publishedAt" >= b.from_utc AND a."publishedAt" < b.to_utc
      UNION ALL
      SELECT 'calendarEntries', e."createdAt"
      FROM events e, bounds b
      WHERE e."communityId" = b.tenant AND e."createdAt" >= b.from_utc AND e."createdAt" < b.to_utc
      UNION ALL
      SELECT 'listings', l."createdAt"
      FROM marketplace_listings l, bounds b
      WHERE l."communityId" = b.tenant AND l."createdAt" >= b.from_utc AND l."createdAt" < b.to_utc
      UNION ALL
      SELECT 'formSubmissions', s."submittedAt"
      FROM organization_form_submissions s, bounds b
      WHERE s."communityId" = b.tenant AND s."submittedAt" >= b.from_utc AND s."submittedAt" < b.to_utc
    ), counts AS (
      SELECT (happened_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone})::date AS day,
        metric, count(*) AS value
      FROM activity GROUP BY 1, 2
    ), days AS (
      SELECT day::date AS day, metric, coalesce(value, 0) AS value
      FROM bounds
      CROSS JOIN LATERAL generate_series(prior_day::timestamp, end_day::timestamp, interval '1 day') AS calendar(day)
      CROSS JOIN unnest(ARRAY[${Prisma.join(participationMetrics.map(({ key }) => key))}]::text[]) AS metrics(metric)
      LEFT JOIN counts USING (day, metric)
    ), totals AS (
      SELECT metric,
        sum(value) FILTER (WHERE day >= start_day) AS current,
        sum(value) FILTER (WHERE day < start_day) AS previous
      FROM days CROSS JOIN period GROUP BY metric
    ), daily AS (
      SELECT day, jsonb_object_agg(metric, value) AS counts
      FROM days CROSS JOIN period WHERE day >= start_day GROUP BY day
    )
    SELECT jsonb_build_object(
      'current', (SELECT jsonb_object_agg(metric, current) FROM totals),
      'previous', (SELECT jsonb_object_agg(metric, previous) FROM totals),
      'daily', (SELECT jsonb_agg(jsonb_build_object('date', day::text) || counts ORDER BY day) FROM daily)
    ) AS participation
  `;
  return result.participation;
}
