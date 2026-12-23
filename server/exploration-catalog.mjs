import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { explorationCards } from './exploration-bank.mjs';
import { readyForPrototype } from './content-policy.mjs';

export function createExplorationCatalog(active = explorationCards, archived = [], edition) {
  assert(active.length, 'An active question catalog is required');
  const byId = new Map([...archived, ...active].map((question) => [question.id, question]));
  assert.equal(byId.size, active.length + archived.length, 'Catalog IDs must be unique');
  return {
    active,
    activeIds: new Set(active.map((q) => q.id)),
    archived,
    byId,
    edition:
      edition ??
      (active === explorationCards
        ? 'prototype-27'
        : active.length === 900
          ? 'everyday-900'
          : 'custom'),
  };
}

export const legacyExplorationCatalog = createExplorationCatalog();

const checksum = (questions) =>
  createHash('sha256').update(JSON.stringify(questions)).digest('hex');

function reviewedQuestion(question) {
  assert(readyForPrototype(question), 'Unreviewed prototype question: ' + question.id);
  assert.equal(question.choices.length, 4);
  assert.equal(new Set(question.choices).size, 4);
  assert(Number.isInteger(question.correct) && question.correct >= 0 && question.correct < 4);
  assert(question.prompt && question.hint && question.explanation && question.quizTitle);
  assert(!question.choices.includes(question.quizTitle), 'A quiz heading cannot reveal an answer');
  assert(/^v1-(harbor|civic|science|history)-[a-f0-9]{12}$/.test(question.id));
  return {
    ...question,
    summary: question.learning.oneLine,
    source: {
      label: question.evidence[0].label,
      url: question.evidence[0].url,
      checkedAt: question.evidence[0].checkedAt,
    },
  };
}

export function loadReviewedCatalog() {
  let bank;
  try {
    bank = JSON.parse(
      readFileSync(new URL('../content/reviewed/bank.json', import.meta.url), 'utf8'),
    );
  } catch (error) {
    if (error.code === 'ENOENT') return legacyExplorationCatalog;
    throw error;
  }
  assert.equal(bank.mode, 'local-prototype-editorial');
  assert.equal(bank.sha256, checksum(bank.questions), 'Reviewed bank checksum mismatch');
  assert.equal(bank.questions.length, 900);
  for (const region of ['harbor', 'civic', 'science'])
    for (const difficulty of ['bronze', 'silver', 'gold'])
      assert.equal(
        bank.questions.filter((q) => q.regionId === region && q.difficulty === difficulty).length,
        100,
      );
  return {
    ...createExplorationCatalog(bank.questions.map(reviewedQuestion), explorationCards),
    sourceSha256: bank.sha256,
  };
}

export const reviewedExplorationCatalog = loadReviewedCatalog();

function loadDiscoveryCatalog(original) {
  if (!original.sourceSha256) return original;
  const bank = JSON.parse(
    readFileSync(new URL('../content/reviewed/discovery.json', import.meta.url), 'utf8'),
  );
  assert.equal(bank.published, false);
  assert.equal(
    bank.baseSha256,
    original.sourceSha256,
    'Rebuild discovery questions after base edits',
  );
  assert.equal(bank.sha256, checksum(bank.questions), 'Discovery bank checksum mismatch');
  assert.equal(bank.questions.length, 90);
  const active = bank.questions.map(reviewedQuestion);
  const currentIds = new Set(active.map((q) => q.id));
  const archived = original.archived.concat(original.active.filter((q) => !currentIds.has(q.id)));
  return createExplorationCatalog(active, archived, bank.version);
}

function appendHistoryCatalog(original) {
  const bank = JSON.parse(
    readFileSync(new URL('../content/reviewed/history.json', import.meta.url), 'utf8'),
  );
  assert.equal(bank.mode, 'local-prototype-editorial');
  assert.equal(bank.published, false);
  assert.equal(bank.sha256, checksum(bank.questions), 'History bank checksum mismatch');
  assert.equal(bank.questions.length, 18);
  for (const grade of ['bronze', 'silver', 'gold'])
    assert.equal(
      bank.questions.filter(
        (question) => question.regionId === 'history' && question.difficulty === grade,
      ).length,
      6,
    );
  const history = bank.questions.map(reviewedQuestion);
  const serials = new Set(
    [...original.active, ...original.archived].map((question) => question.number),
  );
  for (const question of history) {
    assert(!original.byId.has(question.id), 'History ID conflict');
    assert(!serials.has(question.number), 'History serial conflict');
    serials.add(question.number);
  }
  return createExplorationCatalog(
    [...original.active, ...history],
    original.archived,
    original.edition + '+' + bank.version,
  );
}

