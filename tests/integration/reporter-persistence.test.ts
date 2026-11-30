import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import { recordReporterMonitoredSourceFetch } from '@/lib/reporter/monitored-source-ingestion';
import { materializeReporterStoryCandidates, listReporterStoryCandidates } from '@/lib/reporter/story-candidates';

describe('reporter persistence against isolated PostgreSQL', () => {
  const communities: string[] = [];
  let sourceId: string;
  let otherSourceId: string;

  beforeAll(async () => {
    for (const label of ['primary', 'other']) {
      const community = await db.community.create({ data: { name: `Integration ${label}`, slug: `test-${randomUUID()}` } });
      communities.push(community.id);
    }
    const source = (communityId: string) => db.reporterMonitoredSource.create({ data: {
      communityId, label: 'Official county notices', sourceType: 'COUNTY_UPDATES', sourceFormat: 'RSS',
      coverageScope: 'COUNTY', url: 'https://county.example/notices.xml',
    } });
    sourceId = (await source(communities[0])).id;
    otherSourceId = (await source(communities[1])).id;
  });

  afterAll(async () => {
    if (communities.length) await db.community.deleteMany({ where: { id: { in: communities } } });
    await db.$disconnect();
  });

  it('deduplicates within a source, records changes, and preserves stable candidate identity across refreshes', async () => {
    const item = {
      externalId: 'budget-decision', title: 'County approves road repair budget',
      canonicalUrl: 'https://county.example/road-budget', publisher: 'County',
      publishedAt: new Date(), excerpt: 'County council approved the road repair budget and published the decision.',
      contentText: 'County council approved the road repair budget and published the decision.',
    };
    const first = await recordReporterMonitoredSourceFetch({ monitoredSourceId: sourceId, status: 'SUCCESS', items: [item] });
    expect(first.summary).toMatchObject({ newItemCount: 1, changedItemCount: 0 });
    const repeated = await recordReporterMonitoredSourceFetch({ monitoredSourceId: sourceId, status: 'SUCCESS', items: [item] });
    expect(repeated.summary).toMatchObject({ newItemCount: 0, changedItemCount: 0 });
    const initial = await materializeReporterStoryCandidates({ communityId: communities[0] });
    expect(initial.candidateCount).toBe(1);
    const id = initial.candidates[0].id;

    const changed = await recordReporterMonitoredSourceFetch({ monitoredSourceId: sourceId, status: 'SUCCESS', items: [{ ...item, excerpt: `${item.excerpt} The work begins next month.` }] });
    expect(changed.summary).toMatchObject({ newItemCount: 0, changedItemCount: 1 });
    const refreshed = await materializeReporterStoryCandidates({ communityId: communities[0] });
    expect(refreshed.candidates[0].id).toBe(id);
    expect(await db.reporterSourceIngestionItem.count({ where: { monitoredSourceId: sourceId } })).toBe(1);
  });

  it('keeps identical external items in different tenants separate and excludes foreign candidates', async () => {
    await recordReporterMonitoredSourceFetch({ monitoredSourceId: otherSourceId, status: 'SUCCESS', items: [{
      externalId: 'budget-decision', title: 'Other county approves library budget',
      canonicalUrl: 'https://county.example/road-budget', publishedAt: new Date(),
      excerpt: 'The other county approved its library budget.',
    }] });
    await materializeReporterStoryCandidates({ communityId: communities[1] });
    const primary = await listReporterStoryCandidates({ communityId: communities[0] });
    const other = await listReporterStoryCandidates({ communityId: communities[1] });
    expect(primary).toHaveLength(1);
    expect(other).toHaveLength(1);
    expect(primary[0].id).not.toBe(other[0].id);
    expect(primary[0].title).toContain('road repair');
    expect(other[0].title).toContain('library budget');
  });

  it('rolls back a failed fetch without changing persisted source items', async () => {
    const before = await db.reporterSourceIngestionItem.count();
    await expect(recordReporterMonitoredSourceFetch({ monitoredSourceId: randomUUID(), status: 'SUCCESS', items: [{ title: 'Should not persist' }] })).rejects.toThrow('Monitored source not found');
    expect(await db.reporterSourceIngestionItem.count()).toBe(before);
  });
});
