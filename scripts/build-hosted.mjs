import {
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  lstatSync,
  mkdirSync,
  cpSync,
  rmSync,
  existsSync,
} from 'node:fs';
import { resolve, dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire, builtinModules } from 'node:module';
import { loadHostingOwnerCheck } from '../deployment/sites/ownership.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Account ownership is checked before installing/copying/removing any build output.
const hostingOwner = loadHostingOwnerCheck(root);
const require = createRequire(join(root, 'deployment/sites/package.json'));
const { build } = require('esbuild');
const args = process.argv.slice(2);
const stageIndex = args.indexOf('--stage');
const output = stageIndex >= 0 ? resolve(args[stageIndex + 1] ?? '') : root;
if (stageIndex >= 0 && !output.startsWith(join(root, '.tmp', 'hosting-v014') + sep))
  throw new Error('Hosting stage must remain inside .tmp/hosting-v014/');
if (args.length && stageIndex < 0 && !(args.length === 1 && args[0] === '--in-place'))
  throw new Error('Use --stage PATH or --in-place');
const dist = join(output, 'dist');
if (resolve(dist) !== join(output, 'dist') || relative(output, dist) !== 'dist')
  throw new Error('Unsafe build output path');

function files(directory) {
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink() || (!entry.isDirectory() && !entry.isFile()))
      throw new Error('Build input must be regular files');
    if (entry.isDirectory()) result.push(...files(path));
    else result.push(path);
  }
  return result;
}
const sourceCommit =
  process.env.VEREUM_SOURCE_COMMIT ??
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
if (!/^[a-f0-9]{40}$/.test(sourceCommit)) throw new Error('A full source commit is required');
if (output !== root) {
  mkdirSync(output, { recursive: true });
  for (const name of ['server', 'public', 'content/reviewed']) {
    const source = join(root, name);
    files(source);
    const destination = join(output, name);
    if (!destination.startsWith(output + sep)) throw new Error('Unsafe copied source path');
    if (existsSync(destination)) {
      if (lstatSync(destination).isSymbolicLink()) throw new Error('Unexpected source link');
      rmSync(destination, { recursive: true });
    }
    cpSync(source, destination, { recursive: true, force: true });
  }
  mkdirSync(join(output, 'deployment/sites'), { recursive: true });
  for (const name of [
    'worker.mjs',
    'sqlite-adapter.mjs',
    'snapshot-store.mjs',
    'package.json',
    'package-lock.json',
    'ownership.mjs',
    'ownership.json',
  ])
    cpSync(join(root, 'deployment/sites', name), join(output, 'deployment/sites', name));
  cpSync(join(root, 'deployment/sites/drizzle'), join(output, 'drizzle'), { recursive: true });
  mkdirSync(join(output, 'scripts'), { recursive: true });
  cpSync(fileURLToPath(import.meta.url), join(output, 'scripts/build-hosted.mjs'));
  mkdirSync(join(output, '.openai'), { recursive: true });
  cpSync(join(root, '.openai/hosting.json'), join(output, '.openai/hosting.json'));
  writeFileSync(
    join(output, '.gitignore'),
    'node_modules/\ndist/\n.env\n.env.*\n.wrangler/\n*.sqlite\n',
  );
  writeFileSync(
    join(output, 'package.json'),
    JSON.stringify(
      {
        name: 'vereum-hosted-release',
        private: true,
        type: 'module',
        scripts: { build: 'node scripts/build-hosted.mjs --in-place' },
      },
      null,
      2,
    ) + '\n',
  );
  writeFileSync(
    join(output, 'SOURCE_RELEASE.json'),
    JSON.stringify(
      { repository: 'hoya0328/VEREUM', commit: sourceCommit, privateOwnerPilot: true },
      null,
      2,
    ) + '\n',
  );
  // Build dependencies are used from the original checkout, not copied into a source release.
}
const publicFiles = files(join(output, 'public'));
const assetPaths = publicFiles.map(
  (path) => '/' + relative(join(output, 'public'), path).split(sep).join('/'),
);
writeFileSync(
  join(output, 'deployment/sites/build-info.mjs'),
  `export const allowedAssets=new Set(${JSON.stringify(assetPaths)});\nexport const sourceCommit=${JSON.stringify(sourceCommit)};\n`,
);
// This exact, checked path is generated build output; never delete any source or database.
if (existsSync(dist)) {
  if (lstatSync(dist).isSymbolicLink() || !statSync(dist).isDirectory())
    throw new Error('Unexpected build output');
  rmSync(dist, { recursive: true });
}
mkdirSync(join(dist, 'server'), { recursive: true });
cpSync(join(output, 'public'), join(dist, 'client'), { recursive: true });
mkdirSync(join(dist, '.openai'), { recursive: true });
cpSync(join(output, '.openai/hosting.json'), join(dist, '.openai/hosting.json'));
const sqlRoot = join(root, 'deployment/sites/node_modules/sql.js');
const sqlFile = join(sqlRoot, 'dist/sql-asm.js');
const projectFiles = new Set(files(join(output, 'server')));
const privateContent = new Set(files(join(output, 'content/reviewed')));
const bundle = await build({
  entryPoints: [join(output, 'deployment/sites/worker.mjs')],
  outfile: join(dist, 'server/index.js'),
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
  metafile: true,
  external: [
    ...new Set(
      builtinModules.flatMap((name) => [name, name.startsWith('node:') ? name : 'node:' + name]),
    ),
  ],
  plugins: [
    {
      name: 'vereum-hosted-runtime',
      setup(builder) {
        builder.onResolve({ filter: /^node:sqlite$/ }, () => ({
          path: join(output, 'deployment/sites/sqlite-adapter.mjs'),
        }));
        builder.onResolve({ filter: /^sql\.js\/dist\/sql-asm\.js$/ }, () => ({ path: sqlFile }));
        builder.onLoad({ filter: /sql-asm\.js$/ }, ({ path }) => ({
          contents:
            'var process=undefined;var __filename="vereum-hosted-sqlite.js";\n' +
            readFileSync(path, 'utf8').replaceAll('globalThis.process', 'undefined'),
          loader: 'js',
        }));
        builder.onLoad({ filter: /exploration-catalog\.mjs$/ }, ({ path }) => {
          if (!projectFiles.has(path)) throw new Error('Unexpected catalog source');
          let code = readFileSync(path, 'utf8');
          code = code.replace(
            /readFileSync\(\s*new URL\(\s*(['"])([^'"]+)\1,\s*import\.meta\.url\s*\),\s*['"]utf8['"]\s*,?\s*\)/g,
            (_, quote, name) => {
              const file = resolve(dirname(path), name);
              if (!privateContent.has(file)) throw new Error('Unapproved bundled content');
              // 무료 Worker 용량(압축 3MB) 안에 들도록 들여쓰기를 빼고 묶어요.
              return JSON.stringify(JSON.stringify(JSON.parse(readFileSync(file, 'utf8'))));
            },
          );
          if (/readFileSync\s*\(/.test(code)) throw new Error('Unbundled private catalog read');
          return {
            contents: code.replace(/import \{ readFileSync \} from ['"]node:fs['"];?/, ''),
            loader: 'js',
          };
        });
      },
    },
  ],
});
writeFileSync(
  join(dist, 'server/wrangler.json'),
  JSON.stringify(
    {
      name: 'vereum-private-pilot',
      main: 'index.js',
      // 기본은 공개 주소를 꺼 둔다. 창업자가 체험 링크를 열라고 할 때만 --public으로 켠다(2026-12-15).
      workers_dev: args.includes('--public'),
      preview_urls: false,
      compatibility_date: '2026-11-30',
      compatibility_flags: ['nodejs_compat'],
      // .html 주소를 그대로 쓰게 해요. 자동으로 /edition처럼 바꾸면 허용 목록에 없어 404가 나요.
      assets: { directory: '../client', binding: 'ASSETS', run_worker_first: true, html_handling: 'none' },
      d1_databases: [
        {
          binding: 'DB',
          database_name: 'vereum-private-pilot',
          database_id:
            JSON.parse(readFileSync(join(root, '.openai/hosting.json'), 'utf8')).d1_database_id ??
            '00000000-0000-4000-8000-000000000000',
          migrations_dir: '../../drizzle',
        },
      ],
      vars: { VEREUM_LOCAL_PREVIEW: '1' },
    },
    null,
    2,
  ) + '\n',
);
writeFileSync(
  join(dist, 'server/build-provenance.json'),
  JSON.stringify(
    {
      sourceCommit,
      hostingOwner,
      assets: assetPaths.length,
      inputs: Object.keys(bundle.metafile.inputs).map((path) => path.replaceAll('\\', '/')),
      mode: 'owner-private-pilot',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  JSON.stringify({
    output,
    sourceCommit,
    assets: assetPaths.length,
    workerBytes: statSync(join(dist, 'server/index.js')).size,
    storage: 'D1 optimistic snapshots / 1500000-byte private pilot limit',
  }),
);
