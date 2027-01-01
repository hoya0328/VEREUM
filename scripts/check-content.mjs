import assert from 'node:assert/strict';
import { readFile, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadContentDrafts, readyForPublication, readyForPrototype } from './content-library.mjs';
import { defaultExplorationCatalog, reviewedExplorationCatalog } from '../server/exploration-catalog.mjs';
import { EDITION_CATEGORIES, categoryOf } from '../server/edition-categories.mjs';
import { checkCatalogChoiceFairness } from './catalog-choice-fairness.mjs';
import { buildDiscoveryBank } from './compile-discovery.mjs';
import { buildHistoryBank } from './compile-history.mjs';
const { questions, groups, register, version } = await loadContentDrafts();
const localEditorial = questions.every(readyForPrototype);
const generated = JSON.parse(await readFile('content/generated/questions.json', 'utf8'));
assert.deepEqual(generated.questions, questions, 'Rebuild generated content after editing source');
assert.equal(generated.version, version);
assert.equal(questions.length, 900);
assert.equal(groups.length, 90);
assert.equal(new Set(questions.map((q) => q.id)).size, 900);
assert.equal(
  new Set(questions.map((q) => q.title.replace(/\s/g, ''))).size,
  900,
  'Duplicate title',
);
assert.equal(
  new Set(questions.map((q) => q.takeaway.replace(/\s/g, ''))).size,
  900,
  'Duplicate fact',
);
for (const r of ['harbor', 'civic', 'science'])
  for (const g of ['bronze', 'silver', 'gold'])
    assert.equal(questions.filter((q) => q.regionId === r && q.difficulty === g).length, 100);
const manifest = JSON.parse(await readFile('content/generated/art-manifest.json', 'utf8'));
assert.equal(manifest.length, 927);
assert.equal(new Set(manifest.map((a) => a.sha256)).size, 927);
for (const q of questions) {
  assert.equal(q.choices.length, 4);
  assert.equal(new Set(q.choices).size, 4);
  assert(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4);
  assert(q.prompt && q.hint && q.explanation && q.takeaway && q.art.brief);
  assert(q.quizTitle && !q.choices.includes(q.quizTitle), 'Quiz heading must not be an answer');
  assert.equal(q.distractorNotes.length, 3);
  assert.deepEqual(
    q.distractorNotes.map((note) => note.choice).sort(),
    q.choices.filter((_, index) => index !== q.correct).sort(),
  );
  assert(!readyForPublication(q), 'Local editorial review is not public release approval');
  if (localEditorial) {
    assert.equal(q.review.gradeCalibrated, false);
    for (const key of ['oneLine', 'why', 'example', 'limit']) assert(q.learning[key].trim());
    assert.notEqual(q.learning.why, q.takeaway);
  }
  assert(q.sourceCandidates?.length);
  for (const id of q.sourceCandidates) assert(register.sources[id], `Unknown source ${id}`);
  await access('public' + manifest.find((a) => a.id === q.id).path);
}
for (const art of manifest) {
  const text = await readFile('public' + art.path, 'utf8');
  assert(
    !/<script|<foreignObject|\bon\w+\s*=|https?:\/\//i.test(
      text.replace('http://www.w3.org/2000/svg', ''),
    ),
  );
  assert.equal(createHash('sha256').update(text).digest('hex'), art.sha256);
}
const queue = questions.map((q) => ({
  id: q.id,
  title: q.title,
  region: q.regionId,
  grade: q.difficulty,
  status: q.review.status,
  checks: [
    'claim-source-match',
    'answer-and-distractors',
    'concrete-life-example',
    'grade-calibration',
    'semantic-overlap',
    'art-concept-match',
  ],
  sourceCandidates: q.sourceCandidates,
  evidence: q.evidence,
  localPrototypeEligible: readyForPrototype(q),
  empiricallyCalibrated: q.review.gradeCalibrated,
  fairnessReview: q.fairnessReview ?? null,
}));
await writeFile('content/generated/review-queue.json', JSON.stringify(queue, null, 2) + '\n');
const csvCell = (v) =>
  '"' +
  (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '')).replaceAll(
    '"',
    '""',
  ) +
  '"';
