import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
function option(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}
const environment = option('--environment');
const credentialFile = option('--credential-file');
const expectedHost = 'ep-tiny-darkness-aesq40rw-pooler.c-2.us-east-2.aws.neon.tech';
if (!['local', 'production'].includes(environment)) {
  process.stderr.write('Select --environment local or production. No query was run.\n');
  process.exit(1);
}

try {
  let connection = process.env[environment === 'production' ? 'HIGHLANDER_PRODUCTION_DATABASE_URL' : 'HIGHLANDER_LOCAL_DATABASE_URL'];
  if (credentialFile) {
    const expanded = credentialFile.startsWith('~/') ? path.join(os.homedir(), credentialFile.slice(2)) : credentialFile;
    const candidates = readFileSync(expanded, 'utf8').match(/postgres(?:ql)?:\/\/[^\s"'`<>]+/g) || [];
    connection = candidates.find((candidate) => {
      try {
        const url = new URL(candidate);
        return environment === 'production' ? url.hostname === expectedHost && url.pathname === '/neondb'
          : ['127.0.0.1', 'localhost'].includes(url.hostname) && url.port === '5433' && url.pathname === '/highlander_today';
      } catch { return false; }
    });
  }
  if (!connection) throw new Error('No matching credential. Inject the explicit environment URL or supply --credential-file.');
  const url = new URL(connection);
  const valid = environment === 'production' ? url.hostname === expectedHost && url.pathname === '/neondb'
    : ['127.0.0.1', 'localhost'].includes(url.hostname) && url.port === '5433' && url.pathname === '/highlander_today';
  if (!valid) throw new Error('Connection identity does not match the selected environment. No query was run.');
  const endpoint = environment === 'production' ? `endpoint=${url.hostname.split('.')[0].replace(/-pooler$/, '')} ` : '';
  const env = {
    ...process.env,
    PGHOST: url.hostname, PGPORT: url.port || '5432', PGDATABASE: url.pathname.slice(1),
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: environment === 'production' ? 'require' : 'disable', PGCONNECT_TIMEOUT: '10',
    PGOPTIONS: `${endpoint}-c default_transaction_read_only=on -c statement_timeout=10000`,
  };
  const query = `BEGIN READ ONLY;
SELECT json_build_object('database', current_database(), 'readOnly', current_setting('transaction_read_only'), 'serverVersion', current_setting('server_version'), 'highlanderPresent', EXISTS (SELECT 1 FROM communities WHERE slug = 'highlander-today'));
ROLLBACK;`;
  const result = spawnSync('psql', ['-X', '-w', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], { env, input: query, encoding: 'utf8', timeout: 20000 });
  if (result.status !== 0 || result.error) throw new Error('Database identity check failed. Check connectivity, psql availability, and the selected secret; credentials were not printed.');
  const identity = JSON.parse(result.stdout.trim());
  if (identity.readOnly !== 'on' || !identity.highlanderPresent) throw new Error('Connected database did not confirm read-only Highlander identity.');
  process.stdout.write(`${environment} ${url.hostname}\n${JSON.stringify(identity)}\n`);
} catch (error) {
  // Never forward raw client errors or connection strings.
  const safe = error instanceof Error && !/postgres(?:ql)?:\/\//.test(error.message) ? error.message : 'Database check failed; credentials were not printed.';
  process.stderr.write(`${safe}\n`);
  process.exitCode = 1;
}
