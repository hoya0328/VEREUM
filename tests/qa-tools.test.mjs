import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  difficultyExamples,
  recommendedGrade,
  renderDifficultyTaster,
  ownedSheetCandidates,
  renderKnowledgeSheet,
  definitionForCopy,
  renderDefinitionCopy,
  createKnowledgeSheet,
} from '../public/qa-tools.js';

const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const card = (index, other = {}) => ({
  id: 'owned-' + index,
  owned: true,
  title: '소유 단어 ' + index,
  summary: '읽은 뜻 ' + index,
  difficulty: 'bronze',
  regionId: 'harbor',
  journal: { note: '개인 메모 667788' },
  playerId: 'private-owner-445566',
  recordScope: 'private-scope',
  ...other,
});
const ctx = (cards) => ({
  esc,
  state: { collection: cards, archiveCards: [], regions: [{ id: 'harbor', domain: '생활경제' }] },
});

function canvasFixture({ nullBlob = false } = {}) {
  const text = [],
    images = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      fillRect() {},
      fillText: (value) => text.push(value),
      drawImage: (...args) => images.push(args),
      measureText: (value) => ({ width: [...value].length * 20 }),
    }),
    toBlob: (done) =>
      done(nullBlob ? null : new Blob(['synthetic-canvas-test'], { type: 'image/png' })),
  };
  return {
    text,
    images,
    canvas,
    canvasFactory: () => canvas,
    imageLoader: async () => ({ naturalWidth: 512, naturalHeight: 768 }),
  };
}

test('공개 난도 예시는3개이며 카드/포인트 지급이나 실력 등급 판정으로 표시하지 않는다', () => {
  assert.equal(difficultyExamples.length, 3);
  for (let index = 0; index < difficultyExamples.length; index++) {
    const example = difficultyExamples[index];
    assert.equal(new Set(example.choices).size, example.choices.length);
    assert(Number.isInteger(example.correct) && example.correct < example.choices.length);
    const before = renderDifficultyTaster(ctx([]), { index });
    assert(before.includes('별개의 공개 예시'));
    assert(!before.includes(example.explanation));
    const after = renderDifficultyTaster(ctx([]), {
      index,
      answers: Array.from({ length: index + 1 }, (_, i) => difficultyExamples[i].correct),
    });
    assert(after.includes(example.explanation));
    assert(after.includes('qa-taster-next'));
  }
  assert.equal(recommendedGrade([0, 1, 0]), 'gold');
  assert.equal(recommendedGrade([0, 1, 2]), 'silver');
  assert.equal(recommendedGrade([2, 2, 2]), 'bronze');
  assert(
    renderDifficultyTaster(ctx([]), { index: 3, answers: [0, 1, 0] }).includes(
      '지식 수준을 판정한 결과는 아니며',
    ),
  );
});

test('큐레이션 후보와 복사는 엄격한 소유 카드만 쓰고 비공개 메모를 포함하지 않는다', () => {
  const a = card(1),
    hidden = card(2, { owned: false, title: '숨겨야 하는 후보' });
  const state = {
    collection: [a, hidden, card(3, { owned: 1 }), card(4, { id: '../private' })],
    archiveCards: [a, card(5)],
  };
  assert.deepEqual(
    ownedSheetCandidates(state).map((item) => item.id),
    ['owned-1', 'owned-5'],
  );
  const text = definitionForCopy(state, a.id);
  assert(text.includes(a.title) && text.includes(a.summary));
  assert(!text.includes(a.journal.note));
  assert(!text.includes(a.playerId));
  assert.throws(() => definitionForCopy(state, hidden.id), /모은 카드/);
});

test('큐레이션은 소유 그림을6장씩 나누고 외부 preview URL·HTML·비공개 메모를 렌더하지 않는다', () => {
  const cards = Array.from({ length: 20 }, (_, i) => card(i));
  cards[0].title = '<img src=x onerror=alert(1)>';
  const html = renderKnowledgeSheet(ctx(cards), {
    kind: 'curation',
    selected: [cards[0].id],
    page: 0,
    previewUrl: 'https://outside.example/secret',
    error: '<script>bad()</script>',
  });
  assert.equal((html.match(/class="qa-curation-card/g) ?? []).length, 6);
  assert(html.includes('qa-curation-page'));
  assert(!html.includes('outside.example'));
  assert(!html.includes('<script>'));
  assert(!html.includes('<img src=x'));
  assert(!html.includes('개인 메모 667788'));
  assert(html.includes('&lt;img'));
  assert(!renderDefinitionCopy(ctx(cards), cards[0].id).includes('<img src=x'));
  const second = renderKnowledgeSheet(ctx(cards), { kind: 'curation', selected: [], page: 1 });
  assert(!second.includes('data-card="owned-0"'));
  assert(second.includes('data-card="owned-6"'));
});

test('3장/6장 그림은 기존공개projection만 그리며 PNG 크기/자원정리를 확인한다', async () => {
  for (const count of [3, 6]) {
    const fixture = canvasFixture();
    const cards = Array.from({ length: count }, (_, i) => card(i));
    const result = await createKnowledgeSheet(cards, fixture);
    assert.equal(result.blob.type, 'image/png');
    assert.equal(result.width, 1080);
    assert.equal(result.height, count === 3 ? 1440 : 1920);
    assert.equal(fixture.images.length, count);
    assert.equal(fixture.canvas.width, 0);
    const painted = fixture.text.join('\n');
    assert(!painted.includes('개인 메모 667788'));
    assert(!painted.includes('private-owner-445566'));
    assert(!painted.includes('private-scope'));
    assert(!painted.includes('owned-0'));
    assert(painted.includes(cards[0].title));
  }
});

test('그림 생성은 미수집·중복·잘못된수·취소·실패를 끝까지 차단한다', async () => {
  const cards = [card(1), card(2), card(3)];
  await assert.rejects(createKnowledgeSheet(cards.slice(0, 2), canvasFixture()));
  await assert.rejects(createKnowledgeSheet([cards[0], cards[0], cards[1]], canvasFixture()));
  await assert.rejects(
    createKnowledgeSheet([cards[0], cards[1], { ...cards[2], owned: false }], canvasFixture()),
  );
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(
    createKnowledgeSheet(cards, { ...canvasFixture(), signal: aborted.signal }),
    { name: 'AbortError' },
  );
  const nullBlob = canvasFixture({ nullBlob: true });
  await assert.rejects(createKnowledgeSheet(cards, nullBlob), /저장/);
  assert.equal(nullBlob.canvas.width, 0);
  const pending = new AbortController();
  const fixture = canvasFixture();
  const task = createKnowledgeSheet(cards, {
    ...fixture,
    signal: pending.signal,
    imageLoader: () => new Promise(() => {}),
  });
  pending.abort();
  await assert.rejects(task, { name: 'AbortError' });
  assert.equal(fixture.canvas.width, 0);
});
