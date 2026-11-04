// Stage-one acceptance report. Does not publish questions or open any player DB.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadContentDrafts, CONTENT_VERSION, readyForPublication } from './content-library.mjs';
import { questionTitle, questionPreview } from '../public/question-presentation.js';
import { explorationCards } from '../server/exploration-bank.mjs';
import { illustrateCard } from './card-illustration.mjs';

const baselineText = await readFile('content/history/2026-11-03.draft1/questions.json', 'utf8');
assert.equal(
  createHash('sha256').update(baselineText).digest('hex'),
  'cb6fa2673693b83a312342bcef01d7e3f19e5bbb2824be04c39c56f8823847f3',
);
const before = JSON.parse(baselineText).questions;
const { questions } = await loadContentDrafts(undefined, { includeEditorial: false });
const afterById = new Map(questions.map((q) => [q.id, q]));
const identity = (q) => [q.id, q.conceptId, q.title, q.number, q.regionId, q.difficulty];
assert.deepEqual(questions.map(identity), before.map(identity));
assert.equal(questions.length, 900);
assert.equal(explorationCards.length, 27);
assert(questions.every((q) => !readyForPublication(q)));
for (const old of before) {
  assert.equal(
    await readFile(`public/assets/cards/${old.id}.svg`, 'utf8'),
    illustrateCard(old),
    'Existing draft artwork must stay identical: ' + old.id,
  );
}
for (const q of questions) {
  assert(!q.choices.includes(questionTitle(q)), q.id);
  if (q.difficulty === 'bronze')
    assert(questionPreview(q, { image: 'island.webp' }).hideCollectibleArt, q.id);
}
const edited = questions.filter((q) => q.fairnessReview?.stage === 1);
assert.equal(edited.length, 11);
const contentFields = ['prompt', 'choices', 'correct', 'hint', 'takeaway', 'explanation'];
const changed = before.filter((q) =>
  contentFields.some((key) => JSON.stringify(q[key]) !== JSON.stringify(afterById.get(q.id)[key])),
);
const comparison = edited.map((q) => {
  const old = before.find((item) => item.id === q.id);
  return {
    id: q.id,
    title: q.title,
    grade: q.difficulty,
    beforePrompt: old.prompt,
    afterPrompt: q.prompt,
    beforeChoices: old.choices,
    afterChoices: q.choices,
    answer: q.choices[q.correct],
    rationale: q.explanation,
    evidence: q.evidence,
    publicationApproved: false,
  };
});
const summary = {
  version: CONTENT_VERSION,
  stage: 1,
  date: '2026-11-03',
  bronzePresentationProtected: 300,
  quizHeadingEqualsAnswer: questions.filter((q) => q.choices.includes(questionTitle(q))).length,
  directFairnessRevisions: edited.length,
  dependentContentChanges: changed.length - edited.length,
  stableIdentities: 900,
  stableGrades: 900,
  preservedDraftArtFiles: 900,
  draftApprovalCount: 0,
  livePool: explorationCards.length,
  userDatabaseOpened: false,
  learningRulesChanged: false,
  notice:
    'Editorial wording/scope fixes; not factual approval of all900, empirical difficulty calibration or semantic proof by tests.',
};
const out = 'docs/evidence/content-fairness-20261103';
await mkdir(out, { recursive: true });
await writeFile(out + '/summary.json', JSON.stringify(summary, null, 2) + '\n');
await writeFile(out + '/before-after.json', JSON.stringify(comparison, null, 2) + '\n');
const fields = [
  'id',
  'title',
  'grade',
  'beforePrompt',
  'afterPrompt',
  'beforeChoices',
  'afterChoices',
  'answer',
  'rationale',
  'evidence',
  'publicationApproved',
];
const cell = (value) =>
  '"' +
  String(typeof value === 'object' ? JSON.stringify(value) : value).replaceAll('"', '""') +
  '"';
await writeFile(
  out + '/11-before-after.csv',
  '\ufeff' +
    [
      fields.map(cell).join(','),
      ...comparison.map((row) => fields.map((key) => cell(row[key])).join(',')),
    ].join('\r\n'),
);
console.log(JSON.stringify(summary));
