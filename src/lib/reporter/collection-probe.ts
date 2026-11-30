import { parseDocument } from 'htmlparser2';

/** Capture-only experiment. Does not import persistence or production collectors. */
export const COLLECTION_PROBE_SOURCES = {
  pacast: { label: 'PAcast', url: 'https://pacast.com/', format: 'HTML' },
  'penn-highlands': { label: 'Penn Highlands', url: 'https://www.pennhighlands.edu/feed/', format: 'RSS' },
  'cambria-heights': { label: 'Cambria Heights', url: 'https://www.chsd1.org/apps/news/rss?categoryid=23497', format: 'RSS' },
} as const;
export type ProbeSource = keyof typeof COLLECTION_PROBE_SOURCES;
export type ProbeMethod = 'http' | 'curl' | 'browser';
export type ProbeRecord = {
  title: string;
  url: string;
  sourceDate: string;
  dateBasis: 'publisher-feed-date' | 'listed-advisory-date' | 'listed-media-date';
  location: string | null;
  excerpt: string | null;
};
export type ProbeResult = {
  source: ProbeSource;
  method: ProbeMethod;
  httpStatus: number | null;
  elapsedMs: number;
  bytes: number;
  outcome: 'records-found' | 'no-records' | 'access-failed' | 'error';
  records: ProbeRecord[];
  error: string | null;
};
type Node = ReturnType<typeof parseDocument>['children'][number];
const children = (node: Node): Node[] => 'children' in node ? node.children : [];
const nodes = (node: Node): Node[] => [node, ...children(node).flatMap(nodes)];
const tag = (node: Node, name: string) => 'attribs' in node && node.name === name;
function text(node: Node): string {
  if ('attribs' in node && ['script', 'style', 'nav', 'footer'].includes(node.name)) return '';
  return node.type === 'text' ? node.data : children(node).map(text).join(' ');
}
const clean = (value: string) => value.replace(/\s+/g, ' ').trim();
const content = (node: Node, name: string) => clean(children(node).filter(n => tag(n, name)).map(text).join(' '));
function officialLink(value: string, base: string): string | null {
  try {
    const url = new URL(value, base);
    if (url.hostname !== new URL(base).hostname || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    // Edlio advertises http links; preserve publisher identity while using HTTPS.
    url.protocol = 'https:';
    url.hash = '';
    return url.toString();
  } catch { return null; }
}
function day(value: string): string | null {
  const match = value.match(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})$/);
  if (!match) return null;
  const month = ['January','February','March','April','May','June','July','August','September','October','November','December'].indexOf(match[1]);
  const date = new Date(Date.UTC(Number(match[3]), month, Number(match[2])));
  return date.getUTCMonth() === month && date.getUTCDate() === Number(match[2]) ? date.toISOString().slice(0,10) : null;
}

