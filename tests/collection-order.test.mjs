import test from 'node:test';
import assert from 'node:assert/strict';
import { collectionPage, renderCollection } from '../public/collection-ui.js';

const card = (id, title, extra = {}) => ({
  id,
  title,
  owned: false,
  regionId: 'harbor',
  difficulty: 'bronze',
  ...extra,
});
const ids = (result) => result.items.map((item) => item.id);

test('기본 정렬은 보유 먼저·최근 획득순을 유지하고 원래 배열을 바꾸지 않는다', () => {
  const cards = [
    card('missing-a', '가계부'),
    card('old', '고정비', { owned: true, acquiredAt: 10 }),
    card('missing-b', '기회비용'),
    card('new', '매몰비용', { owned: true, acquiredAt: 50 }),
    card('same-time', '한계비용', { owned: true, acquiredAt: 50 }),
  ];
  const original = structuredClone(cards);
  const expected = ['new', 'same-time', 'old', 'missing-a', 'missing-b'];
  assert.deepEqual(ids(collectionPage(cards)), expected);
  assert.deepEqual(ids(collectionPage(cards, { collectionSort: 'recent' })), expected);
  assert.deepEqual(cards, original);
});

test('이름순은 한국어·숫자 순서로 정렬하되 미수집 이름이 앞서도 보유 카드를 먼저 둔다', () => {
  const cards = [
    card('missing-first-name', '가계부'),
    card('ten', '개념 10', { owned: true, acquiredAt: 80 }),
    card('two', '개념 2', { owned: true, acquiredAt: 1 }),
    card('korean-b', '매몰비용', { owned: true }),
    card('korean-a', '고정비', { owned: true }),
    card('missing-z', '한계비용'),
  ];
  assert.deepEqual(ids(collectionPage(cards, { collectionSort: 'name' })), [
    'two',
    'ten',
    'korean-a',
    'korean-b',
    'missing-first-name',
    'missing-z',
  ]);
});

test('동일 이름과 한글 정규화가 같은 이름은 최근 획득순으로 안정적으로 구별한다', () => {
  const cards = [
    card('nfc-old', '가계부', { owned: true, acquiredAt: 10 }),
    card('nfd-new', '가계부'.normalize('NFD'), { owned: true, acquiredAt: 20 }),
    card('same-old', '고정비', { owned: true, acquiredAt: 30 }),
    card('same-new', '고정비', { owned: true, acquiredAt: 40 }),
  ];
  assert.deepEqual(ids(collectionPage(cards, { collectionSort: 'name' })), [
    'nfd-new',
    'nfc-old',
    'same-new',
    'same-old',
  ]);
});

test('이름순도 분야·난도·메모 검색·저장/메모/미수집 조건과 함께 적용된다', () => {
  const cards = [
    card('two', '개념 2', { owned: true, saved: true, noted: true, searchText: '장보기 메모' }),
    card('ten', '개념 10', { owned: true, saved: true, noted: true, searchText: '장보기 예시' }),
    card('silver', '개념 1', {
      owned: true,
      saved: true,
      difficulty: 'silver',
      searchText: '장보기',
    }),
    card('civic', '개념 0', { owned: true, saved: true, regionId: 'civic', searchText: '장보기' }),
    card('hidden', '가계부', { searchText: '장보기는 아직 공개하지 않는 뜻' }),
  ];
  const filters = {
    collectionSort: 'name',
    filter: 'harbor',
    gradeFilter: 'bronze',
    collectionSearch: '장보기',
  };
  for (const ownershipFilter of ['saved', 'noted', 'owned'])
    assert.deepEqual(ids(collectionPage(cards, { ...filters, ownershipFilter })), ['two', 'ten']);
  assert.deepEqual(
    ids(collectionPage(cards, { collectionSort: 'name', ownershipFilter: 'missing' })),
    ['hidden'],
  );
  assert.equal(
    collectionPage(cards, { ...filters, ownershipFilter: 'missing' }).total,
    0,
    'unowned knowledge is not searched',
  );
});

test('잘못된 정렬 값은 최근 모은 순으로 돌아간다', () => {
  const cards = [
    card('older', '가계부', { owned: true, acquiredAt: 1 }),
    card('newer', '한계비용', { owned: true, acquiredAt: 2 }),
  ];
  for (const collectionSort of ['', 'title', null, false, {}, []])
    assert.deepEqual(ids(collectionPage(cards, { collectionSort })), ['newer', 'older']);
});

test('900장 도감은 두 정렬 모두 페이지 경계에서 중복·누락 없이 24장씩 제공한다', () => {
  const cards = Array.from({ length: 900 }, (_, i) =>
    card(`card-${i + 1}`, `개념 ${i + 1}`, {
      owned: i % 2 === 1,
      acquiredAt: i % 2 === 1 ? i + 1 : 0,
    }),
  );
  for (const collectionSort of ['recent', 'name']) {
    const first = collectionPage(cards, { collectionSort });
    assert.equal(first.total, 900);
    assert.equal(first.pages, 38);
    const all = Array.from({ length: first.pages }, (_, collectionPageIndex) => {
      const page = collectionPage(cards, { collectionSort, collectionPage: collectionPageIndex });
      assert.equal(page.items.length, collectionPageIndex === 37 ? 12 : 24);
      return page.items;
    }).flat();
    assert.equal(new Set(all.map((item) => item.id)).size, 900);
    assert(all.slice(0, 450).every((item) => item.owned));
    assert(all.slice(450).every((item) => !item.owned));
    assert.equal(all[0].id, collectionSort === 'name' ? 'card-2' : 'card-900');
  }
});

test('도감의 정렬 버튼은 현재·다음 순서를 설명하고 보관 도감에도 적용된다', () => {
  const current = [card('current', '현재 카드')];
  const archive = [card('ten', '이전 10'), card('two', '이전 2')];
  const ctx = {
    state: {
      collection: current,
      archiveCards: archive,
      regions: [],
      difficulties: [],
      legacyCards: [],
    },
    esc: (value) => String(value ?? ''),
    icon: () => '',
    collectionScope: 'archive',
    collectionSort: 'name',
  };
  const render = (context) =>
    renderCollection(context, (_ctx, item) => `<span>${item.title}</span>`);
  const named = render(ctx);
  assert(named.indexOf('data-card="two"') < named.indexOf('data-card="ten"'));
  assert(named.includes('data-action="collection-sort" data-sort="recent"'));
  assert(named.includes('현재 이름순. 최근 모은 순으로 바꾸기.'));
  assert(named.includes('모은 카드 먼저'));
  const fallback = render({ ...ctx, collectionSort: 'invalid' });
  assert(fallback.includes('data-sort="name"'));
  assert(fallback.includes('현재 최근 모은 순. 이름순으로 바꾸기.'));
  assert(fallback.includes('id="collection-results"'));
});
