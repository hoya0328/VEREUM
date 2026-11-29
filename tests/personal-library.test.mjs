import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ExplorationGame } from '../server/exploration.mjs';

function fixture(t) {
  let now = Date.parse('2026-11-29T14:59:00Z');
  const game = new ExplorationGame(
    ':memory:',
    () => now,
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('a'.repeat(64)),
    other = game.identify('b'.repeat(64));
  game.setAvatar(owner, 'male', 'harbor');
  game.setAvatar(other, 'female', 'civic');
  const collect = (region = 'harbor') => {
    const encounter = game.openNode(owner, region, 'bronze', 0);
    const correct = JSON.parse(game.encounter(owner, encounter.id).question_json).correct;
    const result = game.answerEncounter(owner, encounter.id, 0, correct);
    game.acknowledgeEncounter(owner, encounter.id);
    return result;
  };
  return { game, owner, other, collect, setNow: (value) => (now = value) };
}

test('카드 저장·개인 메모는 획득한 소유자에게만 보이며 학습/보상을 바꾸지 않는다', (t) => {
  const { game, owner, other, collect } = fixture(t),
    e = collect();
  const before = {
    player: game.player(owner),
    lives: game.lives(owner),
    ledger: game.all('SELECT * FROM ledger'),
    encounter: game.encounter(owner, e.id),
  };
  const journal = game.updateJournal(owner, e.card.id, {
    saved: true,
    note: '장볼 때 같은 양의 가격을 먼저 비교하기.',
    revision: 0,
  });
  assert.equal(journal.saved, true);
  assert.equal(journal.revision, 1);
  assert.equal(game.collectedDetail(owner, e.card.id).journal.note, journal.note);
  assert.equal(game.explorationState(owner).collection.find((c) => c.id === e.card.id).saved, true);
  assert.equal(game.explorationState(owner).personal.savedCount, 1);
  assert.equal(game.explorationState(other).personal.savedCount, 0);
  assert.equal(game.collectedDetail(other, e.card.id).journal, undefined);
  assert.throws(() => game.updateJournal(other, e.card.id, { saved: true }), {
    code: 'CARD_NOT_OWNED',
  });
  assert(!JSON.stringify(game.export(other)).includes('장볼 때'));
  assert(JSON.stringify(game.export(owner)).includes('장볼 때'));
  assert.deepEqual(
    {
      player: game.player(owner),
      lives: game.lives(owner),
      ledger: game.all('SELECT * FROM ledger'),
      encounter: game.encounter(owner, e.id),
    },
    before,
  );
});

test('응답 유실 뒤 같은 메모 재전송은 안전하고 다른 탭의 새 메모를 덮어쓰지 않는다', (t) => {
  const { game, owner, collect } = fixture(t),
    e = collect();
  const first = game.updateJournal(owner, e.card.id, { note: '처음 메모', revision: 0 });
  assert.deepEqual(game.updateJournal(owner, e.card.id, { note: '처음 메모', revision: 0 }), first);
  const next = game.updateJournal(owner, e.card.id, {
    note: '다른 탭에서 바꾼 메모',
    revision: first.revision,
  });
  assert.throws(
    () =>
      game.updateJournal(owner, e.card.id, {
        note: '오래된 화면의 메모',
        revision: first.revision,
      }),
    { code: 'JOURNAL_CHANGED' },
  );
  assert.equal(game.collectedDetail(owner, e.card.id).journal.note, next.note);
  const saved = game.updateJournal(owner, e.card.id, { saved: true });
  assert.equal(saved.note, next.note);
  assert.deepEqual(game.updateJournal(owner, e.card.id, { saved: true }), saved);
});

test('미수집/진행 문제는 메모 기능으로 카드 정답이나 원문을 열 수 없다', (t) => {
  const { game, owner } = fixture(t),
    e = game.openDaily(owner);
  const hidden = game.encounter(owner, e.id).card_id;
  assert.throws(() => game.updateJournal(owner, hidden, { saved: true }), {
    code: 'CARD_NOT_OWNED',
  });
  assert.equal(game.collectedDetail(owner, hidden).journal, undefined);
  assert.equal(game.explorationState(owner).personal.totalLearned, 0);
  assert.equal(game.explorationState(owner).personal.recent.length, 0);
});

test('메모 입력은 600개 유니코드 문자·정확한 형식으로 제한하고 HTML은 평문으로 보관한다', (t) => {
  const { game, owner, collect } = fixture(t),
    e = collect();
  for (const body of [
    null,
    [],
    { saved: 'yes' },
    { note: 'x', revision: -1 },
    { note: 'x' },
    { note: 'x'.repeat(601), revision: 0 },
    { note: '\u0000', revision: 0 },
    { saved: true, playerId: owner },
  ])
    assert.throws(() => game.updateJournal(owner, e.card.id, body), { code: 'INVALID_JOURNAL' });
  const note = '😀'.repeat(600);
  let result = game.updateJournal(owner, e.card.id, { note, revision: 0 });
  assert.equal([...result.note].length, 600);
  result = game.updateJournal(owner, e.card.id, {
    note: '<img src=x onerror=alert(1)>',
    revision: result.revision,
  });
  assert.equal(result.note, '<img src=x onerror=alert(1)>');
});

test('최근7일 기록은 한국 날짜·다른 플레이어·중복 풀이와 새 수집을 구분한다', (t) => {
  const { game, owner, other, collect, setNow } = fixture(t);
  setNow(Date.parse('2026-11-23T00:01:00+09:00'));
  collect('civic');
  setNow(Date.parse('2026-11-29T23:59:00+09:00'));
  const e = collect('harbor');
  const row = game.encounter(owner, e.id);
  game.run(
    `INSERT INTO explore_encounters(id,player_id,card_id,region_id,mode,day,phase,question_json,answers_json,created_at,finished_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
    randomUUID(),
    owner,
    row.card_id,
    row.region_id,
    'node',
    row.day,
    'won',
    row.question_json,
    '[]',
    row.created_at,
    row.finished_at,
  );
  let result = game.explorationState(owner).personal;
  assert.equal(result.days.length, 7);
  assert.equal(result.days[0].day, '2026-11-23');
  assert.equal(result.days[6].day, '2026-11-29');
  assert.equal(result.activeDays, 2);
  assert.equal(result.days[6].learned, 1);
  assert.equal(result.days[6].collected, 1);
  assert.equal(result.totalCollected, 2);
  assert.equal(result.goal.completed, 2);
  assert.equal(game.explorationState(other).personal.totalCollected, 0);
  setNow(Date.parse('2026-11-30T00:00:00+09:00'));
  result = game.explorationState(owner).personal;
  assert.equal(result.days[0].day, '2026-11-24');
  assert.equal(result.activeDays, 1);
  assert.equal(result.days[6].learned, 0);
});
