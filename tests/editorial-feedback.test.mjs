import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { editorialFeedback } from '../scripts/review-content-feedback.mjs';

test('편집 검토는 의견 종류별 집계와 최근 200건을 읽고 개인 식별자·복구키·메모를 내보내지 않는다', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  assert.deepEqual(editorialFeedback(db), { total: 0, groups: [], recent: [] });
  db.exec(
    'CREATE TABLE content_feedback(id TEXT,player_id TEXT,card_id TEXT,reason TEXT,message TEXT,created_at INTEGER); CREATE TABLE personal_cards(note TEXT);',
  );
  db.prepare('INSERT INTO personal_cards VALUES(?)').run('PRIVATE-NOTE');
  const insert = db.prepare('INSERT INTO content_feedback VALUES(?,?,?,?,?,?)');
  for (let n = 0; n < 205; n++)
    insert.run(
      'id-' + n,
      n % 2 ? 'PRIVATE-A' : 'PRIVATE-B',
      'card-one',
      'unclear',
      '독자의 의견 ' + n,
      n,
    );
  const result = editorialFeedback(db);
  assert.equal(result.total, 205);
  assert.equal(result.recent.length, 200);
  assert.deepEqual(
    result.groups.map((row) => ({ ...row })),
    [{ cardId: 'card-one', reason: 'unclear', count: 205, readers: 2, latestAt: 204 }],
  );
  assert.equal(result.recent[0].id, 'id-204');
  assert(!JSON.stringify(result).includes('PRIVATE-'));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM content_feedback').get().n, 205);
});
