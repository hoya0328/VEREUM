import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';

async function fixture(t) {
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
    return {
      cookie: response.headers.get('set-cookie').split(';')[0],
      state: await response.json(),
    };
  };
  const request = (cookie, body, headers = {}) =>
    fetch(base + '/api/explore/trails/preference', {
      method: 'POST',
      headers: {
        Origin: base,
        'Content-Type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
    });
  return { server, game, base, connect, request };
}

test('개인 여정 선택은 실제 게스트 소유 범위를 지키며 위조 신원·익명·외부 Origin을 거부한다', async (t) => {
  const f = await fixture(t),
    a = await f.connect(),
    b = await f.connect();
  const trailId = a.state.trails[0].id;
  const ownerId = f.game.identify(a.cookie.slice('aneun_guest='.length), { create: false });
  assert(ownerId);
  const owner = await f.request(a.cookie, { trailId });
  assert.equal(owner.status, 200, 'positive control uses an existing owner and valid trail');
  assert.equal((await owner.json()).trailPreference, trailId);
  assert.equal(owner.headers.get('cache-control'), 'no-store');
  const other = await fetch(f.base + '/api/explore/state', { headers: { cookie: b.cookie } });
  assert.equal((await other.json()).trailPreference, null);
  for (const body of [
    { trailId, playerId: ownerId },
    { trailId, role: 'admin' },
    { trailId: 'not-a-trail' },
  ]) {
    const denied = await f.request(b.cookie, body);
    assert.equal(denied.status, 400);
  }
  const anonymous = await f.request(null, { trailId });
  assert.equal(anonymous.status, 404);
  assert.equal(anonymous.headers.get('set-cookie'), null);
  assert.equal(
    (await f.request(a.cookie, { trailId: null }, { Origin: 'https://other.example' })).status,
    403,
  );
  const unchanged = await fetch(f.base + '/api/explore/state', { headers: { cookie: a.cookie } });
  assert.equal((await unchanged.json()).trailPreference, trailId);
  const cleared = await f.request(a.cookie, { trailId: null });
  assert.equal(cleared.status, 200);
  assert.equal((await cleared.json()).trailPreference, null);
});

test('엽서 미리보기는 같은 기기의 blob 이미지만 허용하고 실행 코드·연결의 CSP 경계는 유지한다', async (t) => {
  const f = await fixture(t),
    response = await fetch(f.base + '/');
  assert.equal(response.status, 200);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /img-src 'self' blob:;/);
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /connect-src 'self';/);
  assert.match(csp, /object-src 'none';/);
  assert(!csp.includes('unsafe-inline'));
  assert(!csp.includes('data:'));
  for (const path of [
    '/knowledge-trails.css',
    '/card-tools.css',
    '/reading-preferences.css',
    '/knowledge-tools-controller.js',
  ]) {
    const publicAsset = await fetch(f.base + path);
    assert.equal(publicAsset.status, 200, path);
  }
  assert.equal(
    f.game.one('SELECT COUNT(*) AS count FROM players').count,
    0,
    'public assets never create private records',
  );
});
