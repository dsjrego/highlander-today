import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const failures = [];
const requireCondition = (condition, message) => { if (!condition) failures.push(message); };
const catalog = JSON.parse(read('docs/catalog.json'));
const allowedStatuses = new Set(['current', 'reference', 'proposed', 'historical']);
const paths = new Set();
for (const doc of catalog.documents) {
  requireCondition(doc.path.startsWith('docs/') && !doc.path.split('/').includes('..'), `Catalog must use canonical docs/ paths: ${doc.path}`);
  requireCondition(!paths.has(doc.path), `Duplicate catalog path: ${doc.path}`);
  paths.add(doc.path);
  requireCondition(existsSync(path.join(root, doc.path)), `Missing catalog document: ${doc.path}`);
  requireCondition(allowedStatuses.has(doc.status), `Invalid status: ${doc.path}`);
  requireCondition(Boolean(doc.role) && /^\d{4}-\d{2}-\d{2}$/.test(doc.reviewedAt || ''), `Missing role/review date: ${doc.path}`);
  if (doc.compatibilityEntrypoint) {
    requireCondition(existsSync(path.join(root, doc.compatibilityEntrypoint)), `Missing compatibility entrypoint: ${doc.compatibilityEntrypoint}`);
    const expectedLink = doc.compatibilityEntrypoint.endsWith('.html') ? `href="${doc.path}"` : `](${doc.path})`;
    requireCondition(read(doc.compatibilityEntrypoint).includes(expectedLink), `Stale compatibility target: ${doc.compatibilityEntrypoint}`);
  }
}
function markdownFiles(directory) {
  return readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(file) : entry.name.endsWith('.md') ? [file] : [];
  });
}
const docs = markdownFiles('docs');
for (const file of docs) requireCondition(paths.has(file), `Uncataloged document: ${file}`);
for (const doc of catalog.documents) {
  if (doc.path !== 'docs/README.md') requireCondition(read('docs/README.md').includes(`](${path.posix.relative('docs', doc.path)})`), `Index missing ${doc.path}; run npm run docs:index`);
}
const rootDocs = readdirSync(root).filter((file) => file.endsWith('.md'));
const allowedRoot = new Set(['AGENTS.md', 'CLAUDE.md', 'README.md', 'PROJECT-STATUS.md', ...catalog.documents.map((doc) => doc.compatibilityEntrypoint).filter(Boolean)]);
for (const file of rootDocs) requireCondition(allowedRoot.has(file), `Place new detail in docs/ and catalog it: ${file}`);

for (const file of [...docs, ...rootDocs, 'prisma/migrations/README.md']) {
  let fenced = false;
  for (const [index, line] of read(file).split('\n').entries()) {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    // Restrict matches to one line, so malformed brackets cannot cause an unbounded scan.
    for (const match of line.matchAll(/\[[^\]\n]*\]\((<[^>\n]*>|(?:[^()\n]|\([^()\n]*\))*)\)/g)) {
      const target = match[1].replace(/^<|>$/g, '');
      if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(target) || target.startsWith('#')) continue;
      requireCondition(!target.startsWith('/Users/'), `${file}:${index + 1}: operator-local link`);
      const filename = target.split('#')[0];
      if (!filename || filename.startsWith('/api/')) continue;
      const resolved = path.resolve(root, path.dirname(file), filename);
      requireCondition(existsSync(resolved), `${file}:${index + 1}: missing target ${target}`);
    }
  }
}

const pin = read('.nvmrc').trim();
const major = pin.split('.')[0];
const pkg = JSON.parse(read('package.json'));
requireCondition(pkg.engines.node.startsWith(`>=${major}.`), 'package.json Node engine must match .nvmrc major');
const stages = [...read('Dockerfile').matchAll(/^FROM node:([^\s]+).*$/gm)].map((match) => match[1]);
requireCondition(stages.length >= 2 && stages.every((stage) => stage === `${pin}-alpine`), 'Docker Node stages must match .nvmrc exactly');
requireCondition(/node-version-file:\s*\.nvmrc/.test(read('.github/workflows/ci.yml')), 'CI must read the runtime from .nvmrc');
requireCondition(read('PROJECT-STATUS.md').split(/\s+/).length <= 1200, 'Keep current status under 1,200 words; link detailed history');
requireCondition(!/passWithNoTests:\s*true/.test(read('jest.config.ts')), 'Required Jest suites must fail when empty');
requireCondition(read('README.md').includes(`Next.js ${pkg.dependencies.next.match(/\d+/)[0]}`), 'README Next.js major must match package.json');
requireCondition(read('README.md').includes(`Node.js ${pin}`), 'README supported Node must match .nvmrc');
for (const suite of ['integration', 'e2e']) {
  requireCondition(existsSync(path.join(root, 'tests', suite)) && readdirSync(path.join(root, 'tests', suite)).some((file) => /\.(test|spec)\.ts$/.test(file)), `Missing ${suite} test files`);
  requireCondition(read('.github/workflows/ci.yml').includes(`npm run test:${suite}`), `CI must run ${suite} checks`);
}

if (failures.length) {
  process.stderr.write(`${failures.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Repository standards passed: ${paths.size} catalog entries, portable file links, aligned Node ${pin}, concise current status.\n`);
}
