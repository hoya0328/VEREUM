import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questionParts } from '../public/question-presentation.js';
import { defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
import { collectionPage } from '../public/collection-ui.js';

test('90개 상황/질문 분리는 원문의 단어·문장부호를 지우거나 정답을 보태지 않는다', () => {
  let separated = 0;
  for (const question of defaultExplorationCatalog.active) {
    const { scene, ask } = questionParts(question.prompt);
    assert.equal(
      [scene, ask].filter(Boolean).join(' ').replace(/\s+/gu, ' '),
      question.prompt.trim().replace(/\s+/gu, ' '),
      question.id,
    );
    if (scene) separated++;
  }
  assert(separated > 60, 'most reviewed situational questions have an independent question line');
  assert.deepEqual(questionParts('이 말은 무엇일까요?'), { scene: '', ask: '이 말은 무엇일까요?' });
});
test('도감은 모은 카드의 뜻·메모와 한글 정규화로 찾으며 미수집 지식은 검색에 쓰지 않는다', () => {
  const cards = [
    { id: 'owned', title: '단위가격', owned: true, searchText: '같은 용량 비교 세제 장보기 메모' },
    { id: 'unowned', title: '관세', owned: false, searchText: '공개하지 않는 세제' },
  ];
  assert.deepEqual(
    collectionPage(cards, { collectionSearch: '세제' }).items.map((c) => c.id),
    ['owned'],
  );
  assert.deepEqual(
    collectionPage(cards, { collectionSearch: '장보기' }).items.map((c) => c.id),
    ['owned'],
  );
  assert.equal(collectionPage(cards, { collectionSearch: '단위가격'.normalize('NFD') }).total, 1);
});
