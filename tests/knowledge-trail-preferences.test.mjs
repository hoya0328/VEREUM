import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import {
  installTrailPreferences,
  trailPreference,
  selectTrailPreference,
  knowledgeTrails,
} from '../server/knowledge-trails.mjs';
import { renderTrailHome, renderTrailDetail } from '../public/knowledge-trails.js';

const firstTrail = 'thoughtful-shopping';
const secondTrail = 'night-sky';

function fixture(t, { install = true } = {}) {
  let time = Date.parse('2026-11-30T13:00:00Z');
  const game = new ExplorationGame(
    ':memory:',
    () => time,
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('1'.repeat(64));
  const other = game.identify('2'.repeat(64));
  game.setAvatar(owner, 'male', 'harbor');
  game.setAvatar(other, 'female', 'science');
  if (install) installTrailPreferences(game);
  return { game, owner, other, advance: () => (time += 1000) };
}

function originalTables(game) {
  return game
    .all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name!='knowledge_trail_preferences' ORDER BY name",
    )
    .map(({ name }) => ({ name, rows: game.all(`SELECT * FROM "${name}" ORDER BY rowid`) }));
}

function context(game, owner, preference) {
  const state = game.explorationState(owner);
  state.trails = knowledgeTrails(game, owner);
  if (preference !== undefined) state.trailPreference = preference;
  return {
    state,
    icon: () => '',
    esc: (text) =>
      String(text ?? '').replace(
        /[&<>"']/g,
        (character) =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
      ),
  };
}

test('여정 설정 설치는 schema3와 기존 모든 데이터를 보존하는 추가 테이블 하나뿐이다', (t) => {
  const { game, owner } = fixture(t, { install: false });
  const before = originalTables(game);
  const version = game.one('PRAGMA user_version').user_version;
  installTrailPreferences(game);
  installTrailPreferences(game);
  assert.equal(game.one('PRAGMA user_version').user_version, version);
  assert.equal(version, 3);
  assert.deepEqual(originalTables(game), before);
  assert.equal(trailPreference(game, owner), null);
  assert.equal(game.one('SELECT COUNT(*) AS n FROM knowledge_trail_preferences').n, 0);
  const foreignKeys = game.all('PRAGMA foreign_key_list(knowledge_trail_preferences)');
  assert(
    foreignKeys.some(
      (row) => row.table === 'players' && row.from === 'player_id' && row.to === 'id',
    ),
  );
  assert.throws(
    () =>
      game.run(
        'INSERT INTO knowledge_trail_preferences VALUES(?,?,?)',
        'missing',
        firstTrail,
        game.now(),
      ),
    /FOREIGN KEY/,
  );
});

test('여정의 선택과 취소는 소유자의 설정 하나만 바꾸고 다른 기록에 영향이 없다', (t) => {
  const { game, owner, other } = fixture(t);
  const before = originalTables(game);
  assert.equal(selectTrailPreference(game, owner, { trailId: firstTrail }), firstTrail);
  assert.equal(trailPreference(game, owner), firstTrail);
  assert.equal(trailPreference(game, other), null);
  assert.equal(selectTrailPreference(game, other, { trailId: secondTrail }), secondTrail);
  assert.equal(trailPreference(game, owner), firstTrail);
  assert.equal(trailPreference(game, other), secondTrail);
  assert.equal(selectTrailPreference(game, owner, { trailId: null }), null);
  assert.equal(trailPreference(game, owner), null);
  assert.equal(trailPreference(game, other), secondTrail);
  assert.deepEqual(originalTables(game), before);
});

test('같은 선택·취소의 응답 유실 재전송은 updated_at을 바꾸거나 새 기록을 만들지 않는다', (t) => {
  const { game, owner, advance } = fixture(t);
  selectTrailPreference(game, owner, { trailId: null });
  assert.equal(game.one('SELECT COUNT(*) AS n FROM knowledge_trail_preferences').n, 0);
  selectTrailPreference(game, owner, { trailId: firstTrail });
  const initial = game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner);
  advance();
  selectTrailPreference(game, owner, { trailId: firstTrail });
  assert.deepEqual(
    game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner),
    initial,
  );
  selectTrailPreference(game, owner, { trailId: secondTrail });
  const changed = game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner);
  assert(changed.updated_at > initial.updated_at);
  advance();
  selectTrailPreference(game, owner, { trailId: null });
  const cancelled = game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner);
  assert(cancelled.updated_at > changed.updated_at);
  assert.equal(cancelled.trail_id, null);
  advance();
  selectTrailPreference(game, owner, { trailId: null });
  assert.deepEqual(
    game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner),
    cancelled,
  );
});

