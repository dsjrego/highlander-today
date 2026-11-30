import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

// Fixed SELECT inventory; never imports application services that can mutate data.
const expectedHost = 'ep-tiny-darkness-aesq40rw-pooler.c-2.us-east-2.aws.neon.tech';
const args = process.argv.slice(2);
const credentialIndex = args.indexOf('--credential-file');
try {
  let connection = process.env.HIGHLANDER_PRODUCTION_DATABASE_URL;
  if (credentialIndex >= 0) {
    const filename = args[credentialIndex + 1];
    if (!filename) throw new Error('Explicit credential file value required.');
    const expanded = filename.startsWith('~/') ? path.join(os.homedir(), filename.slice(2)) : filename;
    connection = (readFileSync(expanded, 'utf8').match(/postgres(?:ql)?:\/\/[^\s"'`<>]+/g) || []).find(value => {
      try { const u = new URL(value); return u.hostname === expectedHost && u.pathname === '/neondb'; } catch { return false; }
    });
  }
  if (!connection) throw new Error('Inject HIGHLANDER_PRODUCTION_DATABASE_URL or supply --credential-file.');
  const url = new URL(connection);
  if (url.hostname !== expectedHost || url.pathname !== '/neondb') throw new Error('Production connection does not match the reviewed endpoint.');
  const env = { ...process.env, PGHOST: expectedHost, PGPORT: url.port || '5432', PGDATABASE: 'neondb',
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: 'require', PGCONNECT_TIMEOUT: '10',
    PGOPTIONS: 'endpoint=ep-tiny-darkness-aesq40rw -c default_transaction_read_only=on -c statement_timeout=30000',
  };
  const query = readFileSync(new URL('./sql/audit-reporter-sources.sql', import.meta.url), 'utf8');
  const result = spawnSync('psql', ['-X','-w','-q','-A','-t','-v','ON_ERROR_STOP=1'], {
    env, input: `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SET TIME ZONE 'UTC';\n${query}\nROLLBACK;`, encoding: 'utf8', timeout: 60000,
  });
  if (result.status !== 0 || result.error) throw new Error('Read-only audit failed; check psql/connectivity/schema. Raw client errors and credentials were suppressed.');
  const evidence = JSON.parse(result.stdout.trim());
  if (evidence.database !== 'neondb' || evidence.readOnly !== 'on' || evidence.tenantCount !== 1) throw new Error('Database/read-only/tenant identity was not confirmed.');
  const directory = path.join(os.homedir(), '.local/share/highlander-today/source-audits', evidence.checkedAt.slice(0,10));
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const filename = path.join(directory, `inventory-${evidence.checkedAt.replace(/[^0-9TZ]/g,'')}.json`);
  writeFileSync(filename, JSON.stringify(evidence,null,2)+'\n', { mode: 0o600, flag: 'wx' });
  console.log(JSON.stringify({ checkedAt: evidence.checkedAt, database: evidence.database, readOnly: evidence.readOnly,
    sourceCount: evidence.sources.length, fetchTotals: evidence.fetchTotals, evidenceFile: filename }, null, 2));
} catch (error) {
  const safe = error instanceof Error && !/postgres(?:ql)?:\/\//.test(error.message) ? error.message : 'Audit failed; credentials were not printed.';
  console.error(safe); process.exitCode = 1;
}
