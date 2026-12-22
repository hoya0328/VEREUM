import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';

const EMAIL = 'reader@example.com', PASSWORD = 'quiet-river-42';

async function fixture(t) {
  let time = Date.parse('2026-12-23T03:00:00Z');
  const { server, game } = await createApp({ database: ':memory:', now: () => time });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => (server.close(done), server.closeAllConnections())));
  const base = 'http://127.0.0.1:' + server.address().port;
  // 기기 하나 = 쿠키 하나
  const device = async () => {
    const d = { cookie: '' };
    d.call = async (path, body, headers = {}) => {
      const response = await fetch(base + '/api' + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: base }), ...(d.cookie ? { Cookie: d.cookie } : {}), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const set = response.headers.get('set-cookie');
      if (set) d.cookie = set.split(';')[0];
      return { status: response.status, set, data: await response.json() };
    };
    d.id = () => game.identify(d.cookie.slice(12), { create: false });
    await d.call('/edition/home');
    return d;
  };
  const winCard = async (d) => {
    const { encounter } = (await d.call('/edition/daily', {})).data;
    const { correct } = JSON.parse(game.encounter(d.id(), encounter.id).question_json);
    const won = await d.call(`/explore/encounters/${encounter.id}/answer`, { sequence: 0, choice: correct });
    assert.equal(won.data.phase, 'won');
  };
  const signUp = (d, extra = {}) => d.call('/account/signup', { email: EMAIL, password: PASSWORD, agree: true, ...extra });
  return { game, device, winCard, signUp, advance: (ms) => (time += ms) };
}

test('가입하면 손님 기록이 그대로 계정이 되고 옛 손님 쿠키는 끊겨요', async (t) => {
  const { game, device, winCard, signUp } = await fixture(t);
  const phone = await device();
  await winCard(phone);
  const id = phone.id(), guestCookie = phone.cookie;
  const joined = await signUp(phone, { email: ' Reader@Example.com ' });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.account.email, EMAIL);
  assert.match(joined.data.recoveryCode, /^([0-9A-Z]{5}-){3}[0-9A-Z]{5}$/);
  assert.match(joined.set, /HttpOnly; SameSite=Lax/);
  assert.notEqual(phone.cookie, guestCookie);
  assert.equal(phone.id(), id);
  assert.equal((await phone.call('/edition/home')).data.shelf.owned, 1);
  assert.equal(game.identify(guestCookie.slice(12), { create: false }), null);
  const stored = JSON.stringify([game.all('SELECT * FROM accounts'), game.all('SELECT * FROM account_sessions')]);
  for (const secret of [PASSWORD, joined.data.recoveryCode, phone.cookie.slice(12)]) assert.ok(!stored.includes(secret));

  const tablet = await device();
  assert.equal((await tablet.call('/account/login', { email: EMAIL, password: PASSWORD })).status, 200);
  assert.equal(tablet.id(), id);
  assert.equal((await tablet.call('/edition/home')).data.shelf.owned, 1);
  assert.equal(phone.id(), id, '두 기기에서 함께 쓸 수 있어요');
});

test('잘못된 가입은 계정을 만들지 않아요', async (t) => {
  const { game, device, signUp } = await fixture(t);
  const a = await device();
  for (const [extra, code] of [
    [{ email: 'nope' }, 'INVALID_EMAIL'], [{ email: { $: 1 } }, 'INVALID_EMAIL'], [{ password: 'short' }, 'WEAK_PASSWORD'],
    [{ password: 'aaaaaaaaaa' }, 'WEAK_PASSWORD'], [{ password: 'x'.repeat(129) }, 'WEAK_PASSWORD'], [{ agree: 'yes' }, 'CONSENT_REQUIRED'],
  ]) assert.equal((await signUp(a, extra)).data.error.code, code);
  assert.equal(game.one('SELECT COUNT(*) AS n FROM accounts').n, 0);
  assert.equal((await signUp(a)).status, 200);
  assert.equal((await signUp(a, { email: 'other@example.com' })).data.error.code, 'ALREADY_SIGNED_UP');
  const b = await device(), before = b.cookie;
  assert.equal((await signUp(b)).data.error.code, 'EMAIL_TAKEN');
  assert.equal(b.cookie, before);
  assert.equal((await b.call('/account')).data.account, null);
});

