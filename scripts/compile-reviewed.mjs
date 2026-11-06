import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadContentDrafts, readyForPrototype } from './content-library.mjs';
import { checkCatalogChoiceFairness } from './catalog-choice-fairness.mjs';

export async function compileReviewedBank(root = new URL('../', import.meta.url), edition) {
  const { questions, version } = edition ?? (await loadContentDrafts(root));
  assert.equal(questions.length, 900);
  assert.equal(new Set(questions.map((question) => question.id)).size, 900);
  for (const region of ['harbor', 'civic', 'science'])
    for (const grade of ['bronze', 'silver', 'gold'])
      assert.equal(
        questions.filter(
          (question) => question.regionId === region && question.difficulty === grade,
        ).length,
        100,
      );
  for (const question of questions) {
    assert(readyForPrototype(question), 'Source review required: ' + question.id);
    assert.equal(question.choices.length, 4);
    assert.equal(new Set(question.choices.map((choice) => choice.trim())).size, 4);
    assert(Number.isInteger(question.correct) && question.correct >= 0 && question.correct < 4);
    assert.deepEqual(
      question.distractorNotes.map((note) => note.choice).sort(),
      question.choices.filter((_, index) => index !== question.correct).sort(),
    );
    assert(
      question.distractorNotes.every(
        (note) => typeof note.reason === 'string' && note.reason.trim(),
      ),
    );
    assert.equal(question.review.gradeCalibrated, false);
    assert.equal(question.published, false);
  }
  checkCatalogChoiceFairness(questions);
  const sha256 = createHash('sha256').update(JSON.stringify(questions)).digest('hex');
  const bank = { version, mode: 'local-prototype-editorial', published: false, sha256, questions };
  await mkdir(new URL('content/reviewed/', root), { recursive: true });
  await writeFile(
    new URL('content/reviewed/bank.json', root),
    JSON.stringify(bank, null, 2) + '\n',
  );
  return { version, questions: questions.length, sha256 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(JSON.stringify(await compileReviewedBank()));
