import { assessProbeResult, extractProbeRecords, renderProbeReport } from '@/lib/reporter/collection-probe';

describe('capture-only collection probe', () => {
  it('extracts CDATA, entities and dated links without accepting unrelated origins', () => {
    const xml = `<rss><channel><item><title><![CDATA[School &amp; community]]></title><link>http://www.chsd1.org/apps/news/article/1</link><pubDate>Thu, 08 Oct 2026 15:53:00 -0400</pubDate><description><![CDATA[<p>Read <strong>the notice</strong>.</p>]]></description></item><item><title>Bad</title><link>https://other.example/x</link><pubDate>Thu, 08 Oct 2026 15:53:00 -0400</pubDate></item></channel></rss>`;
    const records = extractProbeRecords('cambria-heights',xml);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({title:'School & community',url:'https://www.chsd1.org/apps/news/article/1',sourceDate:'2026-10-08T19:53:00.000Z',excerpt:'Read the notice .'});
  });
  it('requires PAcast headings, dated listing context and exact official record links', () => {
    const section = (date: string,href: string,title='Public announcement') => `<section id="banner"><header><p>${date} - Potter County, PA</p><h2>${title}</h2></header><a href="${href}">View Media</a></section>`;
    const html = '<nav><h2>Navigation</h2></nav>'+section('October 13, 2026','a?p=30195','ADVISORY - Hospital visit')+section('October 9, 2026','m?p=29950')+section('February 30, 2026','m?p=1')+section('October 9, 2026','https://evil.example/m?p=2')+section('October 9, 2026','m?p=29950');
    const records = extractProbeRecords('pacast',html);
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({sourceDate:'2026-10-13',dateBasis:'listed-advisory-date',location:'Potter County, PA',excerpt:null});
    expect(records[1]).toMatchObject({url:'https://pacast.com/m?p=29950',dateBasis:'listed-media-date'});
  });
  it('does not count a 403, a challenge page or missing dates as collection success', () => {
    expect(assessProbeResult(403,[],null)).toBe('access-failed');
    expect(assessProbeResult(200,[],null)).toBe('no-records');
    expect(assessProbeResult(null,[],'Browser failed')).toBe('error');
    expect(extractProbeRecords('pacast','<h1>Verify you are human</h1>')).toEqual([]);
    expect(extractProbeRecords('penn-highlands','<rss><item><title>Undated</title><link>https://www.pennhighlands.edu/news</link></item></rss>')).toEqual([]);
  });
  it('bounds records, deduplicates URLs and escapes retrieved content in the report', () => {
    const xml = '<rss>'+Array.from({length:50},(_,i)=>`<item><title>Story ${i}</title><link>https://www.pennhighlands.edu/${i}</link><pubDate>Mon, 12 Oct 2026 15:58:33 +0000</pubDate></item>`).join('')+'</rss>';
    const records = extractProbeRecords('penn-highlands',xml);
    expect(records).toHaveLength(12);
    records[0].title='<script>alert(1)</script>';
    const html = renderProbeReport({checkedAt:'2026-10-13',host:'local',results:[{source:'penn-highlands',method:'http',httpStatus:200,bytes:100,elapsedMs:5,outcome:'records-found',records,error:null}]});
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain("default-src 'none'");
  });
});
