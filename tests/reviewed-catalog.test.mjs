import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  loadContentDrafts,
  readyForPrototype,
  readyForPublication,
} from '../scripts/content-library.mjs';
import { reviewedExplorationCatalog } from '../server/exploration-catalog.mjs';
import { illustrateCard } from '../scripts/card-illustration.mjs';

test('보관 원본900개는 원문 대조 편집본과 일치하고 이전 카드·그림·실사용 난도 상태를 보존한다', async () => {
  const { questions, version } = await loadContentDrafts();
  const base = (await loadContentDrafts(undefined, { includeEditorial: false })).questions;
  const bank = JSON.parse(await readFile('content/reviewed/bank.json', 'utf8'));
  assert.equal(version, bank.version);
  assert.equal(questions.length, 900);
  assert.equal(reviewedExplorationCatalog.active.length, 900);
  assert.equal(reviewedExplorationCatalog.archived.length, 27);
  assert(questions.every(readyForPrototype));
  assert(
    questions.every(
      (question) => !readyForPublication(question) && question.review.gradeCalibrated === false,
    ),
  );
  assert.deepEqual(bank.questions, questions);
  assert.equal(questions.filter((question) => question.standardSample).length, 90);
  const identity = (question) => [
    question.id,
    question.conceptId,
    question.number,
    question.title,
    question.regionId,
    question.difficulty,
  ];
  assert.deepEqual(questions.map(identity), base.map(identity));
  for (let index = 0; index < 900; index++)
    assert.equal(
      illustrateCard(questions[index]),
      illustrateCard(base[index]),
      questions[index].id,
    );
});
