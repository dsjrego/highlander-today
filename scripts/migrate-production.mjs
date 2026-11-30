// Apply committed Prisma migrations to the Highlander production database (Neon).
//
// Usage (operator runs this; credentials are never printed):
//   npm run db:migrate:production -- --credential-file ~/.zshrc            # check only
//   npm run db:migrate:production -- --credential-file ~/.zshrc --apply    # check, then apply
//
// Or inject HIGHLANDER_PRODUCTION_DATABASE_URL instead of --credential-file.
// The script only accepts the reviewed production host/database, reports migration status and
// whether the connecting role can bypass row-level security, and applies pending migrations only
// with --apply. Restore points: Neon point-in-time recovery (7 days) — note the time printed below.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const apply = args.includes('--apply');
const credentialFile = option('--credential-file');
const expectedPooledHost = 'ep-tiny-darkness-aesq40rw-pooler.c-2.us-east-2.aws.neon.tech';

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

let connection = process.env.HIGHLANDER_PRODUCTION_DATABASE_URL;
if (credentialFile) {
  const expanded = credentialFile.startsWith('~/') ? path.join(os.homedir(), credentialFile.slice(2)) : credentialFile;
  const candidates = readFileSync(expanded, 'utf8').match(/postgres(?:ql)?:\/\/[^\s"'`<>]+/g) || [];
  connection = candidates.find((candidate) => {
    try {
      const url = new URL(candidate);
      return url.hostname === expectedPooledHost && url.pathname === '/neondb';
    } catch {
      return false;
    }
  });
}
if (!connection) fail('No matching production credential. Nothing was run.');

const pooled = new URL(connection);
if (pooled.hostname !== expectedPooledHost || pooled.pathname !== '/neondb') {
  fail('Connection is not the reviewed production database. Nothing was run.');
}
const secret = decodeURIComponent(pooled.password);
const scrub = (text) => (text || '').split(secret).join('***').replace(/postgres(?:ql)?:\/\/\S+/g, '<connection>');

// Migrations use the direct (unpooled) endpoint.
const direct = new URL(connection);
direct.hostname = direct.hostname.replace('-pooler', '');
direct.searchParams.set('sslmode', 'require');

const psqlEnv = {
  ...process.env,
  PGHOST: pooled.hostname, PGPORT: pooled.port || '5432', PGDATABASE: 'neondb',
  PGUSER: decodeURIComponent(pooled.username), PGPASSWORD: secret,
  PGSSLMODE: 'require', PGCONNECT_TIMEOUT: '10',
  // The endpoint option lets older psql clients without SNI reach the Neon endpoint.
  PGOPTIONS: 'endpoint=ep-tiny-darkness-aesq40rw -c default_transaction_read_only=on -c statement_timeout=15000',
};
const check = spawnSync('psql', ['-X', '-w', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], {
  env: psqlEnv,
  encoding: 'utf8',
  timeout: 30000,
  input: `BEGIN READ ONLY;
SELECT json_build_object(
  'checkedAtUtc', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'role', current_user,
  'roleIsSuperuser', (SELECT rolsuper FROM pg_roles WHERE rolname = current_user),
  'roleBypassesRowSecurity', (SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user),
  'highlanderPresent', EXISTS (SELECT 1 FROM communities WHERE slug = 'highlander-today'),
  'tablesWithRowSecurity', (SELECT count(*) FROM pg_class WHERE relrowsecurity AND relnamespace = 'public'::regnamespace)
);
ROLLBACK;`,
});
if (check.status !== 0 || check.error) fail(`Read-only check failed: ${scrub(check.stderr) || 'no output'}`);
const facts = JSON.parse(check.stdout.trim());
process.stdout.write(`Production check: ${JSON.stringify(facts)}\n`);
if (!facts.highlanderPresent) fail('Highlander community not found. Nothing was applied.');
if (facts.roleIsSuperuser || facts.roleBypassesRowSecurity) {
  process.stdout.write(
    'WARNING: this role bypasses row-level security, so tenant policies will NOT be enforced for it.\n'
  );
}

const prisma = (command) =>
  spawnSync('npx', ['prisma', 'migrate', command, '--schema', 'prisma/schema.prisma'], {
    env: { ...process.env, DATABASE_URL: direct.toString() },
    encoding: 'utf8',
    timeout: 180000,
  });

const status = prisma('status');
process.stdout.write(scrub(status.stdout));
if (!apply) {
  process.stdout.write('\nCheck only. Re-run with --apply to apply pending migrations.\n');
  process.exit(0);
}

process.stdout.write(`\nApplying migrations. Point-in-time restore target if needed: ${facts.checkedAtUtc}\n`);
const deploy = prisma('deploy');
process.stdout.write(scrub(deploy.stdout));
process.stderr.write(scrub(deploy.stderr));
process.exit(deploy.status ?? 1);
