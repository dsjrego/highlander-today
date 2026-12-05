export const participationMetrics = [
  { key: "joins", label: "Community joins" },
  { key: "publications", label: "Articles published" },
  { key: "calendarEntries", label: "Calendar entries created" },
  { key: "listings", label: "Marketplace listings created" },
  { key: "formSubmissions", label: "Organization forms submitted" },
] as const;

export type ParticipationMetric = (typeof participationMetrics)[number]["key"];
export type ParticipationCounts = Record<ParticipationMetric, number>;
export type ParticipationReport = {
  current: ParticipationCounts;
  previous: ParticipationCounts;
  daily: Array<ParticipationCounts & { date: string }>;
};
