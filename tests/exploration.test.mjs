import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Game } from '../server/game.mjs';
import { ExplorationGame } from '../server/exploration.mjs';
import { createExplorationCatalog, legacyExplorationCatalog, defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
import { explorationCards, EXPLORE_RULES } from '../server/exploration-bank.mjs';
import { DAY } from '../server/content.mjs';
import { createApp } from '../server.mjs';
const epoch = Date.parse('2026-10-30T03:00:00Z');
function setup(t, path = ':memory:', catalog = legacyExplorationCatalog) {
  let time = epoch;
  const game = new ExplorationGame(
    path,
    () => time,
    () => 0,
    catalog,
  );
  t.after(() => game.close());
  const id = game.identify('c'.repeat(64));
  game.setAvatar(id, 'male', 'harbor');
  return { game, id, advance: (ms) => (time += ms), set: (ms) => (time = ms) };
}
function correct(game, id, e) {
  return JSON.parse(game.encounter(id, e.id).question_json).correct;
}
function wrong(game, id, e) {
  const right = correct(game, id, e);
  return e.choices.map((_, i) => i).find((i) => i !== right && !e.answers.includes(i));
}
function lose(game, id, e) {
  e = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
  return game.answerEncounter(id, e.id, 1, wrong(game, id, e));
}
function win(game, id, e) {
  return game.answerEncounter(id, e.id, e.sequence, correct(game, id, e));
}

test('오늘의 배움은 오답·무료 해설 종료에도 남지만 미답변·보호 힌트에는 공개하지 않는다', (t) => {
  for (const phase of ['lost', 'revealed', 'abandoned', 'hint']) {
    const { game, id } = setup(t, ':memory:', defaultExplorationCatalog);
    let e = game.openDaily(id);
    const q = JSON.parse(game.encounter(id, e.id).question_json);
    if (phase === 'lost') e = lose(game, id, e);
    else if (phase === 'revealed') {
      e = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
      e = game.revealEncounter(id, e.id);
    } else {
      if (phase === 'hint') {
        game.answerEncounter(id, e.id, 0, wrong(game, id, e));
        assert.throws(() => game.abandonEncounter(id, e.id), error => error.code === 'HINT_PENDING');
      } else game.abandonEncounter(id, e.id);
    }
    const state = game.explorationState(id);
    if (phase === 'abandoned' || phase === 'hint') {
      assert.equal(state.daily.completed, false);
      assert.equal('takeaway' in state.daily, false);
      assert(!JSON.stringify(game.export(id)).includes(q.learning.oneLine));
    } else {
      assert.equal(state.daily.takeaway, q.learning.oneLine);
      assert.equal(state.daily.completed, true);
      assert.equal(state.player.points, 20);
      assert.equal(state.player.xp, 10);
      assert.equal(state.cards.length, 0);
    }
  }
});

test('새 카드27장: 섬/난도별3문제·4지선다·힌트·번호·출처', () => {
  assert.equal(explorationCards.length, 27);
  assert.equal(new Set(explorationCards.map((c) => c.id)).size, 27);
  for (const region of ['harbor', 'civic', 'science'])
    for (const grade of ['bronze', 'silver', 'gold'])
      assert.equal(
        explorationCards.filter((c) => c.regionId === region && c.difficulty === grade).length,
        3,
      );
  for (const c of explorationCards) {
    assert.equal(c.choices.length, 4);
    assert.equal(new Set(c.choices).size, 4);
    assert(c.correct >= 0 && c.correct < 4);
    assert(c.hint && c.explanation);
    assert.equal(new URL(c.source.url).protocol, 'https:');
  }
});
test('첫 오답→힌트(정답 비공개)→즉시 보호 기회→카드/포인트, 중복 전송 안전', (t) => {
  const { game, id } = setup(t);
  let e = game.openDaily(id);
  const first = e.id;
  assert.equal('correct' in e, false);
  assert.equal('hint' in e, false);
  e = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
  assert.equal(e.phase, 'hint');
  assert.equal(game.lives(id).available, 2);
  for (const key of ['correct', 'summary', 'explanation', 'source', 'reward'])
    assert.equal(key in e, false, key);
  assert(e.hint);
  const firstAnswer = e.answers[0];
  const duplicate = game.answerEncounter(id, e.id, 0, correct(game, id, e));
  assert.deepEqual(duplicate.answers, [firstAnswer]);
  assert.equal(duplicate.phase, 'hint');
  assert.equal(game.openNode(id, 'science', 'gold', 4).id, first);
  e = win(game, id, e);
  assert.equal(e.phase, 'won');
  assert.equal(e.reward.card, true);
  assert.equal(e.reward.points, 25);
  assert.equal(e.reward.assisted, true);
  assert.equal(game.lives(id).available, 2);
  assert.equal(game.explorationState(id).cards.length, 1);
  game.answerEncounter(id, e.id, 1, e.correct);
  game.acknowledgeEncounter(id, e.id);
  game.acknowledgeEncounter(id, e.id);
  assert.equal(game.player(id).points, 25);
  assert.equal(
    game.all("SELECT * FROM activity WHERE event='explore_learning_completed'").length,
    1,
  );
});
test('정답 즉시 한 장, 골드/브론즈 별도 카드, 라이프 유지·꾸미기 보존', (t) => {
  const { game, id } = setup(t);
  let a = win(game, id, game.openNode(id, 'harbor', 'bronze', 0));
  assert.equal(game.lives(id).available, 3);
  const b = win(game, id, game.openNode(id, 'harbor', 'gold', 4));
  assert.equal(game.explorationState(id).cards.length, 2);
  assert.equal(game.player(id).points, 50);
  assert.equal(a.card.conceptId, b.card.conceptId);
  assert.notEqual(a.card.id, b.card.id);
  game.purchase(id, 'ocean-cape');
  game.equip(id, 'outfit', 'ocean-cape');
  assert.throws(() => game.setAvatar(id, 'female'), { code: 'AVATAR_LOCKED' });
  game.setAvatar(id, 'male');
  assert.equal(game.player(id).points, 10);
  assert.equal(game.explorationState(id).player.outfit, 'ocean-cape');
  assert.equal(game.explorationState(id).cards.length, 2);
  game.purchase(id, 'ocean-cape');
  assert.equal(game.player(id).points, 10);
});
test('힌트 후 두 번째 오답도 추가 라이프0·최종해설, 같은 물음표는 새 문제', (t) => {
  const { game, id } = setup(t);
  const failed = lose(game, id, game.openNode(id, 'science', 'bronze', 0));
  assert.equal(failed.phase, 'lost');
  assert.equal(game.lives(id).available, 2);
  assert.equal(typeof failed.correct, 'number');
  assert(failed.explanation);
  assert.equal(failed.reward.card, false);
  const next = game.openNode(id, 'science', 'bronze', 0);
  assert.notEqual(next.card.id, failed.card.id);
  assert.equal(game.lives(id).available, 2);
  assert.equal(game.presentEncounter(game.encounter(id, next.id)).card.id, next.card.id);
});
test('10분 경계 서버 검증·그날 같은 카드 추가 차감 없음·다음 날 새 지갑', (t) => {
  const { game, id, advance } = setup(t);
  const failed = lose(game, id, game.openNode(id, 'harbor', 'gold', 4));
  assert.throws(
    () => game.reopen(id, failed.card.id),
    (e) => e.code === 'COOLDOWN',
  );
  advance(EXPLORE_RULES.cooldownMs - 1);
  assert.throws(
    () => game.reopen(id, failed.card.id),
    (e) => e.code === 'COOLDOWN',
  );
  advance(1);
  lose(game, id, game.reopen(id, failed.card.id));
  assert.equal(game.lives(id).available, 2);
  assert.equal(game.player(id).points, 20);
  advance(DAY);
  assert.equal(game.lives(id).available, 3);
  lose(game, id, game.reopen(id, failed.card.id));
  assert.equal(game.lives(id).available, 2);
  advance(EXPLORE_RULES.cooldownMs);
  const recovered = win(game, id, game.reopen(id, failed.card.id));
  assert.equal(recovered.reward.points, 5);
  assert.equal(game.player(id).points, 25);
});
test('3개 다른 카드 오답으로0, 마지막 힌트는 끝내고 새 문제/재도전은 차단', (t) => {
  const { game, id, advance } = setup(t);
  lose(game, id, game.openNode(id, 'harbor', 'bronze', 0));
  lose(game, id, game.openNode(id, 'harbor', 'bronze', 0));
  let last = game.openNode(id, 'harbor', 'bronze', 0);
  last = game.answerEncounter(id, last.id, 0, wrong(game, id, last));
  assert.equal(game.lives(id).available, 0);
  last = win(game, id, last);
  assert.equal(last.phase, 'won');
  assert.equal(game.lives(id).available, 0);
  assert.throws(
    () => game.openNode(id, 'science', 'gold', 4),
    (e) => e.code === 'NO_LIVES',
  );
  advance(EXPLORE_RULES.cooldownMs);
  assert.throws(
    () => game.reopen(id, 'exchange-bronze'),
    (e) => e.code === 'NO_LIVES',
  );
  advance(DAY);
  assert.equal(game.lives(id).available, 3);
  assert.equal(game.openNode(id, 'science', 'gold', 4).phase, 'question');
});
test('한국 자정에 걸친 보호 힌트는 그 문제에서 두 번 차감하지 않음', (t) => {
  const { game, id, set, advance } = setup(t);
  set(Date.parse('2026-10-30T14:59:59Z'));
  let e = game.openNode(id, 'harbor', 'bronze', 0);
  e = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
  assert.equal(game.lives(id).available, 2);
  advance(2000);
  assert.equal(game.lives(id).available, 3);
  e = game.answerEncounter(id, e.id, 1, wrong(game, id, e));
  assert.equal(e.phase, 'lost');
  assert.equal(game.lives(id).available, 3);
});
test('오늘 카드는 관심 섬도 포함·난도변경/새로고침에 고정·다음 날 갱신', (t) => {
  const { game, id, advance } = setup(t);
  const e = win(game, id, game.openDaily(id));
  assert.equal(e.card.regionId, 'harbor');
  game.acknowledgeEncounter(id, e.id);
  game.configure(id, 'gold');
  assert.equal(game.openDaily(id).id, e.id);
  assert.equal(game.explorationState(id).daily.completed, true);
  advance(DAY);
  const next = game.openDaily(id);
  assert.equal(next.card.difficulty, 'gold');
  assert.notEqual(next.id, e.id);
  assert.equal(game.lives(id).available, 3);
});
test('어제 결과를 다시 확인해도 오늘의 같은 카드 도전을 완료 처리하지 않는다', (t) => {
  const { game, id, advance } = setup(t, ':memory:', createExplorationCatalog([explorationCards[0]]));
  const yesterday = lose(game, id, game.openDaily(id));
  game.acknowledgeEncounter(id, yesterday.id);
  advance(DAY);
  const today = game.openDaily(id);
  assert.equal(today.card.id, yesterday.card.id);
  assert.notEqual(today.id, yesterday.id);
  assert.equal(today.mode, 'daily-recovery');
  game.acknowledgeEncounter(id, yesterday.id);
  const state = game.explorationState(id);
  assert.equal(state.daily.id, today.id);
  assert.equal(state.daily.completed, false);
  assert.equal(state.activeEncounter.id, today.id);
});
test('오늘 문제에서 미제출 이탈해도 같은 카드로 돌아오며 회복 완료를 일일 기록에 반영', (t) => {
  const { game, id } = setup(t);
  const first = game.openDaily(id);
  game.abandonEncounter(id, first.id);
  const resumed = game.openDaily(id);
  assert.equal(resumed.card.id, first.card.id);
  assert.equal(resumed.phase, 'question');
  assert.notEqual(resumed.id, first.id);
  game.abandonEncounter(id, resumed.id);
  const recovered = win(game, id, game.reopen(id, first.card.id));
  game.acknowledgeEncounter(id, recovered.id);
  const daily = game.explorationState(id).daily;
  assert.equal(daily.completed, true);
  assert.equal(daily.id, recovered.id);
  assert.equal(game.openDaily(id).id, recovered.id);
});
test('오늘 문제 해결은 해설 확인/메뉴 이동과 독립, 보상과 확인 이벤트는 중복 없음', (t) => {
  const { game, id } = setup(t);
  const started = game.openDaily(id);
  assert.equal(game.explorationState(id).daily.completed, false);
  const done = win(game, id, started);
  let daily = game.explorationState(id).daily;
  assert.equal(daily.completed, true);
  assert.equal(daily.acknowledged, false);
  assert.equal(game.player(id).points, 25);
  assert.equal(game.openDaily(id).id, done.id);
  assert.equal(game.explorationState(id).cards.length, 1);
  assert.equal(
    game.all("SELECT * FROM activity WHERE event='explore_learning_completed'").length,
    0,
  );
  game.acknowledgeEncounter(id, done.id);
  game.acknowledgeEncounter(id, done.id);
  daily = game.explorationState(id).daily;
  assert.equal(daily.completed, true);
  assert.equal(daily.acknowledged, true);
  assert.equal(game.player(id).points, 25);
  assert.equal(
    game.all("SELECT * FROM activity WHERE event='explore_learning_completed'").length,
    1,
  );
});
test('오늘 오답도 최종해설에서 완료, 확인 전 회복 정답/미제출 이탈 후에도 완료 유지', (t) => {
  const { game, id, advance } = setup(t);
  let e = game.openDaily(id);
  e = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
  assert.equal(game.explorationState(id).daily.completed, false);
  const lost = game.answerEncounter(id, e.id, 1, wrong(game, id, e));
  assert.equal(game.explorationState(id).daily.completed, true);
  advance(EXPLORE_RULES.cooldownMs);
  const abandoned = game.reopen(id, lost.card.id);
  game.abandonEncounter(id, abandoned.id);
  assert.equal(game.explorationState(id).daily.completed, true);
  assert.equal(game.openDaily(id).id, lost.id);
  const won = win(game, id, game.reopen(id, lost.card.id));
  const daily = game.explorationState(id).daily;
  assert.equal(daily.phase, 'won');
  assert.equal(daily.id, won.id);
  assert.equal(daily.acknowledged, false);
  assert.equal(game.openDaily(id).id, won.id);
  assert.equal(game.player(id).points, 25);
  assert.equal(game.lives(id).available, 2);
});
test('미제출 이탈/재고소진/유효하지 않은 노드, 미수집 상세에 정답 없음', (t) => {
  const { game, id } = setup(t);
  let first;
  for (let i = 0; i < 3; i++) {
    const e = game.openNode(id, 'science', 'silver', 2);
    first ??= e;
    game.abandonEncounter(id, e.id);
  }
  assert.equal(game.lives(id).available, 3);
  assert.equal(game.player(id).points, 0);
  assert.throws(
    () => game.openNode(id, 'science', 'silver', 2),
    (e) => e.code === 'NO_FRESH',
  );
  assert.throws(
    () => game.openNode(id, 'science', 'gold', 0),
    (e) => e.code === 'INVALID_NODE',
  );
  const detail = game.collectedDetail(id, first.card.id);
  assert.equal('explanation' in detail, false);
  const back = game.reopen(id, first.card.id);
  assert.equal(back.phase, 'question');
  assert.equal(back.card.id, first.card.id);
});
test('회복/해설/완료 소유권과 입력, 힌트 후 같은 오답 재클릭 차단', (t) => {
  const { game, id } = setup(t),
    other = game.identify('d'.repeat(64));
  const e = game.openDaily(id);
  for (const fn of [
    () => game.encounter(other, e.id),
    () => game.answerEncounter(other, e.id, 0, 0),
    () => game.revealEncounter(other, e.id),
    () => game.acknowledgeEncounter(other, e.id),
    () => game.abandonEncounter(other, e.id),
  ])
    assert.throws(fn, (x) => x.code === 'NOT_FOUND');
  assert.throws(
    () => game.revealEncounter(id, e.id),
    (x) => x.code === 'ANSWER_FIRST',
  );
  assert.throws(
    () => game.answerEncounter(id, e.id, 0, 9),
    (x) => x.code === 'INVALID_CHOICE',
  );
  assert.throws(
    () => game.answerEncounter(id, e.id, 1, 0),
    (x) => x.code === 'STALE_SEQUENCE',
  );
  assert.equal(game.lives(id).available, 3);
  const h = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
  assert.throws(
    () => game.answerEncounter(id, e.id, 1, h.answers[0]),
    (x) => x.code === 'REJECTED_CHOICE',
  );
  const revealed = game.revealEncounter(id, e.id);
  assert.equal(revealed.phase, 'revealed');
  assert.equal(revealed.reward.points, 20);
  assert.equal(game.lives(id).available, 2);
  game.revealEncounter(id, e.id);
  assert.equal(game.player(id).points, 20);
});
test('v2 데이터·진행 답을 보존하고 schema3 재열기/힌트 상태/미래 버전 거부', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'vereum-explore-')),
    path = join(dir, 'records.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  let old = new Game(
      path,
      () => epoch,
      () => 0,
    ),
    id = old.identify('e'.repeat(64));
  old.setAvatar(id, 'female');
  let s = old.start(id, 'harbor');
  while (s.status === 'active') {
    s = old.answer(id, s.id, s.step, 0);
    s = old.acknowledge(id, s.id, s.step);
  }
  const before = old.state(id);
  old.purchase(id, 'ocean-cape');
  old.equip(id, 'outfit', 'ocean-cape');
  old.now = () => epoch + DAY;
  const oldSession = old.start(id, 'science');
  old.answer(id, oldSession.id, 0, 0);
  old.close();
  let game = new ExplorationGame(
    path,
    () => epoch,
    () => 0,
    legacyExplorationCatalog,
  );
  let state = game.explorationState(id);
  assert.equal(state.legacyCards.length, before.cards.length);
  assert.equal(state.player.points, before.player.points - 40);
  assert.equal(state.player.outfit, 'ocean-cape');
  assert.equal(state.legacyActive.current.answer, 0);
  assert.throws(() => game.setAvatar(id, 'male'), { code: 'AVATAR_LOCKED' });
  assert.equal(game.player(id).avatar, 'female');
  let e = game.openDaily(id);
  e = game.answerEncounter(id, e.id, 0, wrong(game, id, e));
  game.close();
  game = new ExplorationGame(
    path,
    () => epoch,
    () => 0,
    legacyExplorationCatalog,
  );
  assert.equal(game.one('PRAGMA user_version').user_version, 3);
  assert.equal(game.explorationState(id).activeEncounter.phase, 'hint');
  assert.equal(game.lives(id).available, 2);
  assert.deepEqual(game.presentEncounter(game.encounter(id, e.id)).choices, e.choices);
  game.close();
  assert.throws(
    () => new Game(path),
    (x) => x.code === 'NEWER_DATABASE',
  );
  const db = new DatabaseSync(path);
  db.exec('PRAGMA user_version=4');
  db.close();
  assert.throws(
    () => new ExplorationGame(path),
    (x) => x.code === 'NEWER_DATABASE',
  );
});
test('HTTP 실제 경로·힌트 비공개 정답·병렬 중복 제출1차감·소유자/본문 격리', async (t) => {
  const { server, game } = await createApp({
    database: ':memory:',
    now: () => epoch,
    explorationCatalog: legacyExplorationCatalog,
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(
    () =>
      new Promise((r) => {
        server.close(r);
        server.closeAllConnections();
      }),
  );
  const base = 'http://127.0.0.1:' + server.address().port;
  const boot = await fetch(base + '/api/explore/state'),
    cookie = boot.headers.get('set-cookie').split(';')[0],
    token = cookie.split('=')[1],
    id = game.identify(token);
  const post = (path, body, headers = {}) =>
    fetch(base + path, {
      method: 'POST',
      headers: { Cookie: cookie, Origin: base, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  await post('/api/avatar', { variant: 'male' });
  await post('/api/explore/settings', { difficulty: 'silver' });
  const avatarChange = await post('/api/avatar', { variant: 'female' });
  assert.equal(avatarChange.status, 409);
  assert.equal((await avatarChange.json()).error.code, 'AVATAR_LOCKED');
  assert.equal((await post('/api/avatar', { variant: 'male' })).status, 200);
  assert.equal(game.player(id).avatar, 'male');
  let e = await (await post('/api/explore/daily', {})).json();
  assert.equal('correct' in e, false);
  const response = await Promise.all([
    post('/api/explore/encounters/' + e.id + '/answer', {
      sequence: 0,
      choice: wrong(game, id, e),
      lives: 99,
    }),
    post('/api/explore/encounters/' + e.id + '/answer', {
      sequence: 0,
      choice: wrong(game, id, e),
    }),
  ]);
  for (const r of response) {
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.phase, 'hint');
    assert.equal('correct' in data, false);
    assert.equal('explanation' in data, false);
  }
  assert.equal(game.lives(id).available, 2);
  assert.equal((await fetch(base + '/api/explore/encounters/' + e.id)).status, 404);
  assert.equal(
    (await post('/api/explore/recovery', { cardId: e.card.id }, { Origin: 'http://evil.invalid' }))
      .status,
    403,
  );
  assert.equal(
    (await post('/api/explore/settings', { difficulty: 'gold', pad: 'x'.repeat(17000) })).status,
    400 + 13,
  );
  e = await (
    await post('/api/explore/encounters/' + e.id + '/answer', {
      sequence: 1,
      choice: correct(game, id, e),
    })
  ).json();
  assert.equal(e.phase, 'won');
  const snapshot = await (
    await fetch(base + '/api/explore/state', { headers: { Cookie: cookie } })
  ).json();
  assert.equal(snapshot.cards.length, 1);
  assert.equal(snapshot.player.points, 25);
});
