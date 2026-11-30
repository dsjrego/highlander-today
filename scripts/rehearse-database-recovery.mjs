import { readFileSync, mkdirSync, openSync, closeSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

// This operator command never restores to a supplied URL. Its only restore
// destination is a new, temporary, localhost Docker database owned by this run.
const credentialIndex = process.argv.indexOf('--credential-file');
const credentialFile = process.argv[credentialIndex + 1];
if (credentialIndex < 0 || !credentialFile) throw new Error('Explicit --credential-file is required.');
const expectedHost = 'ep-tiny-darkness-aesq40rw-pooler.c-2.us-east-2.aws.neon.tech';
const saved = readFileSync(credentialFile.startsWith('~/') ? path.join(os.homedir(), credentialFile.slice(2)) : credentialFile, 'utf8');
const credential = (saved.match(/postgres(?:ql)?:\/\/[^\s"'`<>]+/g) || []).find((value) => {
  try { const u = new URL(value); return u.hostname === expectedHost && u.pathname === '/neondb'; } catch { return false; }
});
if (!credential) throw new Error('No matching production credential; no operation performed.');
const source = new URL(credential);
const image = 'pgvector/pgvector:0.8.0-pg17';
const id = randomUUID().slice(0, 8);
const database = `highlander_recovery_${id}`;
const container = `highlander-recovery-${id}`;
const sourceContainer = `${container}-snapshot`;
const port = '55434';
const directory = path.join(os.homedir(), '.local/share/highlander-today/recovery', id);
mkdirSync(directory, { recursive: true, mode: 0o700 });
const backupFile = path.join(directory, 'production.dump');
const logFile = path.join(directory, 'rehearsal.log');
const log = openSync(logFile, 'wx', 0o600);
const password = randomBytes(32).toString('hex');
const remoteEnv = { ...process.env,
  PGHOST: source.hostname.replace('-pooler.', '.'), PGPORT: source.port || '5432', PGDATABASE: 'neondb',
  PGUSER: decodeURIComponent(source.username), PGPASSWORD: decodeURIComponent(source.password),
  PGSSLMODE: 'require', PGCONNECT_TIMEOUT: '10',
  PGOPTIONS: '-c default_transaction_read_only=on -c statement_timeout=60000',
};
const clientArgs = ['run', '--rm', '--interactive', ...['PGHOST','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGSSLMODE','PGCONNECT_TIMEOUT','PGOPTIONS'].flatMap((name) => ['--env', name]), image];
let created = false;
let session;
const timings = {};
function command(args, options = {}) {
  const result = spawnSync('docker', args, { encoding: 'utf8', timeout: 120000, ...options, stdio: ['pipe', 'pipe', log] });
  if (result.status !== 0 || result.error) throw new Error('Docker recovery step failed; protected diagnostics saved.');
  return result.stdout.trim();
}
function queryReader(child) {
  const values = []; const pending = [];
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.trim()) return;
    const waiter = pending.shift(); if (waiter) waiter.resolve(line); else values.push(line);
  });
  let ended = false;
  child.on('exit', () => { ended = true; for (const waiter of pending.splice(0)) waiter.reject(new Error('Source read-only session ended.')); });
  return (sql) => {
    if (ended) return Promise.reject(new Error('Source session unavailable.'));
    child.stdin.write(`${sql}\n`);
    if (values.length) return Promise.resolve(values.shift());
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { child.kill(); reject(new Error('Source query timeout.')); }, 70000);
      pending.push({ resolve: (value) => { clearTimeout(timer); resolve(value); }, reject: (error) => { clearTimeout(timer); reject(error); } });
    });
  };
}
const quote = (value) => `"${value.replaceAll('"', '""')}"`;
const fingerprint = (table) => `SELECT json_build_object('count',count(*),'fingerprint',md5(coalesce(string_agg(md5(row_to_json(t)::text),'' ORDER BY md5(row_to_json(t)::text)),''))) FROM public.${quote(table)} t;`;
try {
  const started = Date.now();
  command(['image', 'inspect', image]);
  session = spawn('docker', [...clientArgs.slice(0, -1), '--name', sourceContainer, image, 'psql', '-X', '-w', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], { env: remoteEnv, stdio: ['pipe','pipe',log] });
  const query = queryReader(session);
  const identity = JSON.parse(await query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SET TIME ZONE 'UTC'; SELECT json_build_object('database',current_database(),'readOnly',current_setting('transaction_read_only'),'major',current_setting('server_version_num')::int / 10000,'vector',(SELECT extversion FROM pg_extension WHERE extname='vector'),'highlander',EXISTS(SELECT 1 FROM communities WHERE slug='highlander-today'),'extensions',(SELECT json_agg(extname) FROM pg_extension));"));
  if (identity.database !== 'neondb' || identity.readOnly !== 'on' || identity.major !== 17 || identity.vector !== '0.8.0' || !identity.highlander || identity.extensions.some((name) => !['plpgsql','vector'].includes(name))) throw new Error('Source environment/version/extensions differ from reviewed recovery target.');
  const snapshot = await query('SELECT pg_export_snapshot();');
  if (!/^[0-9A-F-]+$/i.test(snapshot)) throw new Error('Unexpected snapshot identifier.');
  const tables = JSON.parse(await query("SELECT json_agg(tablename ORDER BY tablename) FROM pg_tables WHERE schemaname='public';"));
  const expected = {};
  for (const table of tables) expected[table] = JSON.parse(await query(fingerprint(table)));
  const backupStart = Date.now();
  const backup = openSync(backupFile, 'wx', 0o600);
  const dump = spawnSync('docker', [...clientArgs, 'pg_dump', '--format=custom', '--no-owner', '--no-privileges', `--snapshot=${snapshot}`], { env: remoteEnv, stdio: ['ignore', backup, log], timeout: 120000 });
  closeSync(backup);
  if (dump.status !== 0 || dump.error) throw new Error('Read-only backup failed; protected diagnostics saved.');
  timings.backupSeconds = (Date.now() - backupStart) / 1000;
  session.stdin.end('ROLLBACK;\n');
  const restoreStart = Date.now();
  command(['run','--detach','--rm','--name',container,'--tmpfs','/var/lib/postgresql/data','--env',`POSTGRES_DB=${database}`,'--env','POSTGRES_PASSWORD','--publish',`127.0.0.1:${port}:5432`,image], { env: { ...process.env, POSTGRES_PASSWORD: password } });
  created = true;
  let ready = false;
  for (let attempt=0; attempt<40; attempt++) {
    const check = spawnSync('docker',['exec',container,'pg_isready','-h','127.0.0.1','-U','postgres','-d',database],{stdio:'ignore'});
    if (check.status===0) { ready=true; break; }
    await new Promise((resolve)=>setTimeout(resolve,500));
  }
  if (!ready) throw new Error('Isolated restore database did not become ready.');
  const archive = readFileSync(backupFile);
  command(['exec','--interactive',container,'pg_restore','--exit-on-error','--no-owner','--no-privileges','--host','127.0.0.1','--username','postgres','--dbname',database], { input: archive });
  timings.restoreSeconds = (Date.now() - restoreStart) / 1000;
  const localQuery = (sql) => JSON.parse(command(['exec','--interactive',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-U','postgres','-d',database], { input: `BEGIN READ ONLY; SET TIME ZONE 'UTC'; ${sql}\nROLLBACK;` }));
  const restoredTables = localQuery("SELECT json_agg(tablename ORDER BY tablename) FROM pg_tables WHERE schemaname='public';");
  if (JSON.stringify(restoredTables)!==JSON.stringify(tables)) throw new Error('Restored table inventory differs.');
  for (const table of tables) if (JSON.stringify(localQuery(fingerprint(table)))!==JSON.stringify(expected[table])) throw new Error(`Restored row count/fingerprint differs: ${table}`);
  const appEnv = { ...process.env, DATABASE_URL: `postgresql://postgres:${password}@127.0.0.1:${port}/${database}?sslmode=disable`, TS_NODE_COMPILER_OPTIONS: JSON.stringify({module:'CommonJS',moduleResolution:'node'}) };
  const application = spawnSync(process.execPath, ['-r','ts-node/register/transpile-only','-e', `const {db}=require('./src/lib/db.ts'); (async()=>{await db.$transaction(async tx=>{await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY'); await tx.community.findMany({select:{id:true,slug:true,domains:{select:{domain:true,status:true}}}}); await tx.article.findFirst({select:{id:true,status:true,publishedAt:true}}); await tx.reporterRun.findFirst({select:{id:true,status:true,linkedArticleId:true}}); await tx.reporterMonitoredSource.findFirst({select:{id:true,status:true}});}); console.log('Application read-only Prisma checks passed');})().catch(()=>{console.error('Application read check failed');process.exitCode=1;}).finally(()=>db.$disconnect());`], { env: appEnv, encoding:'utf8', stdio:['ignore','pipe',log], timeout:30000 });
  if (application.status!==0) throw new Error('Restored application compatibility check failed.');
  timings.totalSeconds = (Date.now()-started)/1000;
  const receipt = { date:new Date().toISOString(), source:{host:remoteEnv.PGHOST,database:'neondb',major:17,vector:'0.8.0',readOnly:true}, backupFile, bytes:archive.length, sha256:createHash('sha256').update(archive).digest('hex'), tablesVerified:tables.length, rowsVerified:Object.values(expected).reduce((sum,t)=>sum+Number(t.count),0), comparison:'same-snapshot row counts and order-independent row fingerprints for every public table', applicationReadOnlyChecks:'passed', timings, limitations:['Logical database recovery only; provider PITR/retention and uploaded-object recovery unverified','Owner/grant restoration excluded; production cutover not exercised'] };
  writeFileSync(path.join(directory,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
  console.log(JSON.stringify(receipt,null,2));
} catch (error) {
  console.error(`${error.message}\nProtected diagnostics: ${logFile}`);
  process.exitCode=1;
} finally {
  if (session && !session.killed) session.kill();
  spawnSync('docker', ['rm','--force',sourceContainer], { stdio:'ignore' });
  if (created) command(['rm','--force',container]);
  closeSync(log);
}
