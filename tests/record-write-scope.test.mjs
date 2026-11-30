import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';
import { createApiClient } from '../public/api-client.js';

test('쿠키가 교체된 이전 화면의 POST는 쓰기 전에 거부하고 양쪽 실제 소유 메모를 보존한다', async (t) => {
  const { server, game } = await createApp({ database: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function connect() {
    const response = await fetch(origin + '/api/explore/state');
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return {
      cookie,
      state: await response.json(),
      id: game.identify(cookie.slice(12), { create: false }),
    };
  }
  const a = await connect(),
    b = await connect();
  const card = game.explorationCatalog.active[0];
  for (const user of [a, b])
    game.run(
      'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      user.id,
      card.id,
      game.now(),
    );
  game.updateJournal(a.id, card.id, { note: 'A의 개인 생각', revision: 0 });
  game.updateJournal(b.id, card.id, { note: 'B의 별도 생각', revision: 0 });
  const before = game.all('SELECT * FROM personal_cards ORDER BY player_id');
  async function save(user, body, scope) {
    return fetch(origin + '/api/explore/cards/' + card.id + '/journal', {
      method: 'POST',
      headers: {
        cookie: user.cookie,
        origin,
        'content-type': 'application/json',
        ...(scope ? { 'x-vereum-record-scope': scope } : {}),
      },
      body: JSON.stringify(body),
    });
  }
  const stale = await save(
    b,
    { note: '이전 화면에서 쓴 A의 초안', revision: 1 },
    a.state.recordScope,
  );
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).error.code, 'RECORD_CHANGED');
  const staleBody = await save(b, {
    note: '다른 기록에 쓰면 안 됨',
    revision: 1,
    expectedRecordScope: a.state.recordScope,
  });
  assert.equal(staleBody.status, 409);
  assert.deepEqual(game.all('SELECT * FROM personal_cards ORDER BY player_id'), before);
  const detail = await fetch(origin + '/api/explore/cards/' + card.id, {
    headers: { cookie: b.cookie },
  }).then((r) => r.json());
  assert.equal(detail.recordScope, b.state.recordScope);
  assert.equal(detail.journal.note, 'B의 별도 생각');
  const own = await save(
    b,
    { note: 'B가 직접 고친 생각', revision: 1, expectedRecordScope: b.state.recordScope },
    b.state.recordScope,
  );
  assert.equal(own.status, 200);
  const result = await own.json();
  assert.equal(result.recordScope, b.state.recordScope);
  assert.equal(result.note, 'B가 직접 고친 생각');
  assert.equal(game.collectedDetail(a.id, card.id).journal.note, 'A의 개인 생각');
  assert.equal(
    (
      await save(
        b,
        { saved: true, expectedRecordScope: b.state.recordScope, admin: true },
        b.state.recordScope,
      )
    ).status,
    400,
  );
});

test('API client는 현재 화면의 scope만 POST 헤더로 보내고 GET과 본문 계약은 유지한다', async () => {
  const calls = [];
  let scope = 'first-display-scope';
  const api = createApiClient({
    getRecordScope: () => scope,
    fetchImpl: async (path, options) => {
      calls.push({ path, options });
      return { ok: true, json: async () => ({ ok: true }) };
    },
  });
  await api('/explore/state');
  await api('/explore/settings', { difficulty: 'silver' });
  scope = 'second-display-scope';
  await api('/explore/settings', { difficulty: 'gold' });
  assert.deepEqual(calls[0].options.headers, {});
  assert.equal(calls[1].options.headers['X-VereUM-Record-Scope'], 'first-display-scope');
  assert.equal(calls[2].options.headers['X-VereUM-Record-Scope'], 'second-display-scope');
  assert.deepEqual(JSON.parse(calls[2].options.body), { difficulty: 'gold' });
});
