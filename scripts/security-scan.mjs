import { execFileSync } from 'node:child_process';
import { readFile, lstat, readdir } from 'node:fs/promises';
import { extname, basename, join } from 'node:path';

// Local, value-redacted scan. It is a bounded check, not proof that no secret
// ever existed (unreachable history, deleted remotes and ignored files differ).
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const names = git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
  .split('\0')
  .filter(Boolean);
const textFile = (name) =>
  [
    '.md',
    '.js',
    '.mjs',
    '.cjs',
    '.json',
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
  const output = execFileSync('git', ['cat-file', '--batch'], {
    input: objects.map((x) => x.oid).join('\n') + '\n',
    maxBuffer: 64 * 1024 * 1024,
  });
  let cursor = 0;
  for (const object of objects) {
    const end = output.indexOf(10, cursor),
      header = output.subarray(cursor, end).toString(),
      size = Number(header.split(' ')[2]);
    if (!Number.isFinite(size)) throw new Error('Could not inspect a reachable Git object');
    const content = output.subarray(end + 1, end + 1 + size).toString('utf8');
    cursor = end + size + 2;
    if (header.includes(' blob ')) scan(content, object.path, 'history:' + object.oid.slice(0, 12));
  }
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
