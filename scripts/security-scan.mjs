import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, lstat, readdir } from 'node:fs/promises';
import { extname, basename, join } from 'node:path';

// Local, value-redacted scan. It is a bounded check, not proof that no secret
// ever existed (unreachable history, deleted remotes and ignored files differ).
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const names = git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
  .split('\0')
  .filter((name) => name && existsSync(name)); // a deletion that is not committed yet is still listed; history is scanned below
const textFile = (name) =>
  [
    '.md',
    '.js',
    '.mjs',
    '.cjs',
    '.json',
    '.webmanifest',
    '.py',
    '.csv',
    '.html',
    '.css',
    '.svg',
    '.yml',
    '.yaml',
    '.toml',
    '.ini',
    '.txt',
    '.sh',
    '.ps1',
    '.cmd',
    '.code-workspace',
    '.pem',
    '.key',
  ].includes(extname(name)) ||
  ['.gitignore', '.gitattributes', '.node-version'].includes(basename(name)) ||
  basename(name).startsWith('.env');
const privateFile = (name) =>
  /(^|\/)\.(?:data|tmp|runtime)\//.test(name) ||
  /(?:\.sqlite(?:-.*)?|\.db(?:-.*)?|\.pem|\.key)$/.test(name) ||
  (/(^|\/)\.env(?:\..+)?$/.test(name) && !name.endsWith('.env.example'));
const rules = [
  ['vereum-recovery-key', /\bVRM1-[A-Za-z0-9_-]{43}\b/g],
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g],
  ['aws-access-key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{40,255})\b/g],
  ['api-secret', /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/g],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/g],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/g],
];
const findings = [];
function scan(content, path, scope) {
  for (const [kind, pattern] of rules) {
    pattern.lastIndex = 0;
    for (const match of content.matchAll(pattern))
      findings.push({ scope, path, kind, line: content.slice(0, match.index).split('\n').length });
  }
}
for (const name of names.filter(textFile)) scan(await readFile(name, 'utf8'), name, 'working-tree');
const forbidden = git('ls-files', '-z')
  .split('\0')
  .filter((name) => name && privateFile(name));
for (const path of forbidden)
  findings.push({ scope: 'tracked-files', path, kind: 'private-file-tracked' });
const allObjects = git('rev-list', '--objects', '--all')
  .split('\n')
  .flatMap((line) => {
    const at = line.indexOf(' ');
    return at < 0 ? [] : [{ oid: line.slice(0, at), path: line.slice(at + 1) }];
  });
for (const object of allObjects.filter((x) => privateFile(x.path)))
  findings.push({
    scope: 'history:' + object.oid.slice(0, 12),
    path: object.path,
    kind: 'private-file-in-history',
  });
const objects = allObjects.filter((x) => textFile(x.path));
if (objects.length) {
  // Size the batches before reading blobs. Repository history grows independently
  // of the working tree; it must not share one fixed output buffer.
  function readObjects(args, input, maxBuffer) {
    try {
      return execFileSync('git', args, { input, maxBuffer });
    } catch (error) {
      // child_process errors include stdout, which may contain a secret under review.
      throw new Error('Could not inspect Git history: ' + (error.code ?? 'git failed'));
    }
  }
  const metadata = readObjects(
    ['cat-file', '--batch-check'],
    objects.map((x) => x.oid).join('\n') + '\n',
    Math.max(1024 * 1024, objects.length * 160),
  )
    .toString('utf8')
    .trim()
    .split('\n');
  if (metadata.length !== objects.length) throw new Error('Incomplete Git object inventory');
  const budget = 8 * 1024 * 1024;
  let batch = [],
    bytes = 0;
  function inspectBatch() {
    if (!batch.length) return;
    const output = readObjects(
      ['cat-file', '--batch'],
      batch.map((x) => x.oid).join('\n') + '\n',
      bytes + 4096,
    );
    let cursor = 0;
    for (const object of batch) {
      const end = output.indexOf(10, cursor);
      if (end < 0) throw new Error('Incomplete Git object header');
      const [oid, type, rawSize] = output.subarray(cursor, end).toString().split(' ');
      const size = Number(rawSize);
      if (
        oid !== object.oid ||
        !Number.isSafeInteger(size) ||
        size < 0 ||
        end + size + 2 > output.length
      )
        throw new Error('Could not inspect a reachable Git object');
      if (type === 'blob')
        scan(
          output.subarray(end + 1, end + 1 + size).toString('utf8'),
          object.path,
          'history:' + oid.slice(0, 12),
        );
      cursor = end + size + 2;
    }
    batch = [];
    bytes = 0;
  }
  for (let index = 0; index < objects.length; index++) {
    const [oid, type, rawSize] = metadata[index].split(' ');
    const size = Number(rawSize);
    if (
      oid !== objects[index].oid ||
      !['blob', 'tree', 'commit', 'tag'].includes(type) ||
      !Number.isSafeInteger(size) ||
      size < 0
    )
      throw new Error('Invalid reachable Git object inventory');
    const entryBytes = size + 128;
    if (bytes + entryBytes > budget) inspectBatch();
    batch.push(objects[index]);
    bytes += entryBytes;
    if (bytes >= budget) inspectBatch();
  }
  inspectBatch();
}
const links = [];
async function inspectPublic(dir) {
  for (const item of await readdir(dir)) {
    const file = join(dir, item),
      stat = await lstat(file);
    if (stat.isSymbolicLink()) links.push(file);
    else if (stat.isDirectory()) await inspectPublic(file);
  }
}
await inspectPublic('public');
for (const path of links)
  findings.push({ scope: 'static-assets', path, kind: 'symlink-needs-review' });
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
console.log(
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      runtime: process.version,
      workingTextFiles: names.filter(textFile).length,
      reachableTextObjects: objects.length,
      thirdPartyDependencies: Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length,
      findings,
    },
    null,
    2,
  ),
);
if (findings.length) process.exitCode = 1;