/** Same parser for HTTP, curl and rendered HTML: access is the independent variable. */
export function extractProbeRecords(source: ProbeSource, body: string): ProbeRecord[] {
  const spec = COLLECTION_PROBE_SOURCES[source];
  const dom = parseDocument(body, { xmlMode: spec.format === 'RSS', decodeEntities: true });
  const records: ProbeRecord[] = [];
  for (const node of nodes(dom)) {
    if (records.length >= 12) break;
    if (spec.format === 'RSS' && tag(node, 'item')) {
      const title = clean(text(parseDocument(content(node, 'title'))));
      const url = officialLink(content(node, 'link'), spec.url);
      const rawDate = content(node, 'pubDate');
      const date = rawDate ? new Date(rawDate) : null;
      if (!title || !url || !date || Number.isNaN(date.getTime())) continue;
      // Descriptions can themselves be HTML/CDATA, including numeric entities.
      const excerpt = clean(text(parseDocument(content(node, 'description')))).slice(0, 1200) || null;
      records.push({ title: title.slice(0,300), url, sourceDate: date.toISOString(), dateBasis: 'publisher-feed-date', location: null, excerpt });
    } else if (source === 'pacast' && tag(node, 'section') && 'attribs' in node && node.attribs.id === 'banner') {
      const descendants = nodes(node);
      const heading = descendants.find(n => tag(n,'h2'));
      const paragraph = descendants.find(n => tag(n,'p'));
      const anchor = descendants.find(n => 'attribs' in n && n.name === 'a' && /^(?:a|m)\?p=\d+$/.test(n.attribs.href || ''));
      const title = heading ? clean(text(heading)) : '';
      const dateLocation = paragraph ? clean(text(paragraph)) : '';
      const dateText = dateLocation.match(/^[A-Za-z]+ \d{1,2}, \d{4}/)?.[0] || '';
      const date = day(dateText);
      const url = anchor && 'attribs' in anchor ? officialLink(anchor.attribs.href, spec.url) : null;
      if (!title || !date || !url) continue;
      records.push({ title: title.slice(0,300), url, sourceDate: date,
        dateBasis: new URL(url).pathname === '/a' ? 'listed-advisory-date' : 'listed-media-date',
        location: dateLocation.slice(dateText.length).replace(/^\s*-\s*/, '').trim() || null, excerpt: null });
    }
  }
  return records.filter((record,index) => records.findIndex(other => other.url === record.url) === index);
}

export function assessProbeResult(httpStatus: number | null, records: ProbeRecord[], error: string | null): ProbeResult['outcome'] {
  if (error) return 'error';
  if (httpStatus === null || httpStatus < 200 || httpStatus >= 300) return 'access-failed';
  return records.length ? 'records-found' : 'no-records';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]!));
}
export function renderProbeReport(report: { checkedAt: string; host: string; results: ProbeResult[] }): string {
  const e = escapeHtml;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>Collection method experiment</title><style>body{font:16px system-ui;max-width:1100px;margin:32px auto;padding:0 20px;color:#17243a;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;min-width:680px}th,td{padding:10px;text-align:left;border-bottom:1px solid #ccc}th{background:#eee}a{color:#174b83}small{display:block}article{margin:32px 0}li{margin:12px 0}code{overflow-wrap:anywhere}.table{overflow-x:auto}</style>
<h1>Collection method experiment</h1><p>Host: <strong>${e(report.host)}</strong> · ${e(report.checkedAt)}</p>
<p>Public-source discovery only. Records are leads, not verified article evidence. No ingestion, drafting or publication.</p>
<p>Methods: <strong>http</strong> uses the existing production request header; <strong>curl</strong> uses curl defaults; <strong>browser</strong> uses sandboxed headless Chromium.</p>
<div class="table" role="region" aria-label="Method comparison; scroll horizontally on narrow screens" tabindex="0"><table><caption>HTTP, curl and browser comparison</caption><thead><tr><th scope="col">Source</th><th scope="col">Method</th><th scope="col">HTTP</th><th scope="col">Result</th><th scope="col">Records</th><th scope="col">Time</th></tr></thead><tbody>${report.results.map(r => `<tr><td>${e(COLLECTION_PROBE_SOURCES[r.source].label)}</td><td>${e(r.method)}</td><td>${r.httpStatus ?? '—'}</td><td>${e(r.outcome)}</td><td>${r.records.length}</td><td>${r.elapsedMs} ms</td></tr>`).join('')}</tbody></table></div>
${report.results.map(r => `<article><h2>${e(COLLECTION_PROBE_SOURCES[r.source].label)} — ${e(r.method)}</h2>${r.error ? `<p>${e(r.error)}</p>` : ''}<ul>${r.records.map(i => `<li><a href="${e(i.url)}" target="_blank" rel="noreferrer">${e(i.title)}</a><small>${e(i.sourceDate)} · ${e(i.dateBasis)}${i.location ? ` · ${e(i.location)}` : ''}</small>${i.excerpt ? `<p>${e(i.excerpt)}</p>` : ''}</li>`).join('')}</ul></article>`).join('')}</html>`;
}
