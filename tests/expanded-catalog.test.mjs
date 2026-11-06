import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ExplorationGame } from '../server/exploration.mjs';
import { loadContentDrafts } from '../scripts/content-library.mjs';
import {
  createExplorationCatalog,
  reviewedExplorationCatalog,
  legacyExplorationCatalog,
} from '../server/exploration-catalog.mjs';
import { explorationCards } from '../server/exploration-bank.mjs';
import { createApp } from '../server.mjs';
import { islandProgress } from '../public/experience-state.js';

const epoch = Date.parse('2026-11-04T03:00:00Z');
async function fixtureCatalog() {
  const { questions } = await loadContentDrafts();
  // Explicit test injection, not a publication or approval path.
  const active = questions.map((q) => ({
    ...q,
    summary: q.takeaway,
    learning: {
      oneLine: '테스트 한줄',
      why: '테스트 이유',
      example: '테스트 가상예',
      limit: '테스트 범위',
    },
    source: { label: 'test', url: 'https://example.org/source', checkedAt: '2026-11-04' },
  }));
  return createExplorationCatalog(active, explorationCards);
}
const correct = (game, id, e) => JSON.parse(game.encounter(id, e.id).question_json).correct;

test('새 도전은 같은 섬·난도의 도감 이름 네 개를 쓰고 이미 받은 힌트는 원래 보기로 채점한다', (t) => {
  const game = new ExplorationGame(':memory:', () => epoch, () => 0);
  t.after(() => game.close());
  const current = reviewedExplorationCatalog.active.find((q) => q.title === '가계부');
  const previous = { ...current, choices: ['가계부', '예산', '대출약정서', '신용점수'], correct: 0 };
  game.explorationCatalog = createExplorationCatalog([previous], explorationCards);

  const returning = game.identify('fairness-returning-guest');
  game.setAvatar(returning, 'male');
  const opened = game.openNode(returning, 'harbor', 'bronze', 0);
  const answer = opened.choices.indexOf(current.title);
  const wrong = opened.choices.indexOf('대출약정서');
  game.answerEncounter(returning, opened.id, 0, wrong);

  // Keep the same persisted encounter while switching to the new question bank.
  game.explorationCatalog = reviewedExplorationCatalog;
  const state = game.explorationState(returning);
  assert.equal(state.activeEncounter.phase, 'hint');
  assert.deepEqual(state.activeEncounter.choices, opened.choices);
  assert.deepEqual(state.activeEncounter.answers, [wrong]);
  assert.equal(game.answerEncounter(returning, opened.id, 1, answer).reward.points, 25);
  assert.equal(game.explorationState(returning).cards[0].id, current.id);
  assert.equal(game.lives(returning).available, 2);

  const newcomer = game.identify('fairness-new-guest');
  game.setAvatar(newcomer, 'male');
  const fresh = game.openNode(newcomer, 'harbor', 'bronze', 0);
  const titles = new Set(game.explorationState(newcomer).collection
    .filter((card) => card.regionId === 'harbor' && card.difficulty === 'bronze')
    .map((card) => card.title));
  assert.deepEqual([...fresh.choices].sort(), [...current.choices].sort());
  assert(fresh.choices.every((choice) => titles.has(choice)));
  assert.equal(fresh.correct, undefined);
  assert.match(fresh.card.id, /^pending-/);
});

test('900개 카탈로그 확장에도 기존 보유 카드·힌트 스냅샷·일일 배정·보상이 보존된다', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'vereum-catalog-'));
  let game;
  assert(dir.startsWith(join(tmpdir(), 'vereum-catalog-')));
  t.after(async () => {
    game?.close();
    await rm(dir, { recursive: true, force: true });
  });
  const file = join(dir, 'fixture.sqlite');
  game = new ExplorationGame(
    file,
    () => epoch,
    () => 0,
    legacyExplorationCatalog,
  );
  const id = game.identify('a'.repeat(64));
  game.setAvatar(id, 'male');
  const won = game.openNode(id, 'harbor', 'gold', 4);
  game.answerEncounter(id, won.id, 0, correct(game, id, won));
  const daily = game.openDaily(id);
  const hint = game.answerEncounter(id, daily.id, 0, (correct(game, id, daily) + 1) % 4);
  assert.equal(hint.phase, 'hint');
  const snapshot = game.encounter(id, daily.id).question_json;
  game.close();
  game = null;
  game = new ExplorationGame(
    file,
    () => epoch,
    () => 0,
    await fixtureCatalog(),
  );
  const state = game.explorationState(id);
  assert.equal(state.collection.length, 900);
  assert.equal(state.archiveCards.length, 1);
  assert.equal(state.archiveCards[0].id, won.card.id);
  assert.equal(state.cards.length, 1);
  assert.equal(state.daily.id, daily.id);
  assert.equal(state.activeEncounter.id, daily.id);
  assert.equal(game.encounter(id, daily.id).question_json, snapshot);
  assert.equal(state.lives.available, 2);
  assert.equal(state.player.points, 25);
  const recovered = game.answerEncounter(id, daily.id, 1, correct(game, id, daily));
  assert.equal(recovered.reward.points, 25);
  assert.equal(game.player(id).points, 50);
  game.answerEncounter(id, daily.id, 1, correct(game, id, daily));
  assert.equal(game.player(id).points, 50);
  assert.equal(game.explorationState(id).archiveCards.length, 2);
  const next = game.openNode(id, 'science', 'gold', 4);
  assert.match(next.card.id, /^pending-/);
  assert.match(JSON.parse(game.encounter(id, next.id).question_json).id, /^v1-science-/);
  assert.equal(game.lives(id).available, 2);
});

