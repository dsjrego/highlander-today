import { AdminTable } from "@/components/admin/AdminTable";
import {
  participationMetrics,
  type ParticipationReport,
} from "@/lib/analytics/participation";
import type {
  AnalyticsReport,
  CampaignRow,
} from "@/lib/analytics/report-types";

const formatter = new Intl.NumberFormat("en-US");
const number = (value: number) => formatter.format(value);

export function ParticipationSummary({
  report,
}: {
  report: ParticipationReport;
}) {
  return (
    <div className="analytics-activity-summary">
      <AdminTable
        label="Community activity totals"
        rows={[...participationMetrics]}
        rowKey={(metric) => metric.key}
        emptyMessage="No community activity measures are available."
        columns={[
          {
            key: "metric",
            label: "Activity",
            render: (metric) => metric.label,
          },
          {
            key: "current",
            label: "Selected period",
            align: "right",
            render: (metric) => number(report.current[metric.key]),
          },
          {
            key: "previous",
            label: "Prior period",
            align: "right",
            render: (metric) => number(report.previous[metric.key]),
          },
        ]}
      />
    </div>
  );
}

export function ParticipationDaily({
  report,
}: {
  report: ParticipationReport;
}) {
  return (
    <details className="analytics-report-details">
      <summary>Daily community activity</summary>
      <AdminTable
        label="Daily community activity"
        rows={[...report.daily].reverse()}
        rowKey={(row) => row.date}
        emptyMessage="No dates in the selected period."
        columns={[
          { key: "date", label: "Date", render: (row) => row.date },
          ...participationMetrics.map(({ key, label }) => ({
            key,
            label,
            align: "right" as const,
            render: (row: ParticipationReport["daily"][number]) =>
              number(row[key]),
          })),
        ]}
      />
    </details>
  );
}

const campaignColumns = [
  ["source", "Source"],
  ["medium", "Medium"],
  ["campaign", "Campaign"],
  ["content", "Content tag"],
  ["campaignId", "Campaign ID"],
] as const;

export function CampaignTable({ rows }: { rows: CampaignRow[] }) {
  return (
    <AdminTable
      label="Campaign performance"
      rows={rows}
      rowKey={(row) => JSON.stringify(campaignColumns.map(([key]) => row[key]))}
      emptyMessage="No page views attributed to tagged campaign links for these filters."
      columns={[
        ...campaignColumns.map(([key, label]) => ({
          key,
          label,
          render: (row: CampaignRow) => row[key] ?? "—",
        })),
        {
          key: "views",
          label: "Page views",
          align: "right",
          render: (row) => number(row.views),
        },
        {
          key: "visits",
          label: "Sessions",
          align: "right",
          render: (row) => number(row.visits),
        },
      ]}
    />
  );
}

export function TrafficCoverage({
  series,
}: {
  series: AnalyticsReport["series"];
}) {
  const current = series.filter((row) => row.views > 0).length;
  const previous = series.filter((row) => row.previousViews > 0).length;
  return (
    <>
      <dl>
        <div className="analytics-cohort">
          <dt>Selected period</dt>
          <dd>
            {current} of {series.length} days with page views
          </dd>
        </div>
        <div className="analytics-cohort">
          <dt>Prior period</dt>
          <dd>
            {previous} of {series.length} days with page views
          </dd>
        </div>
      </dl>
      <p>
        Days with zero recorded views may reflect low traffic, filters, or a
        collection gap. Today’s count is still in progress.
      </p>
      <details className="analytics-report-details">
        <summary>Daily traffic coverage</summary>
        <AdminTable
          label="Daily traffic coverage"
          rows={[...series].reverse()}
          rowKey={(row) => row.date}
          emptyMessage="No dates in the selected period."
          columns={[
            { key: "date", label: "Date", render: (row) => row.date },
            {
              key: "views",
              label: "Page views",
              align: "right",
              render: (row) => number(row.views),
            },
            {
              key: "priorDate",
              label: "Prior date",
              render: (row) => row.priorDate,
            },
            {
              key: "previousViews",
              label: "Prior page views",
              align: "right",
              render: (row) => number(row.previousViews),
            },
          ]}
        />
      </details>
    </>
  );
}
