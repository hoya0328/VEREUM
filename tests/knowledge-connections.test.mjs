import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { PAIRS, knowledgeConnections } from '../server/knowledge-connections.mjs';
import { categoryOf } from '../server/edition-categories.mjs';
import { renderConnections } from '../public/knowledge-connections.js';

const unitPrice = 'v1-harbor-bada97d0c3f1';
const shrinkflation = 'v1-harbor-818c094690a1';

function fixture(t) {
  const game = new ExplorationGame(
    ':memory:',
    () => Date.parse('2026-12-01T00:00:00+09:00'),
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('1'.repeat(64));
  const other = game.identify('2'.repeat(64));
  game.setAvatar(owner, 'male', 'harbor');
  game.setAvatar(other, 'female', 'science');
  const seedOwned = (player, cardId) =>
    game.run(
      'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,?)',
      player,
      cardId,
      game.now(),
      0,
    );
  return { game, owner, other, seedOwned };
}

function snapshot(game) {
  return game
    .all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .map(({ name }) => ({ name, rows: game.all(`SELECT * FROM "${name}" ORDER BY rowid`) }));
}

function context(game, owner) {
  return {
    state: game.explorationState(owner),
    esc: (value) =>
      String(value ?? '').replace(
        /[&<>"']/g,
        (character) =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
      ),
  };
}

test('편집한 23쌍은 처음 108개에서 양방향·같은 섬으로 연결하고 기존 정의만 재사용한다', (t) => {
  const { game, owner, seedOwned } = fixture(t);
  for (const card of game.explorationCatalog.active) seedOwned(owner, card.id);
  for (const source of game.explorationCatalog.active) {
    const result = knowledgeConnections(game, owner, source.id);
    assert.equal(result.sourceId, source.id);
    assert.equal(result.regionId, source.regionId);
    for (const related of result.related) {
      const target = game.explorationCatalog.byId.get(related.id);
      assert(target);
      assert.equal(target.regionId, source.regionId);
      assert.equal(related.summary, target.learning.oneLine);
      assert.deepEqual(Object.keys(related).sort(), [
        'difficulty',
        'id',
        'regionId',
        'summary',
        'title',
      ]);
      if (categoryOf(source)) {
        // 범주 카드는 오답 보기·같은 출처로 자동 연결돼요: 같은 범주, 최대 4장. 손으로 이은 짝만 숨긴 옛 카드일 수 있어요.
        assert([categoryOf(source), null].includes(categoryOf(target)));
      }
    }
    assert(result.related.length <= 4);
  }
  assert.equal(PAIRS.length, 23);
  assert.equal(new Set(PAIRS.flat()).size, 46);
  // 한 장만 새 분야로 옮겨 간 짝(2027-01-01: 유성–운석, 항성–외계행성)은 섬이 달라져 잇지 않아요.
  const region = (id) => game.explorationCatalog.byId.get(id).regionId;
  assert(PAIRS.filter(([a, b]) => region(a) !== region(b)).length <= 2);
  for (const [a, b] of [...PAIRS, ...PAIRS.map(([a, b]) => [b, a])])
    assert.equal(
      knowledgeConnections(game, owner, a).related.some((card) => card.id === b),
      region(a) === region(b),
      a + '/' + b,
    );
});

test('이웃을 아직 소유하지 않거나 다른 게스트만 보유하면 후보 식별자·이름·개수를 반환하지 않는다', (t) => {
  const { game, owner, other, seedOwned } = fixture(t);
  seedOwned(owner, unitPrice);
  seedOwned(other, shrinkflation);
  const result = knowledgeConnections(game, owner, unitPrice);
  assert.deepEqual(result, { sourceId: unitPrice, regionId: 'harbor', related: [] });
  const serialized = JSON.stringify(result);
  const hidden = game.explorationCatalog.byId.get(shrinkflation);
  for (const value of [hidden.id, hidden.title, hidden.learning.oneLine])
    assert(!serialized.includes(value));
  assert(!Object.hasOwn(result, 'missingCount'));
  assert(!Object.hasOwn(result, 'total'));
  assert.throws(() => knowledgeConnections(game, other, unitPrice), {
    code: 'CARD_NOT_OWNED',
    status: 403,
  });
  assert.throws(() => knowledgeConnections(game, 'missing-player', unitPrice), {
    code: 'NOT_FOUND',
  });
});

test('source의 진행 중 문제·힌트·해설은 소유권을 대신하지 않는다', (t) => {
  const { game, owner } = fixture(t);
  const encounter = game.openNode(owner, 'harbor', 'bronze', 0);
  const question = JSON.parse(game.encounter(owner, encounter.id).question_json);
  assert.throws(() => knowledgeConnections(game, owner, question.id), { code: 'CARD_NOT_OWNED' });
  game.answerEncounter(owner, encounter.id, 0, (question.correct + 1) % question.choices.length);
  assert.throws(() => knowledgeConnections(game, owner, question.id), { code: 'CARD_NOT_OWNED' });
  game.revealEncounter(owner, encounter.id);
  assert.throws(() => knowledgeConnections(game, owner, question.id), { code: 'CARD_NOT_OWNED' });
  assert.throws(() => knowledgeConnections(game, owner, 'pending-' + encounter.id), {
    code: 'NOT_FOUND',
  });
});

test('연결 조회는 개인 메모·진행·첫답·원장·라이프·일일 배정 등 모든 저장값을 바꾸지 않는다', (t) => {
  const { game, owner, seedOwned } = fixture(t);
  seedOwned(owner, unitPrice);
  seedOwned(owner, shrinkflation);
  game.updateJournal(owner, unitPrice, { note: '비공개 source 메모 445566', revision: 0 });
  game.updateJournal(owner, shrinkflation, { note: '비공개 related 메모 998877', revision: 0 });
  const encounter = game.openDaily(owner);
  const question = JSON.parse(game.encounter(owner, encounter.id).question_json);
  game.answerEncounter(owner, encounter.id, 0, (question.correct + 1) % question.choices.length);
  const before = snapshot(game);
  const lives = game.lives(owner);
  const result = knowledgeConnections(game, owner, unitPrice);
  assert.equal(result.related[0].id, shrinkflation);
  assert(!JSON.stringify(result).includes('비공개'));
  assert(!JSON.stringify(result).includes('correct'));
  assert(!JSON.stringify(result).includes('question'));
  assert.deepEqual(snapshot(game), before);
  assert.deepEqual(game.lives(owner), lives);
  assert.equal(game.currentEncounter(owner).id, encounter.id);
});

test('과거판의 보유 카드는 호환되며 비활성 이웃은 다시 공개하지 않는다', (t) => {
  const { game, owner, seedOwned } = fixture(t);
  seedOwned(owner, unitPrice);
  seedOwned(owner, shrinkflation);
  const original = game.explorationCatalog;
  game.explorationCatalog = {
    ...original,
    active: original.active.filter((card) => card.id !== shrinkflation),
  };
  assert.deepEqual(knowledgeConnections(game, owner, unitPrice).related, []);
  game.explorationCatalog = original;
  const archived = original.archived[0];
  assert(archived);
  seedOwned(owner, archived.id);
  assert.deepEqual(knowledgeConnections(game, owner, archived.id), {
    sourceId: archived.id,
    regionId: archived.regionId,
    related: [],
  });
});

test('연결 렌더는 보유 카드 읽기/비교와 빈 분야 링크를 제공하고 HTML·개인 메모를 노출하지 않는다', (t) => {
  const { game, owner, seedOwned } = fixture(t);
  seedOwned(owner, unitPrice);
  const ctx = context(game, owner);
  const empty = renderConnections(ctx, knowledgeConnections(game, owner, unitPrice));
  assert(empty.includes('data-action="map-region" data-region="harbor"'));
  assert(!empty.includes('data-other='));
  assert(!empty.includes(shrinkflation));
  assert.equal(renderConnections(ctx), '');
  seedOwned(owner, shrinkflation);
  const data = knowledgeConnections(game, owner, unitPrice);
  const html = renderConnections(ctx, data);
  assert(
    html.includes(
      `data-action="compare-with" data-card="${unitPrice}" data-other="${shrinkflation}"`,
    ),
  );
  assert(html.includes(`data-action="explore-card" data-card="${shrinkflation}"`));
  assert(html.includes('함께 읽기 위한 편집 제안이에요.'));
  const hostile = renderConnections(ctx, {
    ...data,
    related: [
      {
        ...data.related[0],
        title: '<img src=x onerror=alert(1)>',
        summary: '<script>bad</script>',
        journal: { note: 'secret-note-fixture' },
      },
    ],
  });
  assert(!hostile.includes('<img src=x'));
  assert(!hostile.includes('<script>'));
  assert(!hostile.includes('secret-note-fixture'));
  assert(hostile.includes('&lt;script&gt;bad&lt;/script&gt;'));
});
