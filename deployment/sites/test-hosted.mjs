// 배포할 결과물을 실제 Workers 실행기(workerd)에서, 배포 설정 그대로 시험해요. 저장소는 이 컴퓨터의 임시 공간이에요.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { ExplorationGame } from '../../server/exploration.mjs';
import { signUp } from '../../server/accounts.mjs';
import { moveStatements } from '../../scripts/move-hosted-records.mjs';

process.env.WRANGLER_SEND_METRICS = 'false';
const { createTestHarness } = createRequire(import.meta.url)('wrangler');
const folder = resolve(process.argv[2] ?? '.tmp/hosting-v014/site');
const origin = 'http://127.0.0.1:4205';
const server = createTestHarness({ workers: [{ configPath: resolve(folder, 'dist/server/wrangler.json') }] });
const workFile = resolve(`.tmp/hosted-move-${process.pid}.sqlite`);
const report = {};

async function request(path, { cookie, body, scope, originHeader = origin } = {}) {
  const response = await server.fetch(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json', origin: originHeader }),
      ...(scope ? { 'x-vereum-record-scope': scope } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const raw = await response.text();
  let data = raw;
  try {
    data = JSON.parse(raw);
  } catch {}
  return { status: response.status, data, cookie: response.headers.get('set-cookie')?.split(';')[0], setCookie: response.headers.get('set-cookie') };
}
const ok = (result, label = '') => (assert.equal(result.status, 200, `${label} ${JSON.stringify(result.data)}`), result);

try {
  await server.listen();
  const { DB, PLAYERS } = await server.getWorker().getEnv();
  const apply = async (statements) => {
    for (let i = 0; i < statements.length; i += 50) await DB.batch(statements.slice(i, i + 50).map((sql) => DB.prepare(sql)));
  };
  for (const name of ['0000_hosted_state', '0001_player_directory'])
    await apply(readFileSync(new URL(`drizzle/${name}.sql`, import.meta.url), 'utf8').split('--> statement-breakpoint').map((sql) => sql.trim().replace(/;$/, '')));
  const count = async (table) => (await DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;
  const sha = (value) => createHash('sha256').update(value).digest('hex');
  const ownerOf = async (cookie) => (await DB.prepare('SELECT player_id FROM vereum_keys WHERE key=?').bind('t:' + sha(cookie.split('=')[1])).first())?.player_id;
  report.runtime = 'workerd';

  // 보기만 한 손님은 아무것도 저장하지 않고, 같은 쿠키로 첫 행동을 하면 그대로 이어져요.
  const homeA = ok(await request('/api/edition/home')), homeB = ok(await request('/api/edition/home'));
  const a = homeA.cookie;
  let b = homeB.cookie;
  ok(await request('/api/edition/shelf', { cookie: a }));
  assert.equal(await count('vereum_keys'), 0, 'looking around stores nothing');
  const scopeA = ok(await request('/api/explore/state', { cookie: a })).data.recordScope;
  const scopeB = ok(await request('/api/explore/state', { cookie: b })).data.recordScope;
  assert.notEqual(scopeA, scopeB);
  const again = ok(await request('/api/edition/home', { cookie: a }));
  assert.equal(again.setCookie, null, 'a known cookie is kept');
  assert.deepEqual(again.data.daily, homeA.data.daily, 'the preview is stable');
  const tokenA = a.split('=')[1];
  assert.equal(await PLAYERS.get(PLAYERS.idFromName('lobby-' + tokenA[0])).visitor(null, tokenA), null, 'the preview is undone');
  report.visitorsStoreNothing = true;

  const daily = ok(await request('/api/edition/daily', { cookie: a, scope: scopeA, body: {} })).data.encounter;
  assert.equal(ok(await request('/api/explore/state', { cookie: a })).data.recordScope, scopeA, 'same record before and after the first save');
  assert(!('correct' in daily));
  const encounter = '/api/explore/encounters/' + daily.id;

  // 다른 사람·쿠키 없음·다른 출처·바뀐 기록·비공개 파일.
  ok(await request(encounter, { cookie: a }));
  assert.equal((await request(encounter, { cookie: b })).status, 404);
  assert.equal((await request(encounter)).status, 404);
  assert.equal((await request(encounter + '/answer', { cookie: b, body: { sequence: 0, choice: 0 } })).status, 404);
  assert.equal((await request('/api/explore/settings', { cookie: b, scope: scopeA, body: { difficulty: 'gold' } })).status, 409);
  assert.equal((await request('/api/explore/settings', { cookie: a, body: { difficulty: 'gold' }, originHeader: 'https://invalid.example' })).status, 403);
  assert.equal((await request('/api/explore/notebook')).status, 404);
  for (const path of ['/server/index.js', '/.data/aneun-island.sqlite', '/content/reviewed/bank.json', '/.env'])
    assert.equal((await request(path)).status, 404, path);
  assert.equal((await request('/edition')).status, 200, 'the app page opens');
  report.isolation = true;

  // 같은 답을 동시에 여러 번 보내도 보상은 한 번이에요. 정답은 화면에 오지 않아서 보기를 차례로 골라요.
  const choices = daily.choices.length;
  const first = await Promise.all(Array.from({ length: 5 }, () => request(encounter + '/answer', { cookie: a, scope: scopeA, body: { sequence: 0, choice: 0 } })));
  first.forEach((r) => ok(r, 'parallel answer'));
  let done = first[0].data;
  for (let choice = 1; done.phase === 'hint' && choice < choices; choice++) done = ok(await request(encounter + '/reveal', { cookie: a, body: {} })).data;
  assert(['won', 'revealed'].includes(done.phase));
  assert.equal(done.solvedRate, null, 'too few players for a rate');
  const points = ok(await request('/api/explore/state', { cookie: a })).data.player.points;
  assert.equal(points, done.reward.points, 'rewarded once');
  assert.equal(await count('vereum_card_stats'), 1);
  report.parallelAnswersRewardedOnce = first.length;

  // 정답률: 열 명 이상이면 모두의 합계가 보여요.
  await DB.prepare('UPDATE vereum_card_stats SET n=20,ok=5').run();
  assert.equal(ok(await request(encounter, { cookie: a })).data.solvedRate, 25);
  report.sharedSolvedRate = true;

  // 계정: 가입하면 기록이 이어지고, 옛 손님 쿠키는 끊기고, 이메일은 한 사람만 써요.
  const credentials = { email: 'hosted-reader@example.com', key: 'a1'.repeat(32) };
  assert.equal((await request('/api/account/signup', { cookie: a, body: credentials })).status, 400, 'consent is needed');
  assert.equal((await DB.prepare("SELECT COUNT(*) AS n FROM vereum_keys WHERE key LIKE 'e:%'").first()).n, 0, 'a failed sign-up releases the address');
  const joined = ok(await request('/api/account/signup', { cookie: a, body: { ...credentials, agree: true } }));
  const session = joined.cookie;
  assert.equal(ok(await request('/api/explore/state', { cookie: session })).data.recordScope, scopeA);
  assert.equal((await request('/api/account', { cookie: a })).status, 404, 'the guest cookie is retired');
  const renewed = ok(await request('/api/edition/home', { cookie: a }));
  assert(renewed.cookie && renewed.cookie !== a, 'a retired cookie gets a new guest');
  const taken = await request('/api/account/signup', { cookie: b, body: { email: ' Hosted-Reader@Example.com ', key: 'c3'.repeat(32), agree: true } });
  assert.equal(taken.data.error.code, 'EMAIL_TAKEN');
  const racers = await Promise.all([1, 2, 3].map(async (n) => {
    const { cookie } = ok(await request('/api/edition/home'));
    return request('/api/account/signup', { cookie, body: { email: 'race@example.com', key: String(n).repeat(64), agree: true } });
  }));
  assert.deepEqual(racers.map((r) => r.status).sort(), [200, 409, 409], 'one address, one account');
  report.emailIsUnique = true;

  const wrong = await request('/api/account/login', { cookie: b, body: { ...credentials, key: 'b2'.repeat(32) } });
  assert.deepEqual([wrong.status, wrong.data.error.code, wrong.setCookie], [401, 'LOGIN_FAILED', null]);
  const unknown = await request('/api/account/login', { cookie: b, body: { ...credentials, email: 'nobody@example.com' } });
  assert.deepEqual([unknown.status, unknown.data.error.code], [401, 'LOGIN_FAILED']);

  // 손님 B가 카드를 모았으면 로그인 전에 물어봐요. B의 기록은 다른 저장소에 있어요.
  for (let card = 0; card < 12 && !ok(await request('/api/account/login', { cookie: b, body: credentials }).then((r) => (r.status === 409 ? { status: 200, data: 'asked' } : { ...r, data: 'open' }))).data.startsWith('asked'); card++) {
    const other = ok(await request('/api/edition/home')).cookie;
    const e = ok(await request('/api/edition/daily', { cookie: other, body: {} })).data.encounter;
    const r = ok(await request(`/api/explore/encounters/${e.id}/answer`, { cookie: other, body: { sequence: 0, choice: card % 4 } })).data;
    if (r.phase === 'won') b = other;
  }
  const asked = await request('/api/account/login', { cookie: b, body: credentials });
  assert.equal(asked.data.error?.code, 'GUEST_RECORDS', JSON.stringify(asked.data));
  const secondDevice = ok(await request('/api/account/login', { cookie: b, body: { ...credentials, leaveGuest: true } }));
  assert.equal(ok(await request('/api/account', { cookie: secondDevice.cookie })).data.account.email, credentials.email);
  const signedOut = ok(await request('/api/account/logout', { cookie: secondDevice.cookie, body: {} }));
  assert.match(signedOut.setCookie, /^aneun_guest=;.*Max-Age=0/);
  assert.equal((await request('/api/account', { cookie: secondDevice.cookie })).status, 404);
  ok(await request('/api/account', { cookie: session }));
  report.accountSignupLoginLogout = true;

  // 비밀번호를 잊었을 때: 복구 코드로 바꾸면 다른 기기는 모두 로그아웃돼요.
  const fresh = ok(await request('/api/edition/home')).cookie;
  const reset = ok(await request('/api/account/reset', { cookie: fresh, body: { email: credentials.email, code: joined.data.recoveryCode, nextKey: 'd4'.repeat(32) } }));
  assert.equal((await request('/api/account', { cookie: session })).status, 404);
  ok(await request('/api/account', { cookie: reset.cookie }));
  report.passwordReset = true;

  // 옛 복구키.
  const guest = ok(await request('/api/edition/home')).cookie;
  ok(await request('/api/avatar', { cookie: guest, body: { variant: 'male', regionId: 'harbor' } }));
  const key = ok(await request('/api/records/key', { cookie: guest, body: { confirm: true } })).data.key;
  assert.equal((await request('/api/records/recover', { body: { key: key.slice(0, -1) + (key.endsWith('A') ? 'B' : 'A'), confirm: true } })).status, 404);
  const recovered = ok(await request('/api/records/recover', { body: { key, confirm: true } }));
  assert.equal(ok(await request('/api/explore/state', { cookie: recovered.cookie })).data.player.avatar, 'male');
  assert.equal((await request('/api/account', { cookie: guest })).status, 404, 'the old device is disconnected');
  assert.equal((await request('/api/records/recover', { body: { key, confirm: true } })).status, 404, 'a key works once');
  report.recoveryKey = true;

  // 옮기기: 예전 저장소의 손님과 계정이 기록 그대로 이어져요.
  mkdirSync('.tmp', { recursive: true });
  const old = new ExplorationGame(workFile);
  const oldToken = '7'.repeat(64), oldId = old.identify(oldToken), member = old.identify('8'.repeat(64));
  old.editionDaily(oldId);
  const oldEncounter = old.one('SELECT id,question_json FROM explore_encounters WHERE player_id=?', oldId);
  old.answerEncounter(oldId, oldEncounter.id, 0, JSON.parse(oldEncounter.question_json).correct);
  old.editionRound(oldId);
  signUp(old, member, { email: 'moved@example.com', key: 'e5'.repeat(32), agree: true });
  const before = JSON.stringify(old.export(oldId));
  old.close();
  const statements = moveStatements(workFile);
  assert(statements.every((sql) => Buffer.byteLength(sql) < 100_000), 'D1 statement limit');
  await DB.prepare('DELETE FROM vereum_card_stats').run();
  await apply(statements.map((sql) => sql.replace(/;$/, '')));
  const moved = ok(await request('/api/export', { cookie: 'aneun_guest=' + oldToken }));
  const plain = (value) => JSON.stringify(value, (name, item) => (/exportedAt|serverTime/i.test(name) ? undefined : item));
  assert.equal(plain(moved.data), plain(JSON.parse(before)), 'every record moved unchanged');
  const visitor = ok(await request('/api/edition/home')).cookie;
  const movedLogin = ok(await request('/api/account/login', { cookie: visitor, body: { email: 'moved@example.com', key: 'e5'.repeat(32) } }));
  ok(await request('/api/account', { cookie: movedLogin.cookie }));
  assert.equal(await count('vereum_moves'), 0, 'moved parts are cleared');
  report.oldRecordsMoved = true;

  // 계정 삭제: 저장소와 공용 목록에서 사라지고, 같은 이메일로 다시 가입할 수 있어요.
  const id = await ownerOf(movedLogin.cookie);
  ok(await request('/api/account/delete', { cookie: movedLogin.cookie, body: { key: 'e5'.repeat(32), confirm: true } }));
  assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM vereum_keys WHERE player_id=?').bind(id).first()).n, 0);
  assert.equal((await request('/api/account', { cookie: movedLogin.cookie })).status, 404);
  const rejoin = ok(await request('/api/edition/home')).cookie;
  ok(await request('/api/account/signup', { cookie: rejoin, body: { email: 'moved@example.com', key: 'f6'.repeat(32), agree: true } }));
  report.accountDeletion = true;

  // 공용 목록에 쓰지 못한 순간이 있어도, 다시 누르면 같은 기록으로 이어져요.
  assert.deepEqual(server.getLogs().filter((log) => log.level === 'error'), [], 'no server errors');
  const unlucky = ok(await request('/api/edition/home')).cookie;
  await DB.prepare("CREATE TRIGGER broken BEFORE INSERT ON vereum_keys BEGIN SELECT RAISE(ABORT,'test'); END").run();
  assert.equal((await request('/api/edition/level', { cookie: unlucky, body: { tier: 'gold' } })).status, 500);
  await DB.prepare('DROP TRIGGER broken').run();
  ok(await request('/api/edition/daily', { cookie: unlucky, body: {} }));
  assert.equal(ok(await request('/api/edition/home', { cookie: unlucky })).data.level, 'gold', 'the save before the failure is kept');
  report.directoryFailureHeals = true;
  server.clearLogs();

  // 시도 제한.
  await DB.prepare("UPDATE vereum_limits SET count=60 WHERE key='account'").run();
  assert.equal((await request('/api/account/login', { cookie: visitor, body: credentials })).status, 429);
  report.attemptLimit = true;

  assert.deepEqual(server.getLogs().filter((log) => log.level === 'error'), [], 'no server errors');
  console.log(JSON.stringify({ status: 'PASS', ...report }));
} catch (error) {
  console.error(error);
  console.error(server.getLogs().slice(-10));
  process.exitCode = 1;
} finally {
  await server.close();
  for (const suffix of ['', '-wal', '-shm']) rmSync(workFile + suffix, { force: true });
}
