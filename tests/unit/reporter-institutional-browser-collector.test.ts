import { detectInstitutionalSource, normalizeInstitutionalRecords } from '@/lib/reporter/institutional-browser-collector';

const pdf = 'https://www.cambriacountypa.gov/download/514/minutes-2026/14927/minutes-09-10-26.pdf';
const release = 'https://www.pa.gov/agencies/penndot/news-and-media/newsroom/district-9/2026/us-22-work';

describe('institutional browser extraction', () => {
  it('keeps the county upload date separate from its meeting date', () => {
    const items = normalizeInstitutionalRecords('cambria-minutes', [{ title:'Minutes 09-10-26', url:pdf, dateText:'10-07-2026' }], 'County');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ publishedAt:'2026-10-07T00:00:00.000Z', contentText:null, metadataJson:{ meetingDate:'2026-09-10T00:00:00.000Z', documentTextRequired:true } });
    expect(items[0].metadataJson).not.toHaveProperty('eventStartAt');
  });
  it('rejects invalid dates, misleading chronology and nonofficial PDF URLs', () => {
    const records = [
      { title:'Minutes 09-10-26', url:pdf, dateText:'02-30-2026' },
      { title:'Minutes 09-10-26', url:pdf, dateText:'09-01-2026' },
      { title:'Minutes 09-10-26', url:pdf.replace('www.cambriacountypa.gov','evil.example'), dateText:'10-07-2026' },
    ];
    expect(normalizeInstitutionalRecords('cambria-minutes', records, null)).toEqual([]);
  });
  it('includes Cambria in text without requiring county tags, excludes other counties/navigation and never invents dates', () => {
    const records = [
      { title:'Lane restrictions in Cambria County', url:release, dateText:'October 9, 2026', excerpt:'Agency release.' },
      { title:'Lane restrictions in Blair County', url:release+'-blair', dateText:'October 9, 2026' },
      { title:'Cambria County navigation', url:'https://www.pa.gov/agencies', dateText:'October 9, 2026' },
      { title:'Cambria update without date', url:release+'-undated', dateText:'' },
    ];
    expect(normalizeInstitutionalRecords('penndot-district-9', records, 'PennDOT')).toMatchObject([{ canonicalUrl:release, publishedAt:'2026-10-09T00:00:00.000Z' }]);
    expect(normalizeInstitutionalRecords('penndot-district-9', records, 'PennDOT')).toHaveLength(1);
  });
  it('uses stable official URLs for deduplication and bounds returned items', () => {
    const record = { title:'Cambria road update', url:release, dateText:'October 9, 2026' };
    const records = Array.from({length:20},(_,i)=>({...record,url:release+'-'+i}));
    const items = normalizeInstitutionalRecords('penndot-district-9', [...records, {...records[0],url:records[0].url+'?tracking=1#top'}], null);
    expect(items).toHaveLength(12);
    expect(new Set(items.map(i=>i.dedupeKey)).size).toBe(12);
  });
  it('fits ingestion API limits and keeps missing news summaries neutral', () => {
    const [item] = normalizeInstitutionalRecords('penndot-district-9', [{ title:'Cambria '+ 'long title '.repeat(50), url:release+'x'.repeat(300), dateText:'October 9, 2026' }], null);
    expect(item.title.length).toBeLessThanOrEqual(300);
    expect(item.dedupeKey!.length).toBeLessThanOrEqual(255);
    expect(item.excerpt).toContain('PennDOT');
    expect(item.excerpt).not.toContain('commissioners');
  });
  it('limits special extraction to the two reviewed source paths', () => {
    expect(detectInstitutionalSource('https://www.cambriacountypa.gov/resources/meeting-minutes/')).toBe('cambria-minutes');
    expect(detectInstitutionalSource('https://www.pa.gov/agencies/penndot/news-and-media/newsroom/district-9')).toBe('penndot-district-9');
    expect(detectInstitutionalSource('https://other.example/resources/meeting-minutes/')).toBeNull();
  });
});
