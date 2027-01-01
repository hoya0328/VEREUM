import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';

// 2026-12-22 보안 검사: 관심 분야·기록 되살리기·맞힌 사람 비율·내려받기의 접근 경계.
test('edition retention endpoints: no session, other origin, other player and bad input are refused', async (t) => {
  const { server, game } = await createApp({ database: ':memory:' });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => { server.close(done); server.closeAllConnections(); }));
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, body, headers = {}) =>
    fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...headers }, body: JSON.stringify(body) });

  // 세션 없이: 새 손님을 만들지 않고 거절해요.
  for (const path of ['/api/edition/favorites', '/api/edition/mend', '/api/edition/level']) {
    const r = await post(path, { categories: ['finance'] });
    assert.ok([401, 403, 404].includes(r.status), `${path} without a session: ${r.status}`);
    assert.equal(r.headers.get('set-cookie'), null, `${path} creates no guest`);
  }

  const guest = async () => (await fetch(base + '/api/edition/home')).headers.get('set-cookie').split(';')[0];
  const a = await guest(), b = await guest();
  const idOf = (cookie) => game.identify(cookie.split('=')[1], { create: false });
  assert.notEqual(idOf(a), idOf(b));

  // 다른 출처에서 보낸 요청은 막아요.
  assert.equal((await post('/api/edition/favorites', { categories: ['finance'] }, { cookie: a, origin: 'http://evil.example' })).status, 403);
  assert.deepEqual(game.editionHome(idOf(a)).favorites, [], 'nothing stored by the refused request');

  // 주인(A) 양성 대조: 저장되고 다시 읽혀요.
  const saved = await post('/api/edition/favorites', { categories: ['finance'] }, { cookie: a });
  assert.equal(saved.status, 200);
  assert.deepEqual((await (await fetch(base + '/api/edition/home', { headers: { cookie: a } })).json()).favorites, ['finance']);

  // 다른 사람(B): A의 값을 보지도 바꾸지도 못해요. 본문에 다른 사람 id를 넣어도 무시돼요.
  assert.deepEqual((await (await fetch(base + '/api/edition/home', { headers: { cookie: b } })).json()).favorites, []);
  await post('/api/edition/favorites', { categories: ['psychology'], playerId: idOf(a), player_id: idOf(a) }, { cookie: b });
  assert.deepEqual(game.editionHome(idOf(a)).favorites, ['finance'], 'B cannot overwrite A');
  const exportB = await (await fetch(base + '/api/export', { headers: { cookie: b } })).json();
  assert.deepEqual(exportB.editionFavorites, ['psychology']);
  assert.ok(!JSON.stringify(exportB).includes(idOf(a)), "B's export carries nothing of A");

  // 잘못된 입력은 400, 저장값은 그대로예요.
  for (const bad of [{ categories: 'finance' }, { categories: Array(6).fill('finance') }, { categories: ['__proto__'] }, { categories: [{}] }, {}])
    assert.equal((await post('/api/edition/favorites', bad, { cookie: a })).status, 400, JSON.stringify(bad));
  assert.deepEqual(game.editionHome(idOf(a)).favorites, ['finance']);

  // 시작 수준: 자기 것만 바뀌고 이상한 값은 거절해요.
  assert.equal((await post('/api/edition/level', { tier: 'gold' }, { cookie: a })).status, 200);
  await post('/api/edition/level', { tier: 'silver', playerId: idOf(a) }, { cookie: b });
  assert.equal(game.editionHome(idOf(a)).level, 'gold', 'B cannot overwrite A');
  for (const bad of [{ tier: 'platinum' }, { tier: ['gold'] }, { tier: '__proto__' }, {}])
    assert.equal((await post('/api/edition/level', bad, { cookie: a })).status, 400, JSON.stringify(bad));

  // 놓친 카드만 다시: 오늘의 한 장 전에는 거절해요.
  assert.equal((await post('/api/edition/rounds', { missed: true }, { cookie: b })).status, 409);

  // 되살릴 기록이 없으면 거절하고 아무것도 남기지 않아요.
  assert.equal((await post('/api/edition/mend', {}, { cookie: b })).status, 409);
  assert.equal(game.one('SELECT COUNT(*) AS n FROM edition_mends').n, 0);

  // 맞힌 사람 비율은 문제가 끝나기 전에는 보내지 않아요.
  const opened = await (await post('/api/edition/daily', {}, { cookie: a })).json();
  assert.ok(!('solvedRate' in opened.encounter) && !('tomorrow' in opened.encounter), 'no aggregate while the question is open');
});

