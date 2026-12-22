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
