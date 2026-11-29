import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';
import { recordSafetyPanel } from '../public/record-recovery.js';

async function fixture(t) {
  let time = Date.parse('2026-11-29T10:00:00Z');
  const { server, game } = await createApp({ database: ':memory:', now: () => time });
  game.draw = () => 0;
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(
    () =>
      new Promise((done) => {
        server.close(done);
        server.closeAllConnections();
      }),
  );
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = (path, body, cookie, headers = {}) =>
    fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: base }),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const guest = async () => {
    const response = await request('/api/explore/state');
    return response.headers.get('set-cookie').split(';')[0];
  };
  const cookie = await guest();
  await request('/api/avatar', { variant: 'male', regionId: 'harbor' }, cookie);
  const owner = game.identify(cookie.split('=')[1], { create: false });
  const encounter = game.openNode(owner, 'harbor', 'bronze', 0);
  const correct = JSON.parse(game.encounter(owner, encounter.id).question_json).correct;
  const won = game.answerEncounter(owner, encounter.id, 0, correct);
  game.updateJournal(owner, won.card.id, {
    saved: true,
    note: '복구 후에도 남을 나의 메모',
    revision: 0,
  });
  return {
    game,
    cookie,
    owner,
    request,
    guest,
    cardId: won.card.id,
    advance: (ms) => (time += ms),
  };
}

test('복구키는 해시만 저장하고 GET·내보내기·다른 사용자에게 비밀을 노출하지 않는다', async (t) => {
  const f = await fixture(t);
  const response = await f.request('/api/records/key', { confirm: true }, f.cookie);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('content-encoding'), null, 'secret keys are not compressed');
  const { key } = await response.json();
  assert.equal(key.length, 48);
  const row = f.game.one('SELECT * FROM record_recovery_keys WHERE player_id=?', f.owner);
  assert.equal(row.key_hash.length, 64);
  assert(!JSON.stringify(row).includes(key));
  for (const path of ['/api/explore/state', '/api/export']) {
    const text = await (await f.request(path, undefined, f.cookie)).text();
    assert(!text.includes(key));
    assert(!text.includes(row.key_hash));
  }
  const other = await f.guest();
  const otherState = await (await f.request('/api/explore/state', undefined, other)).json();
  assert.equal(otherState.recordSafety.configured, false);
  assert.equal((await f.request('/api/records/key', { confirm: true })).status, 404);
});