test('잘못된 여정·위조 소유자·불명확한 body는 쓰기 전에 거부한다', (t) => {
  const { game, owner, other } = fixture(t);
  selectTrailPreference(game, owner, { trailId: firstTrail });
  const before = game.all('SELECT * FROM knowledge_trail_preferences');
  for (const body of [
    null,
    [],
    '',
    {},
    { trailId: '' },
    { trailId: undefined },
    { trailId: 1 },
    { trailId: 'missing' },
    { trailId: '<script>alert(1)</script>' },
    { trailId: 'v1-harbor-bada97d0c3f1' },
    { trailId: secondTrail, playerId: other },
    { trailId: secondTrail, ownerId: other },
    { trailId: null, unknown: true },
    Object.create({ trailId: firstTrail }),
  ])
    assert.throws(() => selectTrailPreference(game, owner, body), {
      code: 'INVALID_TRAIL',
      status: 400,
    });
  assert.throws(() => selectTrailPreference(game, 'not-a-player', { trailId: firstTrail }), {
    code: 'NOT_FOUND',
  });
  assert.throws(() => trailPreference(game, 'not-a-player'), { code: 'NOT_FOUND' });
  assert.deepEqual(game.all('SELECT * FROM knowledge_trail_preferences'), before);
});

test('힌트 도중 여정을 바꿔도 첫 답·라이프·일일 배정·진행·원장과 미수집 가림은 불변이다', (t) => {
  const { game, owner } = fixture(t);
  const encounter = game.openDaily(owner);
  const question = JSON.parse(game.encounter(owner, encounter.id).question_json);
  game.answerEncounter(owner, encounter.id, 0, (question.correct + 1) % question.choices.length);
  const before = originalTables(game);
  const lives = game.lives(owner);
  for (const trailId of [firstTrail, secondTrail, null, firstTrail])
    selectTrailPreference(game, owner, { trailId });
  assert.deepEqual(game.lives(owner), lives);
  assert.deepEqual(originalTables(game), before);
  assert(!JSON.stringify(knowledgeTrails(game, owner)).includes(question.id));
  assert.equal(game.currentEncounter(owner).id, encounter.id);
});

test('부족한 예전 콘텐츠판은 선택을 거부하고 이전 설정을 삭제하지 않은 채 숨긴다', (t) => {
  const { game, owner } = fixture(t);
  selectTrailPreference(game, owner, { trailId: firstTrail });
  const before = game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner);
  const catalog = game.explorationCatalog;
  game.explorationCatalog = { ...catalog, active: [], activeIds: new Set() };
  assert.equal(trailPreference(game, owner), null);
  assert.throws(() => selectTrailPreference(game, owner, { trailId: firstTrail }), {
    code: 'INVALID_TRAIL',
  });
  assert.deepEqual(
    game.one('SELECT * FROM knowledge_trail_preferences WHERE player_id=?', owner),
    before,
  );
  game.explorationCatalog = catalog;
  assert.equal(trailPreference(game, owner), firstTrail);
});

test('선택한 여정은 홈에서 우선되고 상세 토글은 선택/취소를 정확히 표현한다', (t) => {
  const { game, owner } = fixture(t);
  const chosen = context(game, owner, secondTrail);
  const home = renderTrailHome(chosen);
  assert(home.includes('나의 지식 여정'));
  assert(home.includes('data-trail="night-sky"'));
  assert(!home.includes('data-trail="thoughtful-shopping"'));
  const selected = renderTrailDetail(chosen, secondTrail);
  assert(selected.includes('data-action="trail-select" data-trail="" aria-pressed="true"'));
  assert(selected.includes('나의 여정에서 해제'));
  const unselected = renderTrailDetail(chosen, firstTrail);
  assert(
    unselected.includes(
      'data-action="trail-select" data-trail="thoughtful-shopping" aria-pressed="false"',
    ),
  );
  assert(!selected.includes('항성'));
  assert(!selected.includes('/assets/illustrated/v1-'));
  const old = renderTrailHome(context(game, owner));
  const invalid = renderTrailHome(context(game, owner, 'not-a-trail'));
  assert.equal(invalid, old);
});
