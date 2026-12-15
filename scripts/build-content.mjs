import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadContentDrafts, readyForPrototype } from './content-library.mjs';
import { illustrateCard } from './card-illustration.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import { compileReviewedBank } from './compile-reviewed.mjs';
import { compileDiscoveryBank } from './compile-discovery.mjs';
import { compileHistoryBank } from './compile-history.mjs';
import { compileHarborBatch } from './compile-harbor.mjs';
import { compileEconomics } from './compile-economics.mjs';
const { questions, groups, register, version } = await loadContentDrafts();
const root = new URL('../', import.meta.url);
let discovery;
let history;
if (questions.every(readyForPrototype)) {
  await compileReviewedBank(root, { questions, version });
  discovery = await compileDiscoveryBank(root, questions);
  history = await compileHistoryBank(root);
  await compileHarborBatch(root);
  await compileEconomics(root);
}
await mkdir('content/generated', { recursive: true });
await mkdir('public/assets/cards', { recursive: true });
await mkdir('design/content-studio', { recursive: true });
const manifest = [];
for (const q of [
  ...questions,
  ...explorationCards.map((q, i) => ({
    ...q,
    art: {
      motif: [
        'ship',
        'basket',
        'bank',
        'scroll',
        'hall',
        'balance',
        'cloud',
        'telescope',
        'mountain',
      ][Math.floor(i / 9) * 3 + (i % 3)],
    },
  })),
]) {
  const svg = illustrateCard(q);
  await writeFile(`public/assets/cards/${q.id}.svg`, svg);
  manifest.push({
    id: q.id,
    title: q.title,
    regionId: q.regionId,
    difficulty: q.difficulty,
    path: `/assets/cards/${q.id}.svg`,
    sha256: createHash('sha256').update(svg).digest('hex'),
    status: 'modular-vector-draft',
  });
}
await writeFile(
  'content/generated/questions.json',
  JSON.stringify({ version, published: false, questions }, null, 2) + '\n',
);
if (questions.every(readyForPrototype))
  await writeFile(
    'content/generated/standards.json',
    JSON.stringify(
      { version, questions: questions.filter((question) => question.standardSample) },
      null,
      2,
    ) + '\n',
  );
await writeFile('content/generated/art-manifest.json', JSON.stringify(manifest, null, 2) + '\n');
await writeFile(
  'design/content-studio/catalog.js',
  'export const questions = ' + JSON.stringify(questions) + ';\n',
);
await writeFile(
  'design/content-studio/sources.js',
  'export const sources = ' + JSON.stringify(register.sources) + ';\n',
);
const summary = {
  version,
  draftQuestions: questions.length,
  approvedQuestions: 0,
  localPrototypeEligible: questions.filter(readyForPrototype).length,
  configuredPrototypeQuestions: discovery ? discovery.active + history.questions : explorationCards.length,
  archivedPrototypeQuestions: discovery
    ? questions.length + explorationCards.length + discovery.newCardArt - discovery.active
    : 0,
  discoveryEdition: discovery?.version,
  newFlightCards: discovery?.newCardArt,
  joseonQuestions: history?.questions ?? 0,
  newArtDrafts: questions.length,
  preservedCardArt: explorationCards.length,
  groups: groups.length,
  counts: Object.fromEntries(
    ['harbor', 'civic', 'science'].map((r) => [
      r,
      Object.fromEntries(
        ['bronze', 'silver', 'gold'].map((g) => [
          g,
          questions.filter((q) => q.regionId === r && q.difficulty === g).length,
        ]),
      ),
    ]),
  ),
  notice: questions.every(readyForPrototype)
    ? '900문항 AI 편집·원문 대조를 거친 로컬 프로토타입용. 실사용 난도·학습효과와 공개 출시 승인은 별도이며 모듈형 SVG는 최종 수작업 원화가 아님.'
    : '900문항/모듈형 벡터 아트 초안. 문항별 검수와 로컬 출제 연결 전.',
};
await writeFile('content/generated/summary.json', JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary));