test('일회용 복구는 같은 플레이어 기록·카드·포인트·메모를 유지하며 이전 세션을 폐기한다', async (t) => {
  const f = await fixture(t);
  const before = {
    player: f.game.player(f.owner),
    card: f.game.ownedCard(f.owner, f.cardId),
    ledger: f.game.all('SELECT * FROM ledger'),
    journal: f.game.collectedDetail(f.owner, f.cardId).journal,
  };
  const { key } = await (await f.request('/api/records/key', { confirm: true }, f.cookie)).json();
  const recovered = await f.request('/api/records/recover', { key, confirm: true });
  assert.equal(recovered.status, 200);
  const next = recovered.headers.get('set-cookie').split(';')[0];
  assert(next !== f.cookie);
  assert.match(recovered.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.deepEqual(await recovered.json(), { recovered: true });
  assert.equal(
    f.game.identify(f.cookie.split('=')[1], { create: false }),
    f.owner,
    'old cookie is safe before the new cookie is received',
  );
  assert.equal(f.game.identify(next.split('=')[1], { create: false }), f.owner);
  assert.equal(f.game.identify(f.cookie.split('=')[1], { create: false }), null);
  assert.equal((await f.request('/api/export', undefined, f.cookie)).status, 404);
  const { token_hash: oldHash, ...oldPlayer } = before.player;
  const { token_hash: newHash, ...newPlayer } = f.game.player(f.owner);
  assert(oldHash !== newHash);
  assert.deepEqual(newPlayer, oldPlayer);
  assert.deepEqual(f.game.ownedCard(f.owner, f.cardId), before.card);
  assert.deepEqual(f.game.all('SELECT * FROM ledger'), before.ledger);
  assert.deepEqual(f.game.collectedDetail(f.owner, f.cardId).journal, before.journal);
  assert.equal((await f.request('/api/records/recover', { key, confirm: true })).status, 404);
  assert.equal((await f.request('/api/explore/state', undefined, next)).status, 200);
});

test('키 교체·만료·재사용·확인 누락과 교차 출처 복구를 거부한다', async (t) => {
  const f = await fixture(t);
  assert.equal((await f.request('/api/records/key', {}, f.cookie)).status, 400);
  const a = await (await f.request('/api/records/key', { confirm: true }, f.cookie)).json();
  const b = await (await f.request('/api/records/key', { confirm: true }, f.cookie)).json();
  assert.equal(
    (await f.request('/api/records/recover', { key: a.key, confirm: true })).status,
    404,
  );
  assert.equal(
    (
      await f.request('/api/records/recover', { key: b.key, confirm: true }, undefined, {
        Origin: 'https://outside.invalid',
      })
    ).status,
    403,
  );
  assert.equal((await f.request('/api/records/recover', { key: b.key })).status, 400);
  f.advance(181 * 86400000);
  assert.equal(
    (await f.request('/api/records/recover', { key: b.key, confirm: true })).status,
    404,
  );
  assert.equal(f.game.identify(f.cookie.split('=')[1], { create: false }), f.owner);
  assert.equal(f.game.explorationState(f.owner).recordSafety.configured, false);
  const expiredPanel = recordSafetyPanel({
    state: f.game.explorationState(f.owner),
    icon: () => '',
  });
  assert(expiredPanel.includes('복구키가 만료됐어요'));
});

test('복구 응답 유실에도 원래 연결과 키를 유지하고 다시 받은 쿠키로 안전하게 완료한다', async (t) => {
  const f = await fixture(t);
  const { key } = await (await f.request('/api/records/key', { confirm: true }, f.cookie)).json();
  await f.request('/api/records/recover', { key, confirm: true });
  assert.equal(f.game.identify(f.cookie.split('=')[1], { create: false }), f.owner);
  assert.equal(f.game.explorationState(f.owner).recordSafety.configured, true);
  const retry = await f.request('/api/records/recover', { key, confirm: true });
  const cookie = retry.headers.get('set-cookie').split(';')[0];
  const state = await (await f.request('/api/explore/state', undefined, cookie)).json();
  assert.equal(state.personal.savedCount, 1);
  assert.equal(state.recordSafety.configured, false);
  assert.equal(f.game.identify(f.cookie.split('=')[1], { create: false }), null);
  assert.equal((await f.request('/api/records/recover', { key, confirm: true })).status, 404);
});

test('만료되거나 새 키로 교체된 준비 쿠키는 기존 세션을 폐기할 수 없다', async (t) => {
  const f = await fixture(t);
  const issue = async () =>
    (await (await f.request('/api/records/key', { confirm: true }, f.cookie)).json()).key;
  const key = await issue();
  const response = await f.request('/api/records/recover', { key, confirm: true });
  const prepared = response.headers.get('set-cookie').split(';')[0];
  f.advance(11 * 60000);
  assert.equal((await f.request('/api/export', undefined, prepared)).status, 404);
  assert.equal(f.game.identify(f.cookie.split('=')[1], { create: false }), f.owner);
  const again = await f.request('/api/records/recover', { key, confirm: true });
  const oldClaim = again.headers.get('set-cookie').split(';')[0];
  await issue();
  assert.equal((await f.request('/api/export', undefined, oldClaim)).status, 404);
  assert.equal(f.game.identify(f.cookie.split('=')[1], { create: false }), f.owner);
});

test('실제 HTTP에서 개인 메모·저장·의견은 소유자에게만 허용하고 운영자 권한은 노출하지 않는다', async (t) => {
  const f = await fixture(t),
    other = await f.guest();
  const path = '/api/explore/cards/' + f.cardId;
  const old = f.game.collectedDetail(f.owner, f.cardId).journal;
  const body = { note: '이 단어를 대화에서 다시 써보기', revision: old.revision };
  assert.equal((await f.request(path + '/journal', body, f.cookie)).status, 200);
  const ownerDetail = await (await f.request(path, undefined, f.cookie)).json();
  assert.equal(ownerDetail.journal.note, body.note);
  const otherDetail = await (await f.request(path, undefined, other)).json();
  assert.equal(otherDetail.journal, undefined);
  assert.equal((await f.request(path + '/journal', { saved: true }, other)).status, 403);
  assert.equal((await f.request(path + '/journal', { saved: true })).status, 404);
  assert.equal(
    (
      await f.request(path + '/journal', { saved: true }, f.cookie, {
        Origin: 'https://outside.invalid',
      })
    ).status,
    403,
  );
  const feedback = {
    reason: 'correction',
    message: '이 예를 좀 더 설명해주세요.',
    requestId: crypto.randomUUID(),
    playerId: f.owner,
  };
  assert.equal((await f.request(path + '/feedback', feedback, f.cookie)).status, 200);
  assert.equal((await f.request(path + '/feedback', feedback, other)).status, 403);
  assert.equal((await f.request(path + '/feedback', feedback)).status, 404);
  assert.equal((await f.request('/api/content-feedback', undefined, other)).status, 404);
  assert.equal((await f.request('/server/record-recovery.mjs')).status, 404);
  const state = await (await f.request('/api/explore/state', undefined, other)).json();
  assert.equal(state.collection.find((card) => card.id === f.cardId).searchText, undefined);
  assert(
    !JSON.stringify(await (await f.request('/api/export', undefined, other)).json()).includes(
      body.note,
    ),
  );
});

test('실패 복구는 같은 오류를 주고 계정을 만들지 않으며 요청 폭주를 제한한다', async (t) => {
  const f = await fixture(t),
    count = f.game.one('SELECT COUNT(*) AS n FROM players').n;
  const messages = [];
  for (let i = 0; i < 8; i++) {
    const response = await f.request('/api/records/recover', {
      key: i ? 'VRM1-' + 'A'.repeat(43) : 'wrong',
      confirm: true,
    });
    assert.equal(response.status, 404);
    messages.push((await response.json()).error.message);
    assert.equal(response.headers.get('set-cookie'), null);
  }
  assert.equal(new Set(messages).size, 1);
  const limited = await f.request('/api/records/recover', { key: 'wrong', confirm: true });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(f.game.one('SELECT COUNT(*) AS n FROM players').n, count);
  f.advance(61000);
  assert.equal(
    (await f.request('/api/records/recover', { key: 'wrong', confirm: true })).status,
    404,
  );
});
