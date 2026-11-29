import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ExplorationGame } from '../server/exploration.mjs';

function fixture(t) {
  const game = new ExplorationGame(
    ':memory:',
    () => Date.parse('2026-11-29T10:00:00Z'),
    () => 0,
  );
  t.after(() => game.close());
  const owner = game.identify('a'.repeat(64)),
    other = game.identify('b'.repeat(64));
  game.setAvatar(owner, 'male', 'harbor');
  game.setAvatar(other, 'female', 'civic');
  const e = game.openDaily(owner),
    cardId = game.encounter(owner, e.id).card_id;
  const payload = () => ({
    reason: 'unclear',
    message: '두 표현을 구별하는 예가 더 있으면 좋겠어요.',
    requestId: randomUUID(),
  });
  return { game, owner, other, e, cardId, payload };
}
test('실제로 본 해설의 의견만 소유자 범위에 보관하며 오답·보상·카드를 바꾸지 않는다', (t) => {
  const f = fixture(t),
    body = f.payload();
  assert.throws(() => f.game.submitFeedback(f.owner, f.cardId, body), {
    code: 'FEEDBACK_NOT_VISIBLE',
  });
  const q = JSON.parse(f.game.encounter(f.owner, f.e.id).question_json);
  f.game.answerEncounter(f.owner, f.e.id, 0, (q.correct + 1) % 4);
  f.game.revealEncounter(f.owner, f.e.id);
  const before = {
    player: f.game.player(f.owner),
    lives: f.game.lives(f.owner),
    ledger: f.game.all('SELECT * FROM ledger'),
    cards: f.game.all('SELECT * FROM explore_cards'),
  };
  const result = f.game.submitFeedback(f.owner, f.cardId, body);
  assert.equal(result.accepted, true);
  assert.deepEqual(f.game.submitFeedback(f.owner, f.cardId, body), result);
  assert.equal(f.game.one('SELECT COUNT(*) AS n FROM content_feedback').n, 1);
  assert.throws(() => f.game.submitFeedback(f.other, f.cardId, f.payload()), {
    code: 'FEEDBACK_NOT_VISIBLE',
  });
  assert(JSON.stringify(f.game.export(f.owner)).includes(body.message));
  assert(!JSON.stringify(f.game.export(f.other)).includes(body.message));
  assert.deepEqual(
    {
      player: f.game.player(f.owner),
      lives: f.game.lives(f.owner),
      ledger: f.game.all('SELECT * FROM ledger'),
      cards: f.game.all('SELECT * FROM explore_cards'),
    },
    before,
  );
});
test('의견의 형식·중복요청 본문 충돌·하루 개수를 제한한다', (t) => {
  const f = fixture(t),
    q = JSON.parse(f.game.encounter(f.owner, f.e.id).question_json);
  f.game.answerEncounter(f.owner, f.e.id, 0, q.correct);
  for (const body of [
    null,
    { ...f.payload(), reason: 'admin' },
    { ...f.payload(), message: 'x'.repeat(601) },
    { ...f.payload(), requestId: '../owner' },
  ])
    assert.throws(() => f.game.submitFeedback(f.owner, f.cardId, body), {
      code: 'INVALID_FEEDBACK',
    });
  const first = f.payload();
  f.game.submitFeedback(f.owner, f.cardId, first);
  assert.throws(
    () => f.game.submitFeedback(f.owner, f.cardId, { ...first, message: '다른 본문' }),
    { code: 'FEEDBACK_CHANGED' },
  );
  for (let n = 1; n < 10; n++) f.game.submitFeedback(f.owner, f.cardId, f.payload());
  assert.throws(() => f.game.submitFeedback(f.owner, f.cardId, f.payload()), {
    code: 'FEEDBACK_LIMIT',
  });
  assert.equal(f.game.one('SELECT COUNT(*) AS n FROM content_feedback').n, 10);
});
