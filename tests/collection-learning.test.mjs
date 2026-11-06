import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectionPage, renderCollection } from '../public/collection-ui.js';
import { knowledgeReveal, sourceLinks } from '../public/knowledge-reveal.js';
import { questionTitle, questionPreview } from '../public/question-presentation.js';

const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const cards = Array.from({ length: 900 }, (_, index) => ({
  id: 'q' + index,
  title: '개념 ' + index,
  regionId: ['harbor', 'civic', 'science'][Math.floor(index / 300)],
  difficulty: ['bronze', 'silver', 'gold'][Math.floor(index / 100) % 3],
  owned: index % 2 === 0,
}));

test('900장 도감은24장씩 표시하고 섬·등급·보유·검색을 함께 적용한다', () => {
  const first = collectionPage(cards).items;
  assert.equal(first.length, 24);
  assert.deepEqual(first, cards.filter((card) => card.owned).slice(0, 24));
  assert.equal(collectionPage(cards).pages, 38);
  assert.equal(collectionPage(cards, { collectionPage: 37 }).items.length, 12);
  assert.equal(collectionPage(cards, { collectionPage: 99999 }).page, 37);
  assert.equal(collectionPage(cards, { collectionPage: -1 }).page, 0);
  const filtered = collectionPage(cards, {
    filter: 'science',
    gradeFilter: 'gold',
    collectionSearch: ' 개념 89 ',
  });
  assert.equal(filtered.total, 10);
  assert(filtered.items.every((card) => card.regionId === 'science' && card.difficulty === 'gold'));
  const missing = collectionPage(cards, { gradeFilter: 'missing' });
  assert.equal(missing.total, 450);
  assert(missing.items.every((card) => !card.owned));
  assert.equal(collectionPage(cards, { collectionSearch: '없는 개념' }).total, 0);
  const ctx = {
    esc,
    heading: () => '',
    filter: 'all',
    gradeFilter: 'all',
    state: { collection: cards, archiveCards: [], legacyCards: [], regions: [], difficulties: [] },
  };
  let rendered = 0;
  const html = renderCollection(ctx, () => {
    rendered++;
    return 'card';
  });
  assert.equal(rendered, 24);
  assert.match(html, /1~24장/);
});

test('학습 해설은 새 배움·이유·생활예·범위를 나누고 원문 없는 이전 해설도 보존한다', () => {
  const content = {
    learning: {
      oneLine: '배운 한줄',
      why: '작동 원리',
      example: '가상 생활예',
      limit: '적용 조건',
    },
  };
  const html = knowledgeReveal({ esc }, content);
  for (const text of Object.values(content.learning)) assert(html.includes(text));
  assert.match(knowledgeReveal({ esc }, { explanation: '이전 세션의 설명' }), /이전 세션의 설명/);
  const hostile = knowledgeReveal(
    { esc },
    { learning: { oneLine: '<img src=x onerror=alert(1)>' } },
  );
  assert(!hostile.includes('<img'));
  const links = sourceLinks(
    { esc },
    {
      evidence: [
        { url: 'javascript:alert(1)', label: 'bad' },
        {
          url: 'https://example.org/source',
          label: '<script>label</script>',
          checkedAt: '2026-11-04',
          locator: '<b>section</b>',
        },
        { url: 'https://example.org/source', label: 'duplicate' },
      ],
    },
  );
  assert(!links.includes('javascript:'));
  assert(!links.includes('<script>'));
  assert(!links.includes('<b>'));
  assert.equal((links.match(/target="_blank"/g) ?? []).length, 1);
  assert(links.includes('rel="noopener noreferrer"'));
});

test('실버·골드도 정답이 이름인 문제에서 수집명·SVG가 먼저 답을 알려주지 않는다', () => {
  for (const difficulty of ['bronze', 'silver', 'gold']) {
    const card = { difficulty, title: '수집용 정답 명칭' };
    assert.notEqual(questionTitle(card), card.title);
    assert.equal(questionPreview(card, { image: 'island.webp' }).hideCollectibleArt, true);
  }
});
