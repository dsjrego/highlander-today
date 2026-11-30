import { execFile } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { isPrivateNetworkAddress, fetchPublicHttpUrl, readResponseBytes, validatePublicHttpUrl } from '../src/lib/security/safe-fetch';
import { COLLECTION_PROBE_SOURCES, assessProbeResult, extractProbeRecords, renderProbeReport, type ProbeMethod, type ProbeResult, type ProbeSource } from '../src/lib/reporter/collection-probe';

const runFile = promisify(execFile);
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT = 25_000;
// Exact current production-fetch header, to keep that comparison reproducible.
const HTTP_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
function arg(name: string, fallback: string) {
  return process.argv.slice(2).find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3) || fallback;
}
function options() {
  const allowed = ['sources', 'methods', 'host-label', 'output', 'json-stdout', 'help'];
  for (const value of process.argv.slice(2)) {
    if (!allowed.includes(value.replace(/^--/, '').split('=')[0])) throw new Error('Unknown argument; use --help.');
  }
  const sources = [...new Set(arg('sources', 'pacast,penn-highlands,cambria-heights').split(','))];
  const methods = [...new Set(arg('methods', 'http,curl,browser').split(','))];
  if (sources.some(source => !Object.prototype.hasOwnProperty.call(COLLECTION_PROBE_SOURCES, source))) throw new Error('Use only the documented, allowlisted source names.');
  if (methods.some(method => !['http','curl','browser'].includes(method))) throw new Error('Methods must be http, curl or browser.');
  const host = arg('host-label', 'local');
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(host)) throw new Error('Host label must contain 1–60 letters, digits, underscores or hyphens.');
  return { sources: sources as ProbeSource[], methods: methods as ProbeMethod[], host,
    output: path.resolve(arg('output', '.tmp/collection-probes')) };
}
async function pinnedAddress(url: string) {
  await validatePublicHttpUrl(url);
  const addresses = await lookup(new URL(url).hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(a => isPrivateNetworkAddress(a.address))) throw new Error('Non-public source address refused.');
  const address = addresses.find(a => a.family === 4);
  if (!address) throw new Error('This bounded experiment requires a public IPv4 address.');
  return address.address;
}
async function capture(source: ProbeSource, method: ProbeMethod, directory: string): Promise<ProbeResult> {
  const started = Date.now();
  const url = COLLECTION_PROBE_SOURCES[source].url;
  let body = '', httpStatus: number | null = null, error: string | null = null;
  try {
    if (method === 'http') {
      const response = await fetchPublicHttpUrl(url, { headers: { 'user-agent': HTTP_AGENT, accept: '*/*' }, signal: AbortSignal.timeout(TIMEOUT) }, 0);
      httpStatus = response.status;
      body = Buffer.from(await readResponseBytes(response, MAX_BYTES)).toString('utf8');
    } else if (method === 'curl') {
      const address = await pinnedAddress(url);
      const result = await runFile('curl', ['--compressed','--silent','--show-error','--noproxy','*','--connect-timeout','10','--max-time','25',
        '--max-filesize',String(MAX_BYTES),'--proto','=https','--resolve',`${new URL(url).hostname}:443:${address}`,
        '--write-out','\n%{http_code}',url], { maxBuffer: MAX_BYTES + 32, timeout: TIMEOUT + 2000 });
      const divider = result.stdout.lastIndexOf('\n');
      httpStatus = Number(result.stdout.slice(divider + 1)) || null;
      body = result.stdout.slice(0,divider);
    } else {
      const address = await pinnedAddress(url);
      const browser = await chromium.launch({ headless: true, chromiumSandbox: true, timeout: TIMEOUT,
        env: { PATH:process.env.PATH || '', HOME:process.env.HOME || '/tmp', LANG:'C.UTF-8',
          ...(process.env.PLAYWRIGHT_BROWSERS_PATH ? {PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH} : {}) },
        args: [`--host-resolver-rules=MAP ${new URL(url).hostname} ${address}, MAP * ~NOTFOUND`] });
      try {
        const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false, viewport: { width:1280,height:900 } });
        await context.routeWebSocket('**/*', socket => socket.close());
        let requestCount = 0;
        await context.route('**/*', async route => {
          const request = route.request();
          const target = new URL(request.url());
          // Keep the pilot source-bound, read-only and small. No third-party trackers or media.
          if (++requestCount > 60 || target.protocol !== 'https:' || target.hostname !== new URL(url).hostname ||
              target.port || target.username || target.password || request.method() !== 'GET' ||
              ['image','media','font'].includes(request.resourceType())) return route.abort();
          return route.continue();
        });
        const page = await context.newPage();
        page.setDefaultTimeout(TIMEOUT);
        const timer = setTimeout(() => { void browser.close(); }, TIMEOUT + 3000);
        try {
          const response = await page.goto(url, { waitUntil:'domcontentloaded', timeout:TIMEOUT });
          httpStatus = response?.status() ?? null;
          if (source === 'pacast' && httpStatus === 200) await page.locator('section#banner h2').first().waitFor({timeout:3000});
          // For XML, use response text rather than Chromium's XML viewer markup.
          body = COLLECTION_PROBE_SOURCES[source].format === 'RSS' ? await response?.text() || '' : await page.content();
          if (Buffer.byteLength(body) > MAX_BYTES) throw new Error('Rendered response exceeds 2 MB.');
          if (source === 'pacast') await page.screenshot({ path:path.join(directory,`${source}-${method}.png`), timeout:3000 });
        } finally { clearTimeout(timer); }
      } finally { await browser.close(); }
    }
  } catch (caught) {
    // Avoid dumping browser traces, process environment, command stderr or response bodies into logs.
    const message = caught instanceof Error ? caught.message : 'Collection failed.';
    const detail = message.match(/(?:Failed to move to new namespace|Check failed:|No usable sandbox|Operation not permitted|Executable doesn't exist)[^\n]*/)?.[0];
    error = [message.split('\n')[0], detail].filter(Boolean).join(' — ').slice(0,300);
    await fs.writeFile(path.join(directory,`${source}-${method}.diagnostic.txt`),message.slice(0,16000),{mode:0o600});
  }
  const records = !error && httpStatus !== null && httpStatus >= 200 && httpStatus < 300 ? extractProbeRecords(source,body) : [];
  if (body) await fs.writeFile(path.join(directory,`${source}-${method}.body.txt`),body,{mode:0o600});
  return { source,method,httpStatus,elapsedMs:Date.now()-started,bytes:Buffer.byteLength(body),records,error,
    outcome:assessProbeResult(httpStatus,records,error) };
}
async function main() {
  if (process.argv.includes('--help')) {
    console.log('Capture-only collection experiment. No database, ingestion or AI calls.\n--sources=pacast,penn-highlands,cambria-heights\n--methods=http,curl,browser\n--host-label=local|docker-local|aws-pilot\n--output=.tmp/collection-probes\nOutputs a unique run directory containing report.json, report.html and bounded evidence.');
    return;
  }
  const config = options();
  const checkedAt = new Date().toISOString();
  const directory = path.join(config.output,`${checkedAt.replace(/[:.]/g,'-')}-${config.host}`);
  await fs.mkdir(directory,{recursive:true,mode:0o700});
  const results: ProbeResult[] = [];
  for (const source of config.sources) for (const method of config.methods) {
    const result = await capture(source,method,directory);
    results.push(result);
    console.log(JSON.stringify({source,method,outcome:result.outcome,httpStatus:result.httpStatus,records:result.records.length,elapsedMs:result.elapsedMs}));
  }
  const report = { checkedAt, host:config.host, scope:'Public-source capture only; no ingestion, model calls or publication.',
    browserSandboxRequired:true, results };
  await fs.writeFile(path.join(directory,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
  await fs.writeFile(path.join(directory,'report.html'),renderProbeReport(report),{mode:0o600});
  console.log(JSON.stringify({ report:path.join(directory,'report.html'), evidence:path.join(directory,'report.json') }));
  if (process.argv.includes('--json-stdout')) console.log(`COLLECTION_PROBE_REPORT ${JSON.stringify(report)}`);
  if (!results.some(r => r.outcome === 'records-found')) process.exitCode = 2;
}
void main().catch(error => { console.error(error instanceof Error ? error.message.split('\n')[0] : 'Probe failed.'); process.exitCode=1; });
