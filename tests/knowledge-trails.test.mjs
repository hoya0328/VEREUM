import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { knowledgeTrails } from '../server/knowledge-trails.mjs';
import {
  renderTrailLibrary,
  renderTrailHome,
  renderTrailDetail,
} from '../public/knowledge-trails.js';

function fixture(t) {
  const game = new ExplorationGame(
    ':memory:',
    () => Date.parse('2026-11-30T12:00:00Z'),
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('1'.repeat(64));
  const other = game.identify('2'.repeat(64));
  game.setAvatar(owner, 'male', 'harbor');
  game.setAvatar(other, 'female', 'science');
  return { game, owner, other };
}

function collect(game, player, cardId) {
  const card = game.explorationCatalog.byId.get(cardId);
  const index = game
    .freshPool(player, card.regionId, card.difficulty)
    .findIndex((c) => c.id === cardId);
  assert(index >= 0);
  let choose = true;
  game.draw = () => {
    if (choose) {
      choose = false;
      return index;
    }
    return 0;
  };
  const nodeId = { bronze: 0, silver: 2, gold: 4 }[card.difficulty];
  const encounter = game.openNode(player, card.regionId, card.difficulty, nodeId);
  const question = JSON.parse(game.encounter(player, encounter.id).question_json);
  const result = game.answerEncounter(player, encounter.id, 0, question.correct);
  game.acknowledgeEncounter(player, encounter.id);
  game.draw = () => 0;
  return result;
}

function dbSnapshot(game) {
  return game
    .all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .map(({ name }) => [name, game.all(`SELECT * FROM "${name}" ORDER BY rowid`)]);
}

function context(game, player) {
  const state = game.explorationState(player);
  state.trails = knowledgeTrails(game, player);
  return {
    state,
    icon: (name) => `<svg class="icon" aria-hidden="true" data-icon="${name}"></svg>`,
    esc: (value) =>
      String(value ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      ),
  };
}

test('지식 여정은기존6개와조선3개로구성하고 미수집/진행 카드의 정답 식별 정보를 반환하지 않는다', (t) => {
  const { game, owner } = fixture(t);
  const encounter = game.openDaily(owner);
  const hidden = game.encounter(owner, encounter.id).card_id;
  const before = dbSnapshot(game);
  const trails = knowledgeTrails(game, owner);
  assert.equal(trails.length, 9);
  assert.deepEqual(
    [...new Set(trails.map((trail) => trail.regionId))],
    ['harbor', 'civic', 'science', 'history'],
  );
  assert(
    trails.every((trail) => trail.total === 6 && trail.completed === 0 && trail.status === 'new'),
  );
  assert(
    trails.every((trail) =>
      trail.cards.every((card) => Object.keys(card).sort().join(',') === 'difficulty,owned'),
    ),
  );
  const serialized = JSON.stringify(trails);
  // Fixed editorial copy can contain everyday words that are also card titles (e.g. 가격표 ⊃ 가격).
  const dynamic = JSON.stringify(trails.map(({ title, description, ...rest }) => rest));
  assert(!serialized.includes(hidden));
  for (const card of game.explorationCatalog.active) {
    assert(!serialized.includes(card.id), card.id);
    assert(!dynamic.includes(card.title), card.title);
    assert(!serialized.includes(card.learning?.oneLine), card.title);
  }
  assert(!serialized.includes('correct'));
  assert(!serialized.includes('hint'));
  assert(!serialized.includes('answers'));
  assert.deepEqual(dbSnapshot(game), before);
});

test('획득한 카드만 여정에 공개하고 다른 플레이어·진행 중 오답과 구분한다', (t) => {
  const { game, owner, other } = fixture(t);
  const cardId = 'v1-harbor-bada97d0c3f1';
  const earned = collect(game, owner, cardId);
  const trail = knowledgeTrails(game, owner)[0];
  assert.equal(trail.completed, 1);
  assert.equal(trail.status, 'in-progress');
  assert.equal(trail.cards[0].id, earned.card.id);
  assert.equal(trail.cards[0].title, earned.card.title);
  assert.equal(trail.cards[0].owned, true);
  assert.equal(trail.next.difficulty, 'bronze');
  assert.equal(knowledgeTrails(game, other)[0].completed, 0);
  assert(!JSON.stringify(knowledgeTrails(game, other)).includes(cardId));
  const pending = game.openNode(owner, 'harbor', 'bronze', 0);
  const q = JSON.parse(game.encounter(owner, pending.id).question_json);
  game.answerEncounter(owner, pending.id, 0, (q.correct + 1) % q.choices.length);
  assert.equal(
    knowledgeTrails(game, owner).reduce((n, item) => n + item.completed, 0),
    1,
  );
});

test('전체 수집은 완료 상태로만 파생되며 새 보상·라이프·테이블·일일 배정을 만들지 않는다', (t) => {
  const { game, owner } = fixture(t);
  const ids = [
    'v1-harbor-bada97d0c3f1',
    'v1-harbor-0c07e7b5e876',
    'v1-harbor-6e87c5a64cc0',
    'v1-harbor-922e33334410',
    'v1-harbor-3526bd93cee0',
    'v1-harbor-aa3900cc718d',
  ];
  for (const id of ids) collect(game, owner, id);
  const before = dbSnapshot(game);
  for (let index = 0; index < 3; index++) {
    const trail = knowledgeTrails(game, owner, game.discoverySets(owner))[0];
    assert.equal(trail.status, 'complete');
    assert.equal(trail.completed, 6);
    assert.equal(trail.next, null);
    assert(trail.cards.every((card) => card.owned));
  }
  assert.deepEqual(dbSnapshot(game), before);
  assert.equal(game.dailyEncounter(owner), null);
  assert.equal(game.lives(owner).available, 3);
});

test('여정 추천은 다음 미수집 난도를 제안하고 미수집ID·문항을 직접 고르게 하지 않는다', (t) => {
  const { game, owner } = fixture(t);
  for (const id of ['v1-harbor-bada97d0c3f1', 'v1-harbor-0c07e7b5e876', 'v1-harbor-6e87c5a64cc0'])
    collect(game, owner, id);
  const trail = knowledgeTrails(game, owner)[0];
  assert.deepEqual(trail.next, { regionId: 'harbor', difficulty: 'bronze' }); // 기회비용은 경제학 브론즈예요(2026-12-27)
  assert.equal(trail.completed, 3);
  const ctx = context(game, owner);
  const html = renderTrailDetail(ctx, trail.id);
  assert(html.includes('data-action="trail-map" data-region="harbor" data-difficulty="bronze"'));
  assert(html.includes('문제는 난도 안에서 랜덤으로 만나요.'));
  assert(html.includes('바로 나오는 것은 아니에요.'));
  assert(!html.includes('v1-harbor-922e33334410'));
  assert(!html.includes('매몰비용'));
});

test('여정 UI는 빈 상태·보유 카드·미수집 가림·완료 상태·HTML 이스케이프를 지원한다', (t) => {
  const { game, owner } = fixture(t);
  const ctx = context(game, owner);
  assert(renderTrailLibrary(ctx).includes('지식 여정'));
  assert(renderTrailHome(ctx).includes('이어서 모아볼까요?'));
  const detail = renderTrailDetail(ctx, 'night-sky');
  assert.equal((detail.match(/아직 만나지 않은 카드/g) ?? []).length, 6);
  assert(!detail.includes('/assets/illustrated/v1-'));
  assert(!detail.includes('data-action="explore-card"'));
  assert(renderTrailDetail(ctx, 'missing').includes('여정을 불러오지 못했어요'));
  assert.equal(renderTrailHome({ ...ctx, state: { ...ctx.state, trails: [] } }), '');
  const custom = {
    ...ctx,
    state: {
      ...ctx.state,
      trails: [
        {
          ...ctx.state.trails[0],
          title: '<script>unsafe</script>',
          status: 'complete',
          completed: 6,
          next: null,
        },
      ],
    },
  };
  const html = renderTrailDetail(custom, custom.state.trails[0].id);
  assert(!html.includes('<script>'));
  assert(html.includes('&lt;script&gt;unsafe&lt;/script&gt;'));
  assert(html.includes('이 여정의 카드를 모두 모았어요'));
  assert(!html.includes('data-action="trail-map"'));
});

test('과거 콘텐츠판에는 미완성 여정을 억지로 노출하지 않는다', (t) => {
  const { game, owner } = fixture(t);
  const catalog = game.explorationCatalog;
  game.explorationCatalog = { ...catalog, active: [] };
  assert.deepEqual(knowledgeTrails(game, owner), []);
});