test('섬별300개와 난도별100개 수집은 이전 체험 카드와 별도로 완료 판정한다', async (t) => {
  const game = new ExplorationGame(
    ':memory:',
    () => epoch,
    () => 0,
    await fixtureCatalog(),
  );
  t.after(() => game.close());
  const id = game.identify('b'.repeat(64));
  game.setAvatar(id, 'female');
  const harbor = game.explorationCatalog.active.filter((q) => q.regionId === 'harbor');
  game.transaction(() => {
    for (const card of harbor.slice(0, 299))
      game.run('INSERT INTO explore_cards VALUES(?,?,?,?)', id, card.id, epoch, 0);
    game.run('INSERT INTO explore_cards VALUES(?,?,?,?)', id, 'exchange-bronze', epoch, 0);
  });
  let state = game.explorationState(id),
    region = state.regions.find((r) => r.id === 'harbor');
  assert.equal(region.total, 300);
  assert.equal(region.owned, 299);
  assert.equal(state.archiveCards.length, 1);
  assert.equal(islandProgress(region, state.regions).complete, false);
  assert(region.grades.every((g) => g.total === 100));
  game.run('INSERT INTO explore_cards VALUES(?,?,?,?)', id, harbor.at(-1).id, epoch, 0);
  state = game.explorationState(id);
  region = state.regions.find((r) => r.id === 'harbor');
  assert.equal(islandProgress(region, state.regions).complete, true);
  assert.equal(region.owned, 300);
});

test('900개 상태 조회는 카드 수만큼 소유권 SQL을 반복하지 않는다', async (t) => {
  const game = new ExplorationGame(
    ':memory:',
    () => epoch,
    () => 0,
    await fixtureCatalog(),
  );
  t.after(() => game.close());
  const id = game.identify('c'.repeat(64));
  game.setAvatar(id, 'male');
  let reads = 0;
  const one = game.one.bind(game),
    all = game.all.bind(game);
  game.one = (...args) => {
    reads++;
    return one(...args);
  };
  game.all = (...args) => {
    reads++;
    return all(...args);
  };
  const state = game.explorationState(id);
  assert.equal(state.collection.length, 900);
  assert(reads < 100, `state read made ${reads} SQL calls`);
});

