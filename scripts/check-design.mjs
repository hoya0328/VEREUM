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
const mobileCss = await readFile('public/mobile-app.css', 'utf8');
const appMuted = mobileCss.match(/--app-muted:\s*(#[0-9a-f]{6})/i)?.[1];
assert(appMuted, 'mobile app muted text token');
for (const background of [
  '#f7f6ed',
  '#fffdf7',
  '#e4eee4',
  '#fdfbf1',
  '#eaf0e6',
  '#f0f6ef',
  '#e8efdc',
]) {
  const ratio = contrast(appMuted, background);
  assert(ratio >= 4.5, 'app-muted/' + background + ' ' + ratio);
  contrastResults.push({ pair: 'app-muted/' + background, ratio: Number(ratio.toFixed(2)) });
}
const primaryRule = mobileCss.match(/\.mobile-app \.button\.primary\s*\{([^}]+)\}/)?.[1];
const primaryText = primaryRule?.match(/(?:^|;)\s*color:\s*(#[0-9a-f]{6})/)?.[1];
const primaryBackground = primaryRule?.match(/background:\s*(#[0-9a-f]{6})/)?.[1];
assert(primaryText && primaryBackground, 'mobile primary button text and background');
const primaryRatio = contrast(primaryText, primaryBackground);
assert(primaryRatio >= 4.5, 'mobile primary button contrast');
contrastResults.push({ pair: 'app/primary-button', ratio: Number(primaryRatio.toFixed(2)) });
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