// 2027-01-01 보안 검사: 3문제 묶음의 주인 확인과, 재검수로 지운 카드가 기록에 남은 사람의 화면.
test('edition rounds belong to one player, and records of a deleted card never break a screen', async (t) => {
  const errors = [];
  const { server, game } = await createApp({ database: ':memory:', logger: { error: (error) => errors.push(error) } });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => { server.close(done); server.closeAllConnections(); }));
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = (cookie, method, path, body = {}) =>
    fetch(base + path, { method, headers: { ...(cookie ? { cookie } : {}), ...(method === 'POST' ? { 'content-type': 'application/json', origin: base } : {}) }, body: method === 'POST' ? JSON.stringify(body) : undefined });
  const guest = async () => (await fetch(base + '/api/edition/home')).headers.get('set-cookie').split(';')[0];
  const a = await guest(), b = await guest();
  const idA = game.identify(a.split('=')[1], { create: false });
  await call(a, 'POST', '/api/edition/daily');
  const daily = game.one('SELECT id FROM explore_encounters WHERE player_id=?', idA).id;
  // 첫 보기를 골라요. 틀렸으면 정답을 봐서 오늘의 한 장을 끝내요.
  assert.equal((await call(a, 'POST', `/api/explore/encounters/${daily}/answer`, { sequence: 0, choice: 0 })).status, 200);
  if (game.encounter(idA, daily).phase === 'hint')
    assert.equal((await call(a, 'POST', `/api/explore/encounters/${daily}/reveal`)).status, 200);
  assert.equal((await call(a, 'POST', '/api/edition/rounds')).status, 200);
  const round = `/api/edition/rounds/${game.one('SELECT id FROM edition_rounds WHERE player_id=?', idA).id}`;
  assert.equal((await call(a, 'POST', round + '/next')).status, 200);
  const stored = () => JSON.stringify(['edition_rounds', 'explore_encounters'].map((table) => game.all(`SELECT * FROM ${table} WHERE player_id=?`, idA)));
  const before = stored();
  for (const cookie of [null, b])
    for (const [method, path] of [['GET', round], ['POST', round + '/next']])
      assert.equal((await call(cookie, method, path)).status, 404, `${method} ${cookie ? 'other player' : 'no session'}`);
  assert.equal(stored(), before, 'refused requests change nothing');
  assert.equal((await call(a, 'GET', round)).status, 200);

  // 지운 카드를 모았고, 또 다른 지운 카드는 풀던 중이에요.
  const open = game.one("SELECT id,card_id FROM explore_encounters WHERE player_id=? AND phase='question'", idA);
  assert(open, 'an open question exists');
  for (const table of ['explore_encounters', 'edition_round_items'])
    game.run(`UPDATE ${table} SET card_id='v1-harbor-0000deadbeef' WHERE card_id=?`, open.card_id);
  game.run("INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,'v1-harbor-1111deadbeef',1,0)", idA);
  for (const path of ['/api/edition/home', '/api/edition/shelf', '/api/explore/state', '/api/explore/notebook', '/api/export', round])
    assert.equal((await call(a, 'GET', path)).status, 200, path);
  assert((await call(a, 'POST', round + '/next')).status < 500);
  assert.deepEqual(errors, []);
});
