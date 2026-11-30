import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { collectionPage } from '../public/collection-ui.js';
import { comparisonCandidates } from '../public/card-tools.js';

test('메모 필터는 현재 사용자가 소유하고 메모한 카드만 반환하며 보상을 바꾸지 않는다', (t) => {
  const game = new ExplorationGame(
    ':memory:',
    () => Date.parse('2026-11-30T13:00:00Z'),
    () => 0,
  );
  t.after(() => game.close());
  const a = game.identify('x'.repeat(64)),
    b = game.identify('y'.repeat(64));
  game.setAvatar(a, 'female', 'harbor');
  game.setAvatar(b, 'male', 'science');
  const e = game.openNode(a, 'harbor', 'bronze', 0);
  const correct = JSON.parse(game.encounter(a, e.id).question_json).correct;
  const won = game.answerEncounter(a, e.id, 0, correct);
  game.acknowledgeEncounter(a, e.id);
  const before = {
    player: game.player(a),
    lives: game.lives(a),
    ledger: game.all('SELECT * FROM ledger'),
  };
  game.updateJournal(a, won.card.id, { note: '개인 메모만의 검색어', revision: 0 });
  const own = game.explorationState(a),
    other = game.explorationState(b);
  assert.equal(collectionPage(own.collection, { ownershipFilter: 'noted' }).total, 1);
  assert.equal(collectionPage(other.collection, { ownershipFilter: 'noted' }).total, 0);
  const ownedCard = own.collection.find((c) => c.id === won.card.id);
  assert(ownedCard.summary.length > 0);
  assert.equal(other.collection.find((c) => c.id === won.card.id).summary, undefined);
  assert.equal(comparisonCandidates(own, 'different-card', ownedCard.summary)[0].id, won.card.id);
  assert(!JSON.stringify(other).includes('개인 메모만의 검색어'));
  assert.equal(
    collectionPage(own.collection, { ownershipFilter: 'noted', collectionSearch: '검색어' }).total,
    1,
  );
  assert.equal(
    collectionPage(own.collection, { ownershipFilter: 'noted', filter: 'science' }).total,
    0,
  );
  assert.deepEqual(
    { player: game.player(a), lives: game.lives(a), ledger: game.all('SELECT * FROM ledger') },
    before,
  );
  game.updateJournal(a, won.card.id, { note: '', revision: 1 });
  assert.equal(
    collectionPage(game.explorationState(a).collection, { ownershipFilter: 'noted' }).total,
    0,
  );
  assert.equal(own.trails.length, 6);
  const progress = own.trails.find((trail) => trail.cards.some((c) => c.id === won.card.id));
  assert(progress.completed >= 1);
});