// 검수된 묶음 하나를 출제 목록에 붙여요. 은행에 있던 카드는 보관 목록에서 출제 목록으로 옮겨요(id·일련번호 유지).
// retireAll: 묶음 전체를 출제에서 빼고 보관 목록에만 둬요(이미 모은 카드·진행 중 문제는 그대로).
function appendReviewedBatch(original, [file, count, text, { retireAll = false } = {}]) {
  const bank = JSON.parse(text);
  assert.equal(bank.mode, 'local-prototype-editorial');
  assert.equal(bank.published, false);
  assert.equal(bank.sha256, checksum(bank.questions), file + ' checksum mismatch');
  assert.equal(bank.questions.length, count);
  const batch = bank.questions.map(reviewedQuestion);
  const ids = new Set(batch.map((q) => q.id));
  assert(!original.active.some((q) => ids.has(q.id)), file + ' ID conflict');
  // 출제에서 뺀(retired) 카드는 보관 목록에 남겨 이미 모은 기록과 진행 중 문제를 지켜요.
  const retired = (bank.retired ?? []).map(reviewedQuestion);
  if (retireAll)
    return createExplorationCatalog(original.active, [...original.archived.filter((q) => !ids.has(q.id)), ...batch, ...retired], original.edition + '+' + bank.version + '-retired');
  return createExplorationCatalog(
    [...original.active, ...batch],
    [...original.archived.filter((q) => !ids.has(q.id)), ...retired],
    original.edition + '+' + bank.version,
  );
}

// 붙이는 순서가 곧 출제 순서예요. 새 범주는 맨 아래에 한 묶음 더해요.
// 파일 읽기는 고정 경로 그대로 적어야 호스팅 빌드(build-hosted.mjs)가 내용을 묶어 넣어요.
const reviewedBatches = [
  [
    'harbor-batch.json',
    270,
    readFileSync(new URL('../content/reviewed/harbor-batch.json', import.meta.url), 'utf8'),
    { retireAll: true }, // 2026-12-22 창업자 결정: 생활경제 270문항은 출제에서 뺀다
  ],
  [
    'economics.json',
    300,
    readFileSync(new URL('../content/reviewed/economics.json', import.meta.url), 'utf8'),
  ],
  [
    'finance.json',
    300,
    readFileSync(new URL('../content/reviewed/finance.json', import.meta.url), 'utf8'),
  ],
  [
    'investment.json',
    300,
    readFileSync(new URL('../content/reviewed/investment.json', import.meta.url), 'utf8'),
  ],
  [
    'civil-law.json',
    300,
    readFileSync(new URL('../content/reviewed/civil-law.json', import.meta.url), 'utf8'),
  ],
  [
    'psychology.json',
    300,
    readFileSync(new URL('../content/reviewed/psychology.json', import.meta.url), 'utf8'),
  ],
  [
    'korean-history.json',
    300,
    readFileSync(new URL('../content/reviewed/korean-history.json', import.meta.url), 'utf8'),
  ],
  [
    'world-history.json',
    300,
    readFileSync(new URL('../content/reviewed/world-history.json', import.meta.url), 'utf8'),
  ],
  [
    'world-geography.json',
    300,
    readFileSync(new URL('../content/reviewed/world-geography.json', import.meta.url), 'utf8'),
  ],
  [
    'astronomy.json',
    300,
    readFileSync(new URL('../content/reviewed/astronomy.json', import.meta.url), 'utf8'),
  ],
  [
    'biology.json',
    300,
    readFileSync(new URL('../content/reviewed/biology.json', import.meta.url), 'utf8'),
  ],
];

export const defaultExplorationCatalog = reviewedBatches.reduce(
  appendReviewedBatch,
  appendHistoryCatalog(loadDiscoveryCatalog(reviewedExplorationCatalog)),
);