const columns = [
  'id',
  'regionId',
  'difficulty',
  'title',
  'quizTitle',
  'topic',
  'everydayContext',
  'prompt',
  'hint',
  'explanation',
  'takeaway',
  'sourceCandidates',
  'learning.oneLine',
  'learning.why',
  'learning.example',
  'learning.limit',
  'standardSample',
  'review.factChecked',
  'review.gradeCalibrated',
  'evidence',
];
const lines = [
  [...columns, 'choiceA', 'choiceB', 'choiceC', 'choiceD', 'correct', 'status']
    .map(csvCell)
    .join(','),
];
for (const q of questions)
  lines.push(
    [
      ...columns.map((key) => key.split('.').reduce((value, part) => value?.[part], q)),
      ...q.choices,
      String.fromCharCode(65 + q.correct),
      q.review.status,
    ]
      .map(csvCell)
      .join(','),
  );
await writeFile('content/generated/questions-review.csv', '\ufeff' + lines.join('\r\n'));
const summary = {
  checkedAt: version.split('.')[0],
  version,
  questions: 900,
  perRegionPerGrade: 100,
  distinctIds: 900,
  distinctTitles: 900,
  distinctFacts: 900,
  artFiles: 927,
  unreviewedLiveImports: 0,
  approved: 0,
  localPrototypeEligible: questions.filter(readyForPrototype).length,
  configuredPrototypeQuestions: defaultExplorationCatalog.active.length,
  archivedQuestions: defaultExplorationCatalog.archived.length,
  ...(localEditorial ? { catalogChoiceFairness: checkCatalogChoiceFairness(questions) } : {}),
  checks:
    'structure, counts, exact duplicates, SVG boundaries, edition/checksum and explicit review gate; does not itself prove facts or human difficulty',
};
if (localEditorial) {
  assert.equal(reviewedExplorationCatalog.active.length, 900);
  assert.equal(reviewedExplorationCatalog.archived.length, 27);
  assert.deepEqual(
    reviewedExplorationCatalog.active.map((q) => q.id),
    questions.map((q) => q.id),
  );
  const bank = JSON.parse(await readFile('content/reviewed/bank.json', 'utf8'));
  assert.deepEqual(bank.questions, questions, 'Bank must match the editorial source exactly');
  // 새 화면 분야는 언제나 등급마다 100장이에요. 교체한 카드는 보관하지 않고 지워요(2026-12-27 창업자 결정).
  const active = defaultExplorationCatalog.active;
  for (const { id } of EDITION_CATEGORIES)
    for (const grade of ['bronze', 'silver', 'gold'])
      assert.equal(active.filter((q) => categoryOf(q) === id && q.difficulty === grade).length, 100, `${id} ${grade}`);
  // 출제에서 뺀 생활경제 카드의 이름도 오답 보기로 남아 있어 함께 검사해요(2026-12-22). 분야로 데려온 카드는 위에서 세요.
  const harborBatch = new Set(JSON.parse(await readFile('content/reviewed/harbor-batch.json', 'utf8')).questions.map((q) => q.id));
  const retiredHarbor = defaultExplorationCatalog.archived.filter((q) => harborBatch.has(q.id));
  assert.equal(retiredHarbor.length + active.filter((q) => harborBatch.has(q.id)).length, 270);
  assert.equal(checkCatalogChoiceFairness([...active, ...retiredHarbor], (q) => categoryOf(q)).nameQuestions, active.length + retiredHarbor.length);
  const discovery = JSON.parse(await readFile('content/reviewed/discovery.json', 'utf8'));
  const rebuiltDiscovery = await buildDiscoveryBank(new URL('../', import.meta.url), questions);
  assert.deepEqual(discovery, rebuiltDiscovery.bank, 'Rebuild discovery content after editing source');
  const history = JSON.parse(await readFile('content/reviewed/history.json', 'utf8'));
  assert.deepEqual(history, await buildHistoryBank(new URL('../', import.meta.url)), 'Rebuild history content after editing source');
  assert.equal(questions.filter((q) => q.standardSample).length, 90);
  const standards = JSON.parse(await readFile('content/generated/standards.json', 'utf8'));
  assert.equal(standards.version, version);
  assert.deepEqual(
    standards.questions,
    questions.filter((question) => question.standardSample),
  );
}
await writeFile('content/generated/validation.json', JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary));
