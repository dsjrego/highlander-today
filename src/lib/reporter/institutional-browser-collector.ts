import { createHash } from 'node:crypto';
import type { BrowserCollectedItem } from './local-browser-collector';

export type InstitutionalSource = 'cambria-minutes' | 'penndot-district-9';
export type InstitutionalRecord = {
  title: string;
  url: string;
  dateText: string;
  excerpt?: string;
};

export function detectInstitutionalSource(sourceUrl: string): InstitutionalSource | null {
  const url = new URL(sourceUrl);
  if (url.hostname === 'www.cambriacountypa.gov' && url.pathname === '/resources/meeting-minutes/') {
    return 'cambria-minutes';
  }
  if (url.hostname === 'www.pa.gov' && url.pathname === '/agencies/penndot/news-and-media/newsroom/district-9') {
    return 'penndot-district-9';
  }
  return null;
}

function calendarDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString() : null;
}

function publicationDate(text: string) {
  const numeric = text.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (numeric) return calendarDate(Number(numeric[3]), Number(numeric[1]), Number(numeric[2]));
  const named = text.match(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})$/);
  if (!named) return null;
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return calendarDate(Number(named[3]), months.indexOf(named[1]) + 1, Number(named[2]));
}

export function normalizeInstitutionalRecords(
  family: InstitutionalSource,
  records: InstitutionalRecord[],
  publisher: string | null
): BrowserCollectedItem[] {
  const items = new Map<string, BrowserCollectedItem>();
  for (const record of records) {
    let url: URL;
    try { url = new URL(record.url); } catch { continue; }
    if (url.protocol !== 'https:' || url.username || url.password) continue;
    const title = record.title.replace(/\s+/g, ' ').trim();
    const publishedAt = publicationDate(record.dateText.trim());
    if (!title || !publishedAt) continue;
    let meetingDate: string | null = null;
    if (family === 'cambria-minutes') {
      if (url.hostname !== 'www.cambriacountypa.gov' || !/^\/download\/\d+\/minutes-\d{4}\/\d+\/[^/]+\.pdf$/.test(url.pathname)) continue;
      const date = title.match(/^Minutes (\d{2})-(\d{2})-(\d{2})$/);
      if (!date) continue;
      meetingDate = calendarDate(2000 + Number(date[3]), Number(date[1]), Number(date[2]));
      if (!meetingDate || meetingDate > publishedAt) continue;
    } else {
      if (url.hostname !== 'www.pa.gov' || !/^\/agencies\/penndot\/news-and-media\/newsroom\/district-9\/\d{4}\/[^/]+$/.test(url.pathname)) continue;
      // Publisher county tags omit some new Cambria releases; inspect the text too.
      if (!/\bCambria\b/i.test(`${title} ${record.excerpt || ''}`)) continue;
    }
    url.hash = '';
    url.search = '';
    const canonicalUrl = url.toString();
    items.set(canonicalUrl, {
      dedupeKey: canonicalUrl.length <= 251 ? `url:${canonicalUrl}` : `url-sha256:${createHash('sha256').update(canonicalUrl).digest('hex')}`,
      canonicalUrl,
      title: (family === 'cambria-minutes' ? `Cambria County commissioners — ${title}` : title).slice(0,300),
      publishedAt,
      publisher,
      excerpt: record.excerpt?.trim().slice(0, 2000) || (meetingDate ? `Official commissioners minutes; meeting date ${meetingDate.slice(0, 10)}. Read the linked PDF before making claims.` : 'Official PennDOT District 9 release; read the linked release before drafting.'),
      contentText: family === 'penndot-district-9' ? record.excerpt?.trim().slice(0, 12000) || null : null,
      metadataJson: {
        format: family === 'cambria-minutes' ? 'PDF' : 'HTML',
        extractionMode: family,
        datePrecision: 'day',
        dateBasis: family === 'cambria-minutes' ? 'publisher-upload-date' : 'publisher-release-date',
        ...(meetingDate ? { meetingDate, documentTextRequired: true } : {}),
        coverageCounty: 'Cambria',
      },
    });
  }
  return [...items.values()].sort((a,b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0,12);
}

// This callback is serialized into the browser; keep it self-contained and read-only.
export function readPennDotRenderedRecords(): InstitutionalRecord[] {
  const records: InstitutionalRecord[] = [];
  function scan(root: Document | ShadowRoot) {
    for (const element of Array.from(root.querySelectorAll('*'))) {
      if (element.tagName === 'ATOMIC-RESULT' && element.shadowRoot) {
        const content = element.shadowRoot;
        const anchor = content.querySelector<HTMLAnchorElement>('atomic-result-link a[href]');
        const date = content.querySelector('atomic-result-date');
        const description = content.querySelector('atomic-result-text[field="copapwpdescription"]');
        if (anchor) records.push({ title: anchor.textContent?.trim() || '', url: anchor.href, dateText: date?.textContent?.trim() || '', excerpt: description?.textContent?.trim() || '' });
      } else if (element.shadowRoot) scan(element.shadowRoot);
    }
  }
  scan(document);
  return records;
}

export async function collectInstitutionalBrowserItems(page: any, sourceUrl: string, publisher: string | null) {
  const family = detectInstitutionalSource(sourceUrl);
  if (!family) return null;
  let records: InstitutionalRecord[];
  if (family === 'penndot-district-9') {
    await page.getByRole('heading', { name: /Results 1-/ }).waitFor({ timeout: 30000 });
    records = await page.evaluate(readPennDotRenderedRecords);
  } else {
    await page.getByRole('link', { name: /Board of Commissioners$/ }).first().click();
    await page.getByRole('link', { name: new RegExp(`Minutes ${new Date().getFullYear()}$`) }).first().click();
    await page.locator('.wpfd-file-link').first().waitFor({ timeout: 30000 });
    const ids: string[] = await page.locator('.wpfd-file-link').evaluateAll((nodes: Element[]) => nodes.filter(el => /^Minutes \d{2}-\d{2}-\d{2}$/.test(el.textContent?.trim() || '')).map(el => el.getAttribute('data-id')).filter(id => id && /^\d+$/.test(id)).slice(0,8));
    records = [];
    for (const id of ids) {
      await page.locator(`.wpfd-file-link[data-id="${id}"]`).click();
      const detail = page.locator(`.dropblock[data-id="${id}"]`);
      await detail.waitFor({ state: 'visible', timeout: 15000 });
      records.push(await detail.evaluate((el: Element) => ({
        title: el.querySelector('h3')?.textContent?.trim() || '',
        url: el.querySelector('a.wpfd_downloadlink')?.getAttribute('href') || '',
        dateText: el.querySelector('.file-dated')?.textContent?.replace('Date added:', '').trim() || '',
      })));
      await detail.locator('.wpfd-close').click();
    }
  }
  const items = normalizeInstitutionalRecords(family, records, publisher);
  if (!items.length) throw new Error(`No validated ${family} records extracted; refusing generic navigation fallback.`);
  return items;
}
