import { readFile, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const tokenText = await readFile('design/system/tokens.css', 'utf8');
const tokens = Object.fromEntries(
  [...tokenText.matchAll(/--vrm-([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]),
);
function luminance(hex) {
  return hex
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const pairs = [
  ['ink', 'paper'],
  ['muted', 'paper'],
  ['muted', 'bg'],
  ['paper', 'brand'],
  ['bronze', 'bronze-bg'],
  ['silver', 'silver-bg'],
  ['gold', 'gold-bg'],
  ['error', 'error-bg'],
];
const contrastResults = pairs.map(([fg, bg]) => {
  const ratio = contrast(tokens[fg], tokens[bg]);
  assert(ratio >= 4.5, fg + '/' + bg + ' ' + ratio);
  return { pair: fg + '/' + bg, ratio: Number(ratio.toFixed(2)) };
});
const worldText = await readFile('public/island-world.css', 'utf8');
for (const match of worldText.matchAll(/\.world-(harbor|civic|science)\s*\{([^}]+)\}/g)) {
  const colors = Object.fromEntries(
    [...match[2].matchAll(/--world-(sky|water|ink|accent):\s*(#[0-9a-f]{6})/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  if (!colors.ink) continue;
  for (const [fg, bg, label] of [
    [colors.ink, colors.sky, 'ink/sky'],
    [colors.ink, colors.water, 'ink/water'],
    ['#ffffff', colors.accent, 'white/accent'],
  ]) {
    const ratio = contrast(fg, bg);
    assert(ratio >= 4.5, match[1] + '/' + label + ' ' + ratio);
    contrastResults.push({ pair: match[1] + '/' + label, ratio: Number(ratio.toFixed(2)) });
  }
}
// Validate the current black journal rather than the retired pixel cascades.
const runtimeStyle = await readFile('public/journal.css', 'utf8');
const liveTokens = Object.fromEntries(
  [...runtimeStyle.matchAll(/--v-([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]),
);
const livePairs = [
  ['ink', 'paper'],
  ['ink', 'sea'],
  ['paper', 'action'],
  ...['paper', 'canvas', 'sea', 'ticket', 'harbor-sky', 'civic-sky', 'science-sky'].map((bg) => [
    'muted',
    bg,
  ]),
  ['bronze', 'bronze-bg'],
  ['silver', 'silver-bg'],
  ['card-gold', 'card-gold-bg'],
  ['error', 'error-bg'],
  ['success', 'success-bg'],
  ['hint-ink', 'hint'],
  ...['harbor', 'civic', 'science'].map((world) => ['paper', world + '-accent']),
];
for (const [fg, bg] of livePairs) {
  assert(liveTokens[fg] && liveTokens[bg], `live token ${fg}/${bg}`);
  const ratio = contrast(liveTokens[fg], liveTokens[bg]);
  assert(ratio >= 4.5, `journal ${fg}/${bg} ${ratio}`);
  contrastResults.push({ pair: `journal ${fg}/${bg}`, ratio: Number(ratio.toFixed(2)) });
}
const entry = await readFile('public/index.html', 'utf8');
assert(entry.includes('href="/journal.css"'), 'current journal runtime stylesheet is active');
for (const retired of ['renewal.css', 'mobile-app.css', 'styles.css'])
  assert(!entry.includes(`href="/${retired}"`), 'retired cascade must not run: ' + retired);
assert(
  /\.button\.primary\s*\{[^}]*color:\s*var\(--v-paper\)[^}]*background:\s*var\(--v-action\)/.test(
    runtimeStyle,
  ),
  'live primary uses verified tokens',
);
for (const path of [
  'design/skills/vereum-designer/SKILL.md',
  'design/vendor-skills/frontend-design/SKILL.md',
]) {
  const text = await readFile(path, 'utf8'),
    front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert(front, path);
  const name = front[1].match(/^name:\s*([a-z0-9-]+)\s*$/m)?.[1],
    description = front[1].match(/^description:\s*(.+)$/m)?.[1];
  assert(name && name.length <= 64 && description && description.length <= 1024, path);
  assert(!/\[TODO:/.test(text), path);
}
for (const file of [
  'design/review-20261102/review.js',
  'public/island-walk.js',
  'scripts/preview-design.mjs',
])
  assert.equal(
    spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' }).status,
    0,
    file,
  );
const source = JSON.parse(
  await readFile('design/vendor-skills/frontend-design/SOURCE.json', 'utf8'),
);
const liveAssets = JSON.parse(await readFile('design/ASSETS_V09.json', 'utf8'));
const addedAssets = JSON.parse(await readFile('design/ASSETS_V011.json', 'utf8'));
const historyAssets = JSON.parse(await readFile('design/joseon-v014/ASSETS.json', 'utf8'));
liveAssets.files.push(...addedAssets.files, ...historyAssets.files);
liveAssets.sources.push(...addedAssets.sources);
for (const asset of liveAssets.files) {
  const bytes = await readFile(asset.path);
  assert.equal(bytes.length, asset.bytes, asset.path + ' size');
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    asset.sha256,
    asset.path + ' upstream bytes',
  );
}
for (const asset of liveAssets.sources) await access(asset.licenseFile);
for (const [name, key] of [
  ['SKILL.md', 'skillSha256'],
  ['LICENSE.txt', 'licenseSha256'],
])
  assert.equal(
    createHash('sha256')
      .update(await readFile('design/vendor-skills/frontend-design/' + name))
      .digest('hex'),
    source[key],
    name + ' upstream hash',
  );
const html = await readFile('design/review-20261102/index.html', 'utf8');
assert(!/\son\w+\s*=/i.test(html), 'Inline event handler');
assert(!/<script(?![^>]*\bsrc=)/i.test(html), 'Inline script');
for (const match of html.matchAll(/src="\/assets\/([^"/]+)"/g))
  await access('public/assets/' + match[1]);
console.log(
  JSON.stringify(
    {
      status: 'PASS',
      scope: `design fixtures, basic skill metadata, syntax, referenced assets and ${contrastResults.length} shared/world/app text contrast pairs; not full accessibility certification`,
      contrast: contrastResults,
    },
    null,
    2,
  ),
);