test('틀린 비밀번호와 없는 이메일은 같은 대답이고, 여러 번 틀리면 막혀요', async (t) => {
  const { device, signUp, advance } = await fixture(t);
  await signUp(await device());
  const b = await device(), cookie = b.cookie;
  const wrong = await b.call('/account/login', { email: EMAIL, password: 'wrong-pass-1' });
  const missing = await b.call('/account/login', { email: 'nobody@example.com', password: 'wrong-pass-1' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.data, missing.data);
  for (let i = 0; i < 7; i++) await b.call('/account/login', { email: EMAIL, password: 'wrong-pass-1' });
  assert.equal((await b.call('/account/login', { email: EMAIL, password: PASSWORD })).status, 429);
  assert.equal(b.cookie, cookie);
  advance(15 * 60_000);
  assert.equal((await b.call('/account/login', { email: EMAIL, password: PASSWORD })).status, 200);
});

test('손님 카드가 있으면 확인 없이는 로그인으로 바꾸지 않아요', async (t) => {
  const { device, winCard, signUp } = await fixture(t);
  const owner = await device();
  await signUp(owner);
  const guest = await device();
  await winCard(guest);
  const guestId = guest.id(), login = { email: EMAIL, password: PASSWORD };
  assert.equal((await guest.call('/account/login', { ...login, password: 'wrong-pass-1' })).data.error.code, 'LOGIN_FAILED');
  assert.equal((await guest.call('/account/login', login)).data.error.code, 'GUEST_RECORDS');
  assert.equal(guest.id(), guestId);
  assert.equal((await guest.call('/account/login', { ...login, leaveGuest: true })).status, 200);
  assert.equal(guest.id(), owner.id());
});

test('로그아웃은 그 기기만 끊고, 손님은 로그아웃할 수 없어요', async (t) => {
  const { game, device, signUp } = await fixture(t);
  const a = await device();
  assert.equal((await a.call('/account/logout', {})).data.error.code, 'SIGN_IN_REQUIRED');
  await signUp(a);
  const b = await device();
  await b.call('/account/login', { email: EMAIL, password: PASSWORD });
  const token = a.cookie.slice(12);
  const out = await a.call('/account/logout', {});
  assert.match(out.set, /aneun_guest=;.*Max-Age=0/);
  assert.equal(game.identify(token, { create: false }), null);
  assert.ok(b.id());
});

test('비밀번호 변경과 복구 코드는 다른 기기를 끊고 코드를 새로 줘요', async (t) => {
  const { device, signUp } = await fixture(t);
  const a = await device();
  const { recoveryCode } = (await signUp(a)).data;
  const b = await device();
  await b.call('/account/login', { email: EMAIL, password: PASSWORD });
  assert.equal((await a.call('/account/password', { password: 'wrong-pass-1', next: 'brand-new-55' })).data.error.code, 'WRONG_PASSWORD');
  const changed = await a.call('/account/password', { password: PASSWORD, next: 'brand-new-55' });
  assert.equal(changed.status, 200);
  assert.equal(b.id(), null);
  assert.ok(a.id());
  const c = await device();
  const reset = (code) => c.call('/account/reset', { email: EMAIL, code, next: 'third-pass-77' });
  assert.equal((await reset(recoveryCode)).data.error.code, 'RESET_FAILED', '옛 코드는 못 써요');
  assert.equal((await reset(undefined)).data.error.code, 'RESET_FAILED');
  assert.equal((await reset(changed.data.recoveryCode.toLowerCase().replaceAll('-', ' '))).status, 200);
  assert.equal(a.id(), null);
  assert.equal((await reset(changed.data.recoveryCode)).data.error.code, 'RESET_FAILED', '한 번만 써요');
});

test('계정 삭제는 내 기록만 모두 지워요', async (t) => {
  const { game, device, winCard, signUp } = await fixture(t);
  const a = await device(), other = await device();
  await winCard(a);
  await winCard(other);
  await a.call('/edition/rounds', {});
  await a.call('/edition/favorites', { categories: ['finance'] });
  await signUp(a);
  const id = a.id(), otherId = other.id();
  assert.equal((await a.call('/account/delete', { password: PASSWORD })).data.error.code, 'CONFIRM_REQUIRED');
  assert.equal((await a.call('/account/delete', { password: 'wrong-pass-1', confirm: true })).data.error.code, 'WRONG_PASSWORD');
  assert.equal((await other.call('/account/delete', { password: PASSWORD, confirm: true })).data.error.code, 'SIGN_IN_REQUIRED');
  assert.equal((await a.call('/account/delete', { password: PASSWORD, confirm: true })).status, 200);
  for (const { name } of game.all("SELECT name FROM sqlite_master WHERE type='table'"))
    assert.ok(!JSON.stringify(game.all(`SELECT * FROM "${name}"`)).includes(id), name);
  assert.equal(game.all('PRAGMA foreign_key_check').length, 0);
  assert.equal(game.one('SELECT COUNT(*) AS n FROM explore_cards WHERE player_id=?', otherId).n, 1);
  assert.equal((await signUp(other)).status, 200, '지운 이메일은 다시 가입할 수 있어요');
});

test('세션은 1년 뒤 끝나고, 다른 사이트의 요청은 막혀요', async (t) => {
  const { device, signUp, advance } = await fixture(t);
  const a = await device();
  assert.equal((await a.call('/account/signup', { email: EMAIL, password: PASSWORD, agree: true }, { Origin: 'https://evil.example' })).status, 403);
  await signUp(a);
  assert.deepEqual((await a.call('/export')).data.account.email, EMAIL);
  advance(366 * 86400000);
  assert.equal(a.id(), null);
});
