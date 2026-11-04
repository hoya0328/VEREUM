import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadContentDrafts } from './content-library.mjs';
import { compileReviewedBank } from './compile-reviewed.mjs';
import { readyForPrototype, readyForPublication } from '../server/content-policy.mjs';

const enable = process.argv.includes('--enable-local');
const root = new URL('../', import.meta.url);
const { questions: base } = await loadContentDrafts(root, { includeEditorial: false });
const byId = new Map(base.map((q) => [q.id, q]));
const regions = ['harbor', 'civic', 'science'];
const bundles = [],
  all = [];
for (const region of regions) {
  const file = `.tmp/worktrees/${region}/content/review-20261104/${region}.json`;
  const bundle = JSON.parse(await readFile(new URL(file, root), 'utf8'));
  assert.equal(bundle.region, region);
  assert.equal(bundle.questions.length, 300);
  const expected = new Set(base.filter((q) => q.regionId === region).map((q) => q.id));
  const questions = bundle.questions.map((edit) => {
    const original = byId.get(edit.id);
    assert(original && expected.delete(edit.id), 'Unknown/duplicate editorial ID ' + edit.id);
    for (const key of ['title', 'regionId', 'difficulty'])
      assert.equal(edit[key], original[key], edit.id + '/' + key);
    for (const key of ['prompt', 'hint', 'takeaway', 'explanation'])
      assert(
        typeof edit[key] === 'string' && edit[key].trim() && edit[key].length < 5000,
        edit.id + '/' + key,
      );
    assert.equal(edit.choices.length, 4);
    assert.equal(new Set(edit.choices.map((s) => s.trim())).size, 4);
    assert(edit.choices.every((choice) => typeof choice === 'string' && choice.trim()));
    assert(Number.isInteger(edit.correct) && edit.correct >= 0 && edit.correct < 4);
    for (const key of ['oneLine', 'why', 'example', 'limit'])
      assert(edit.learning?.[key]?.trim(), edit.id + '/' + key);
    assert.notEqual(
      edit.learning.why,
      edit.takeaway,
      edit.id + ' needs an explanation beyond the takeaway',
    );
    assert.equal(edit.distractorNotes.length, 3);
    const wrong = edit.choices.filter((_, i) => i !== edit.correct);
    assert.deepEqual(edit.distractorNotes.map((note) => note.choice).sort(), [...wrong].sort());
    assert(edit.distractorNotes.every((note) => note.reason?.trim()));
    assert.equal(edit.review.gradeCalibrated, false, 'Do not invent human difficulty calibration');
    assert.equal(edit.review.gradeReviewMode, 'editorial-provisional');
    const fields = [
      'id',
      'title',
      'regionId',
      'difficulty',
      'prompt',
      'choices',
      'correct',
      'hint',
      'takeaway',
      'learning',
      'explanation',
      'distractorNotes',
      'review',
      'standardSample',
      'editorNote',
    ];
    const question = {
      ...Object.fromEntries(
        fields.filter((key) => edit[key] !== undefined).map((key) => [key, edit[key]]),
      ),
      evidence: edit.evidence.map((entry) =>
        Object.fromEntries(
          ['url', 'label', 'locator', 'checkedAt', 'claim', 'access', 'verificationMethod', 'scope']
            .filter((key) => entry[key] !== undefined)
            .map((key) => [key, entry[key]]),
        ),
      ),
      prototypeEnabled: enable,
      published: false,
    };
    if (enable)
      assert(
        readyForPrototype(question),
        'Unverified editorial item cannot enter local bank: ' + edit.id,
      );
    assert(!readyForPublication(question));
    all.push(question);
    return question;
  });
  assert.equal(expected.size, 0);
  const sourceFields = [
    'id',
    'url',
    'label',
    'access',
    'locator',
    'scope',
    'verificationMethod',
    'checkedAt',
    'matchedItems',
  ];
  bundles.push({
    date: bundle.date,
    region,
    method: bundle.method,
    sources: (bundle.sources ?? []).map((source) =>
      Object.fromEntries(
        sourceFields.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
      ),
    ),
    questions,
  });
}
assert.equal(new Set(all.map((q) => q.id)).size, 900);
const standardIds = new Set(base.filter((_, index) => index % 10 === 0).map((q) => q.id));
assert.equal(all.filter((q) => q.standardSample).length, 90);
assert(all.filter((q) => q.standardSample).every((q) => standardIds.has(q.id)));
const counts = {};
for (const region of regions)
  for (const difficulty of ['bronze', 'silver', 'gold']) {
    const count = all.filter((q) => q.regionId === region && q.difficulty === difficulty).length;
    assert.equal(count, 100);
    counts[region + '/' + difficulty] = count;
  }
const summary = {
  date: '2026-11-04',
  mode: 'local-prototype-editorial',
  questions: 900,
  standards: 90,
  counts,
  sourceChecked: all.filter((q) => q.review.factChecked).length,
  primaryUrls: new Set(all.flatMap((q) => q.evidence.map((e) => e.url))).size,
  unresolvedIds: all.filter((q) => !q.review.factChecked).map((q) => q.id),
  prototypeEnabled: enable,
  publiclyApproved: 0,
  humanParticipants: 0,
  empiricallyCalibrated: 0,
};
await mkdir(new URL('docs/evidence/content-upgrade-20261104/', root), { recursive: true });
await writeFile(
  new URL('docs/evidence/content-upgrade-20261104/candidate-validation.json', root),
  JSON.stringify(summary, null, 2) + '\n',
);
if (enable) {
  await mkdir(new URL('content/editorial/', root), { recursive: true });
  for (const bundle of bundles)
    await writeFile(
      new URL(`content/editorial/${bundle.region}.json`, root),
      JSON.stringify(bundle, null, 2) + '\n',
    );
  await writeFile(
    new URL('content/editorial/manifest.json', root),
    JSON.stringify(
      {
        version: '2026-11-04.editorial1',
        mode: 'local-prototype-editorial',
        date: '2026-11-04',
        notice:
          'AI editorial/source review; no observed human difficulty or learning outcomes; no public deployment approval.',
      },
      null,
      2,
    ) + '\n',
  );
  await compileReviewedBank(root);
}
console.log(JSON.stringify({ ...summary, unresolvedIds: summary.unresolvedIds.length }));
