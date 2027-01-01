import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ExplorationGame } from '../server/exploration.mjs';
import { signUp } from '../server/accounts.mjs';
import { moveStatements } from '../scripts/move-hosted-records.mjs';
import { emailKey, playerIdFor, tokenKey } from '../deployment/sites/directory.mjs';

// 배포본 전체 시험은 npm run test:hosted예요. 여기서는 옮기는 도구가 사람을 섞지 않는지만 CI에서 봐요.
test('moving the old hosted snapshot keeps every player apart and loses no row', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'vereum-move-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, 'old.sqlite');
  const game = new ExplorationGame(file);
  const a = game.identify('a'.repeat(64)), b = game.identify('b'.repeat(64));
  game.editionDaily(a);
  const e = game.one('SELECT id,question_json FROM explore_encounters');
  game.answerEncounter(a, e.id, 0, JSON.parse(e.question_json).correct);
  game.editionRound(a);
  signUp(game, b, { email: "o'hara@example.com", key: '1'.repeat(64), agree: true });
  const items = game.one('SELECT COUNT(*) AS n FROM edition_round_items').n;
  game.close();

  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE vereum_moves(player_id,part,payload); CREATE TABLE vereum_keys(key PRIMARY KEY,player_id,created_at); CREATE TABLE vereum_card_stats(card_id,n,ok);');
  for (const sql of moveStatements(file)) db.exec(sql);
  const tables = (id) =>
    JSON.parse(db.prepare('SELECT payload FROM vereum_moves WHERE player_id=? ORDER BY part').all(id).map((row) => row.payload).join(''));
  const first = tables(a), second = tables(b);
  assert.equal(first.players[0].id, a);
  assert.equal(first.edition_round_items.length, items);
  assert.equal(first.explore_cards.length, 1);
  assert.equal(first.accounts.length, 0);
  assert.equal(second.accounts[0].email, "o'hara@example.com");
  assert(!JSON.stringify(second).includes(a) && !JSON.stringify(first).includes(b), 'no row of another player');
  const owner = (key) => db.prepare('SELECT player_id FROM vereum_keys WHERE key=?').get(key)?.player_id;
  assert.equal(owner(tokenKey('a'.repeat(64))), a);
  assert.equal(owner(emailKey(" O'Hara@Example.com ")), b);
  assert.equal(owner(tokenKey('b'.repeat(64))), undefined, 'a retired guest cookie stays retired');
  assert.deepEqual({ ...db.prepare('SELECT n,ok FROM vereum_card_stats').get() }, { n: 1, ok: 1 });
  assert.match(playerIdFor('a'.repeat(64)), /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
  db.close();
});