test('확장 풀의 실제 HTTP도 원본/정답/학습해설과 다른 게스트의 진행 기록을 보호한다', async (t) => {
  const { server, game } = await createApp({
    database: ':memory:',
    now: () => epoch,
    explorationCatalog: await fixtureCatalog(),
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const base = 'http://127.0.0.1:' + server.address().port;
  async function guest() {
    const response = await fetch(base + '/api/explore/state');
    return response.headers.get('set-cookie').split(';')[0];
  }
  const a = await guest(),
    b = await guest();
  const request = async (path, cookie, body) => {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body ? { Origin: base, 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: await response.json() };
  };
  await request('/api/avatar', a, { variant: 'male' });
  const opened = await request('/api/explore/daily', a, {});
  assert.equal(opened.status, 200);
  for (const key of ['correct', 'hint', 'learning', 'evidence', 'explanation'])
    assert.equal(key in opened.body, false, key);
  assert.match(opened.body.card.id, /^pending-/);
  const owner = await request('/api/explore/encounters/' + opened.body.id, a);
  assert.equal(owner.status, 200);
  for (const tail of ['', '/answer', '/finish', '/reveal', '/leave']) {
    const denied = await request(
      '/api/explore/encounters/' + opened.body.id + tail,
      b,
      tail
        ? { sequence: 0, choice: 0, playerId: game.identify(a.split('=')[1]), isAdmin: true }
        : undefined,
    );
    assert.equal(denied.status, 404);
    assert.equal(denied.body.error.code, 'NOT_FOUND');
  }
  const id = game.identify(a.split('=')[1]);
  const privateQuestion = JSON.parse(game.encounter(id, opened.body.id).question_json);
  assert.notEqual(opened.body.card.title, privateQuestion.title);
  assert.equal(opened.body.card.number, null);
  assert.equal(opened.body.card.conceptId, undefined);
  const earlyDetail = await request('/api/explore/cards/' + privateQuestion.id, a);
  assert.equal(earlyDetail.status, 200);
  assert.equal(earlyDetail.body.seen, false);
  assert.equal('learning' in earlyDetail.body, false);
  const won = await request('/api/explore/encounters/' + opened.body.id + '/answer', a, {
    sequence: 0,
    choice: correct(game, id, opened.body),
  });
  assert.equal(won.status, 200);
  assert.equal(won.body.reward.points, 25);
  assert(won.body.learning);
  const detail = await request('/api/explore/cards/' + won.body.card.id, a);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.seen, true);
  assert(detail.body.learning);
  const second = await request('/api/explore/nodes', a, {
    regionId: 'harbor',
    difficulty: 'bronze',
    nodeId: 0,
  });
  assert.equal(second.status, 200);
  assert.equal(
    (await request('/api/explore/encounters/' + second.body.id + '/leave', a, {})).status,
    200,
  );
  const hiddenCardId = JSON.parse(game.encounter(id, second.body.id).question_json).id;
  const oracle = await request('/api/explore/recovery', a, {
    cardId: hiddenCardId,
    allowUnrevealed: true,
  });
  assert.equal(oracle.status, 409);
  assert.equal(oracle.body.error.code, 'NOT_SEEN');
  for (const cookie of [undefined, b]) {
    const denied = await request('/api/explore/recovery', cookie, {
      encounterId: second.body.id,
      playerId: id,
      isAdmin: true,
    });
    assert.equal(denied.status, 404);
    assert.equal(denied.body.error.code, 'NOT_FOUND');
  }
  const resumed = await request('/api/explore/recovery', a, { encounterId: second.body.id });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.body.phase, 'question');
  assert.equal(game.player(id).points, 25);
  const recovered = await request('/api/explore/encounters/' + resumed.body.id + '/answer', a, {
    sequence: 0,
    choice: correct(game, id, resumed.body),
  });
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.phase, 'won');
  assert.equal(game.player(id).points, 50);
  for (const path of [
    '/content/reviewed/bank.json',
    '/content/generated/questions.json',
    '/content/editorial/harbor.json',
    '/design/content-studio/catalog.js',
    '/catalog.js',
    '/server/content-policy.mjs',
    '/.data/aneun-island.sqlite',
  ])
    assert.equal((await fetch(base + path)).status, 404, path);
});

test('미완료 새 카드의 식별자는 일일 상태·재도전·내보내기에서도 숨기고 소유자만 이어간다', async (t) => {
  const game = new ExplorationGame(
    ':memory:',
    () => epoch,
    () => 0,
    await fixtureCatalog(),
  );
  t.after(() => game.close());
  const id = game.identify('d'.repeat(64)),
    other = game.identify('e'.repeat(64));
  game.setAvatar(id, 'female');
  const opened = game.openDaily(id),
    stored = JSON.parse(game.encounter(id, opened.id).question_json);
  let state = game.explorationState(id);
  assert.notEqual(state.daily.cardId, stored.id);
  assert.notEqual(state.activeEncounter.card.id, stored.id);
  game.abandonEncounter(id, opened.id);
  state = game.explorationState(id);
  assert.equal(state.recovery.length, 1);
  assert.match(state.recovery[0].id, /^pending-/);
  assert.equal(state.recovery[0].recoveryEncounterId, opened.id);
  assert.equal(game.collectedDetail(id, stored.id).seen, false);
  const exported = game.export(id);
  assert.equal(exported.explorationHistory[0].card_id, null);
  assert(!exported.activity.some((row) => row.concept_id === stored.conceptId));
  assert.throws(() => game.reopen(id, stored.id), { code: 'NOT_SEEN' });
  assert.throws(() => game.reopenPending(other, opened.id), { code: 'NOT_FOUND' });
  assert.throws(() => game.reopenPending(id, {}), { code: 'INVALID_ENCOUNTER' });
  const resumed = game.reopenPending(id, opened.id);
  const won = game.answerEncounter(id, resumed.id, 0, correct(game, id, resumed));
  assert.equal(won.card.id, stored.id);
  assert.equal(won.card.title, stored.title);
  assert.equal(game.lives(id).available, 3);
  assert.equal(game.player(id).points, 25);
  assert(game.export(id).explorationHistory.every((row) => row.card_id === stored.id));
});
