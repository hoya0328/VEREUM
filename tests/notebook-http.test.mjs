import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';

test('저장한 실제 소유 메모와 연결은 owner만 읽고 익명·위조 owner 쿼리는 격리된다', async (t) => {
  const { server, game } = await createApp({ database: ':memory:' });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(
    () =>
      new Promise((done) => {
        server.close(done);
        server.closeAllConnections();
      }),
  );
  const base = 'http://127.0.0.1:' + server.address().port;
  const connect = async () => {
    const response = await fetch(base + '/api/explore/state');
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return {
      cookie,
      state: await response.json(),
      id: game.identify(cookie.slice(12), { create: false }),
    };
  };
  const a = await connect(),
    b = await connect();
  const source = game.explorationCatalog.active.find((c) => c.title === '단위가격');
  const related = game.explorationCatalog.active.find((c) => c.title === '슈링크플레이션');
  for (const card of [source, related])
    game.run(
      'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      a.id,
      card.id,
      game.now(),
    );
  game.updateJournal(a.id, source.id, { note: '나의 노트에서만 찾는 문장', revision: 0 });
  const owner = await fetch(base + '/api/explore/notebook', { headers: { cookie: a.cookie } });
  assert.equal(owner.status, 200);
  assert.equal(owner.headers.get('cache-control'), 'no-store');
  const data = await owner.json();
  assert.equal(data.recordScope, a.state.recordScope);
  assert.equal(data.entries[0].note, '나의 노트에서만 찾는 문장');
  assert(!JSON.stringify(data).includes(a.id));
  const other = await fetch(base + '/api/explore/notebook?playerId=' + a.id, {
    headers: { cookie: b.cookie },
  });
  const otherData = await other.json();
  assert.equal(otherData.recordScope, b.state.recordScope);
  assert.deepEqual(otherData.entries, []);
  const connections = await fetch(base + '/api/explore/cards/' + source.id + '/connections', {
    headers: { cookie: a.cookie },
  });
  assert.equal(connections.status, 200);
  const neighbors = await connections.json();
  assert.equal(neighbors.related[0].id, related.id);
  assert(!JSON.stringify(neighbors).includes('나의 노트'));
  assert.equal(
    (
      await fetch(base + '/api/explore/cards/' + source.id + '/connections', {
        headers: { cookie: b.cookie },
      })
    ).status,
    403,
  );
  for (const path of [
    '/api/explore/notebook',
    '/api/explore/cards/' + source.id + '/connections',
  ]) {
    const anonymous = await fetch(base + path);
    assert.equal(anonymous.status, 404);
    assert.equal(anonymous.headers.get('set-cookie'), null);
  }
});
