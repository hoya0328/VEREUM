import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createHomeContinuity,
  firstRecordReminder,
  rediscoveryCard,
  rediscovery,
  mapTrails,
} from '../public/home-continuity.js';
import { mobileHome } from '../public/mobile-home.js';
import { firstCollection } from '../public/personal-space.js';
import { renderCollection } from '../public/collection-ui.js';

const DAY = 86_400_000;
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icon = () => '';
function state(overrides = {}) {
  return {
    recordScope: 'synthetic-viewer-A',
    serverTime: Date.parse('2026-12-01T12:00:00+09:00'),
    player: { avatar: 'male' },
    recordSafety: { configured: false },
    collection: [
      { id: 'owned-one', owned: true, title: '소유한 말', summary: '소유한 정의', acquiredAt: 0 },
    ],
    ...overrides,
  };
}

test('첫 수집 안내는 선택형이며 복구된 기록·다른 게스트와 브라우저 차단을 구분한다', () => {
  const values = new Map();
  const model = createHomeContinuity({
    storage: { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) },
  });
  const owner = state();
  assert.equal(model.snapshot(owner).showBackup, true);
  model.dismissBackup(owner);
  assert.equal(model.snapshot(owner).showBackup, false);
  assert.equal(model.snapshot(state({ recordScope: 'synthetic-viewer-B' })).showBackup, true);
  assert.equal(
    model.snapshot(state({ recordScope: 'synthetic-viewer-B', recordSafety: { configured: true } }))
      .showBackup,
    false,
  );
  assert.deepEqual([...values.values()], ['dismissed']);
  assert(!JSON.stringify([...values]).includes('owned-one'));
  assert.equal(model.snapshot(state({ collection: [] })).showBackup, false);
  const blocked = createHomeContinuity({
    storage: {
      getItem() {
        throw Error('blocked');
      },
      setItem() {
        throw Error('blocked');
      },
    },
  });
  assert.equal(blocked.snapshot(owner).showBackup, true);
  blocked.dismissBackup(owner);
  assert.equal(blocked.snapshot(owner).showBackup, false);
  const html = firstRecordReminder({ continuity: { showBackup: true } });
  assert.match(html, /data-action="about"/);
  assert.match(html, /data-action="dismiss-backup-reminder"/);
  assert(!html.includes('confirm-recovery-issue'));
});

test('재발견은 오래된 소유 카드만 읽기용으로 투영하고 개인 검색 텍스트·미수집 제목은 제외한다', () => {
  const now = state().serverTime;
  const owner = state({
    collection: [
      {
        id: 'pending-hidden',
        title: '미수집 비밀',
        summary: '노출하면 안 됨',
        owned: false,
        acquiredAt: 0,
      },
      { id: 'just-owned', title: '방금 모음', owned: true, acquiredAt: now },
      {
        id: 'older-noted',
        title: '<img src=x>',
        summary: '<script>bad</script>',
        owned: true,
        noted: true,
        searchText: '개인 메모 비밀4455',
        acquiredAt: now - 3 * DAY,
      },
    ],
  });
  const result = rediscoveryCard(owner);
  assert.equal(result.id, 'older-noted');
  assert.deepEqual(Object.keys(result).sort(), ['id', 'noted', 'summary', 'title']);
  const html = rediscovery({ esc, continuity: { rediscovery: result } });
  assert(!html.includes('미수집 비밀'));
  assert(!html.includes('개인 메모 비밀4455'));
  assert(!html.includes('<img src=x>'));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /data-action="explore-card"/);
  assert(!html.includes('explore-answer'));
  const model = createHomeContinuity();
  model.dismissRediscovery(owner);
  assert.equal(model.snapshot(owner).rediscovery, null);
  assert.equal(
    model.snapshot({ ...owner, recordScope: 'synthetic-other' }).rediscovery.id,
    'older-noted',
  );
});

test('완료 홈은 뜻을 그림보다 먼저 보여주고 추가 섬 수를 현재 상태에서 읽는다', () => {
  const s = state({
    daily: {
      completed: true,
      phase: 'won',
      difficulty: 'bronze',
      title: '수수료',
      cardId: 'owned-one',
      takeaway: '거래를 처리한 대가',
    },
    activeEncounter: null,
    settings: { difficulty: 'bronze' },
    difficulties: [{ id: 'bronze', label: '브론즈' }],
    lives: { available: 2 },
    recovery: [],
    personal: null,
    regions: ['harbor', 'civic', 'science', 'history'].map((id) => ({
      id,
      short: id,
      name: id,
      domain: id,
      grades: [{ id: 'bronze', fresh: 1 }],
    })),
  });
  const html = mobileHome({ state: s, esc, icon }, () => '');
  assert(html.indexOf('class="today-memory"') < html.indexOf('class="daily-card-stage'));
  assert.match(html, /4개의 섬/);
  assert(!html.includes('세 개의 섬'));
});

test('새 섬이 추가되어도 기존 세 분야 목표의 의미와 분모는 바뀌지 않는다', () => {
  const regions = ['harbor', 'civic', 'science', 'history'].map((id) => ({ id, domain: id }));
  const html = firstCollection({
    state: {
      regions,
      personal: { goal: { completed: 3, regionIds: ['harbor', 'civic', 'science'], target: 3 } },
    },
    esc,
    icon,
  });
  assert.match(html, /3\/3/);
  assert.equal((html.match(/data-action="map-region"/g) ?? []).length, 3);
  assert(!html.includes('data-region="history"'));
});

test('지도 여정은 현재 섬의 목표만 연결하고 추첨 고정으로 설명하지 않는다', () => {
  const html = mapTrails({
    state: {
      trails: [
        { id: 'harbor-a', regionId: 'harbor', title: '장보기', completed: 2, total: 6 },
        { id: 'science-a', regionId: 'science', title: '밤하늘', completed: 1, total: 6 },
      ],
    },
    selectedIsland: 'science',
    esc,
  });
  assert.match(html, /data-trail="science-a"/);
  assert(!html.includes('harbor-a'));
  assert.match(html, /난도 안에서 무작위/);
});

test('도감 검색·보유탭·정렬은 노출하고 보조 도구만 한 접기 안에 둔다', () => {
  const s = state({
    archiveCards: [],
    legacyCards: [],
    trails: [{ id: 'trail' }],
    difficulties: [{ id: 'bronze', label: '브론즈' }],
    regions: [{ id: 'harbor', domain: '경제', short: '무역항', total: 30, owned: 1 }],
  });
  const html = renderCollection(
    { state: s, esc, icon, collectionSort: 'name', ownershipFilter: 'all', collectionSearch: '' },
    () => '<div>카드 아트</div>',
  );
  const detailsStart = html.indexOf('<details class="collection-filters"'),
    detailsEnd = html.indexOf('</details>', detailsStart);
  const noteLink = html.indexOf('data-action="notebook-open"');
  assert(noteLink > detailsStart && noteLink < detailsEnd);
  assert(html.indexOf('data-collection-search') < detailsStart);
  assert(html.indexOf('collection-ownership') < detailsStart);
  assert(html.indexOf('data-action="collection-sort"') > detailsEnd);
  assert.match(html, /현재 이름순/);
  assert.match(html, /data-action="qa-curation-open"/);
});
