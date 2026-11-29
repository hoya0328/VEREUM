import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdir, mkdtemp, rm, rmdir, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';
import { mobileHome } from '../public/mobile-home.js';

const epoch = Date.parse('2026-10-30T03:00:00Z');
async function fixture(t, options = {}) {
  let now = epoch;
  const errors = [];
  const { server, game } = await createApp({
    database: ':memory:',
    now: () => now,
    logger: { error: (e) => errors.push(e.code ?? e.name) },
    ...options,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    assert.equal(server.listening, false);
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  async function guest() {
    const r = await fetch(base + '/api/explore/state');
    return { cookie: r.headers.get('set-cookie').split(';')[0], state: await r.json() };
  }
  const request = (
    path,
    { cookie, body, method = body === undefined ? 'GET' : 'POST', headers = {} } = {},
  ) =>
    fetch(base + path, {
      method,
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body !== undefined ? { Origin: base, 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  const send = async (path, options) => {
    const r = await request(path, options);
    return { status: r.status, body: await r.json() };
  };
  return { game, base, guest, request, send, errors, advance: (ms) => (now += ms) };
}
const right = (game, e) =>
  JSON.parse(
    game.one('SELECT question_json FROM explore_encounters WHERE id=?', e.id).question_json,
  ).correct;

test('앱 설치 메타데이터와 아이콘은 공개 정적 자산이며 게스트 생성이나 사적 경로 공개를 하지 않는다', async (t) => {
  const { request, game } = await fixture(t);
  const before = game.one('SELECT COUNT(*) AS n FROM players').n;
  const manifest = await request('/app.webmanifest');
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type'), /^application\/manifest\+json/);
  assert.equal(manifest.headers.get('set-cookie'), null);
  const data = await manifest.json();
  assert.equal(data.display, 'standalone');
  assert.equal(data.start_url, '/#home');
  for (const icon of data.icons) {
    const response = await request(icon.src);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.equal(response.headers.get('set-cookie'), null);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    const size = Number(icon.sizes.split('x')[0]);
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
  }
  for (const path of [
    '/server/app.webmanifest',
    '/.data/app-icon.png',
    '/design/build-app-icons.py',
  ])
    assert.equal((await request(path)).status, 404);
  for (const font of ['neodgm', 'pretendard-variable']) {
    const response = await request(`/assets/fonts/${font}.woff2`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'font/woff2');
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(
      Buffer.from(await response.arrayBuffer())
        .subarray(0, 4)
        .toString(),
      'wOF2',
    );
  }
  assert.equal((await request('/design/licenses/neodgm-OFL.txt')).status, 404);
  assert.equal(game.one('SELECT COUNT(*) AS n FROM players').n, before);
});

test('보안: 오늘의 배움과 혼동 설명은 종료 후 소유자에게만 공개하고 재열람 보상은 없다', async (t) => {
  const { game, guest, send, request } = await fixture(t);
  game.draw = () => 0;
  const a = await guest(),
    b = await guest();
  await send('/api/avatar', { cookie: a.cookie, body: { variant: 'female' } });
  let { body: e } = await send('/api/explore/daily', { cookie: a.cookie, body: {} });
  const q = JSON.parse(
    game.one('SELECT question_json FROM explore_encounters WHERE id=?', e.id).question_json,
  );
  const firstWrong = (q.correct + 1) % q.choices.length;
  assert(q.learning.oneLine && q.distractorNotes.length);
  const state = async (cookie) => (await send('/api/explore/state', { cookie })).body;
  const home = (snapshot) =>
    mobileHome({ state: snapshot, esc: String, icon: () => '', character: () => '' }, () => '');
  assert(
    !home(await state(a.cookie)).includes(`/assets/cards/${q.id}.svg`),
    'pending daily art stays hidden',
  );
  assert.equal('takeaway' in (await state(a.cookie)).daily, false);
  assert.equal('confusion' in e, false);
  ({ body: e } = await send(`/api/explore/encounters/${e.id}/answer`, {
    cookie: a.cookie,
    body: { sequence: 0, choice: firstWrong },
  }));
  assert.equal(e.phase, 'hint');
  assert.equal('confusion' in e, false);
  assert.equal('takeaway' in (await state(a.cookie)).daily, false);
  const pendingExport = await (await request('/api/export', { cookie: a.cookie })).text();
  assert(!pendingExport.includes(q.learning.oneLine));
  ({ body: e } = await send(`/api/explore/encounters/${e.id}/answer`, {
    cookie: a.cookie,
    body: { sequence: 1, choice: q.correct },
  }));
  assert.equal(e.phase, 'won');
  assert.equal(
    e.confusion,
    q.distractorNotes.find((note) => note.choice === q.choices[firstWrong]).reason,
  );
  const completed = await state(a.cookie);
  assert.equal(completed.daily.takeaway, q.learning.oneLine);
  assert.equal(completed.player.points, 25);
  const changedPreference = {
    ...completed,
    settings: { ...completed.settings, difficulty: 'gold' },
  };
  const homeHtml = home(changedPreference);
  assert(homeHtml.includes(`/assets/illustrated/${q.id}.webp`), 'won daily card is displayed');
  assert(
    homeHtml.match(/class="difficulty-link"[^>]*>.*?grade-bronze/s),
    'fixed daily grade overrides next-day setting',
  );
  assert.equal((await send(`/api/explore/encounters/${e.id}`, { cookie: b.cookie })).status, 404);
  assert.equal((await state(b.cookie)).daily, null);
  assert(
    !(await (await request('/api/export', { cookie: b.cookie })).text()).includes(
      q.learning.oneLine,
    ),
  );
  for (let repeat = 0; repeat < 3; repeat++) {
    assert.equal(
      (await send(`/api/explore/encounters/${e.id}`, { cookie: a.cookie })).body.phase,
      'won',
    );
    await send(`/api/explore/encounters/${e.id}/finish`, { cookie: a.cookie, body: {} });
  }
  const revisited = await state(a.cookie);
  assert.deepEqual(revisited.player, completed.player);
  assert.deepEqual(revisited.lives, completed.lives);
  assert.deepEqual(revisited.cards, completed.cards);
});

test('보안: 거부된 API 요청은 게스트를 만들거나 쿠키를 발급하지 않는다', async (t) => {
  const { game, request } = await fixture(t);
  const unknownCookie = 'aneun_guest=' + 'a'.repeat(64);
  const attempts = [
    ['/api/no-such-route', {}, 404],
    ['/api/no-such-route', { cookie: unknownCookie }, 404],
    ['/api/export', {}, 404],
    ['/api/avatar', { cookie: unknownCookie, body: { variant: 'male' } }, 404],
    ['/api/explore/state', { headers: { Origin: 'http://other.invalid' } }, 403],
    ['/api/explore/state', { headers: { 'Sec-Fetch-Site': 'same-site' } }, 403],
  ];
  const observed = [];
  for (const [path, options] of attempts) {
    const response = await request(path, options);
    await response.arrayBuffer();
    observed.push({ status: response.status, issuedCookie: response.headers.has('set-cookie') });
  }
  assert.deepEqual(
    { observed, players: game.one('SELECT COUNT(*) AS n FROM players').n },
    { observed: attempts.map(([, , status]) => ({ status, issuedCookie: false })), players: 0 },
  );
});

test('보안: 정상 시작은 서버 발급 토큰을 사용하며 외부 출처의 기록 접근을 막는다', async (t) => {
  const { game, request, send } = await fixture(t);
  const supplied = 'aneun_guest=' + 'a'.repeat(64);
  const boot = await request('/api/explore/state', { cookie: supplied });
  assert.equal(boot.status, 200);
  const issued = boot.headers.get('set-cookie');
  assert.match(issued ?? '', /^aneun_guest=[a-f0-9]{64}; HttpOnly; SameSite=Lax;/);
  const cookie = issued.split(';')[0];
  assert.notEqual(cookie, supplied);
  await boot.arrayBuffer();
  assert.equal((await send('/api/avatar', { cookie, body: { variant: 'male' } })).status, 200);
  for (const headers of [{ Origin: 'null' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await send('/api/export', { cookie, headers })).status, 403);
  }
  const own = await send('/api/export', { cookie, headers: { 'Sec-Fetch-Site': 'same-origin' } });
  assert.equal(own.status, 200);
  assert.equal(own.body.player.avatar, 'male');
  assert.equal(game.one('SELECT COUNT(*) AS n FROM players').n, 1);
});

test('보안: 공개 경로의 디렉터리 링크를 통해 외부 파일을 제공하지 않는다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'vereum-static-'));
  const publicDirectory = join(root, 'public');
  const privateDirectory = join(root, 'private');
  const outsideLink = join(publicDirectory, 'linked');
  const publicAsset = join(publicDirectory, 'allowed.js');
  const privateAsset = join(privateDirectory, 'marker.js');
  t.after(async () => {
    for (const file of [outsideLink, publicAsset, privateAsset]) await rm(file, { force: true });
    for (const directory of [publicDirectory, privateDirectory, root]) await rmdir(directory);
  });
  await mkdir(publicDirectory);
  await mkdir(privateDirectory);
  await writeFile(publicAsset, 'public marker');
  await writeFile(privateAsset, 'private fixture marker');
  await symlink(privateDirectory, outsideLink, process.platform === 'win32' ? 'junction' : 'dir');

  const { request } = await fixture(t, { publicDirectory });
  const good = await request('/allowed.js');
  assert.equal(good.status, 200);
  assert.equal(await good.text(), 'public marker');
  for (const method of ['GET', 'HEAD']) {
    const denied = await request('/linked/marker.js', { method });
    assert.equal(denied.status, 404);
    assert(!(await denied.text()).includes('private fixture marker'));
  }
});

test('보안: 잘못된 URL/미디어 타입은 4xx로 거부하고 서버 예외나 기록 생성을 남기지 않는다', async (t) => {
  const { send, request, errors, game } = await fixture(t);
  for (const path of ['/assets/%.js', '/assets/%E0%A4.js', '/assets/%00.js', '/api/explore/%ZZ']) {
    const response = await send(path);
    assert.equal(response.status, 400, path);
    assert.equal(response.body.error.code, 'INVALID_URL');
  }
  const result = await send('/api/explore/settings', {
    body: { difficulty: 'gold' },
    headers: { 'Content-Type': 'application/jsonp' },
  });
  assert.equal(result.status, 415);
  assert.equal(result.body.error.code, 'CONTENT_TYPE');
  assert.equal(game.one('SELECT COUNT(*) AS n FROM players').n, 0);
  assert.deepEqual(errors, []);
  for (const path of [
    '/api-client.js',
    '/daily-discovery.js',
    '/daily-draw.js',
    '/design.css',
    '/design-tokens.css',
  ])
    assert.equal((await request(path)).status, 200, path);
});

test('보안: 이전 신규생성 네 경로는 차단하되 기존 세션·첫 답·멱등 보상·소유품은 보존', async (t) => {
  const { game, guest, send } = await fixture(t),
    a = await guest();
  const id = game.identify(a.cookie.split('=')[1]);
  await send('/api/avatar', { cookie: a.cookie, body: { variant: 'male' } });
  // Trusted fixture represents a session created before the API retirement.
  const old = game.start(id, 'harbor'),
    snapshot = game.session(id, old.id).items_json;
  async function blocked() {
    for (const path of ['/api/sessions', '/api/discovery', '/api/reviews', '/api/retries']) {
      const r = await send(path, {
        cookie: a.cookie,
        body: { regionId: 'harbor', difficulty: 'gold', playerId: id, lives: 999, points: 999 },
      });
      assert.equal(r.status, 410, path);
      assert.equal(r.body.error.code, 'LEGACY_CREATION_DISABLED');
    }
  }
  await blocked();
  for (let n = 0; n < 3; n++) {
    const e = (
      await send('/api/explore/nodes', {
        cookie: a.cookie,
        body: { regionId: 'science', difficulty: 'bronze', nodeId: 0 },
      })
    ).body;
    await send('/api/explore/encounters/' + e.id + '/answer', {
      cookie: a.cookie,
      body: { sequence: 0, choice: (right(game, e) + 1) % 4 },
    });
    await send('/api/explore/encounters/' + e.id + '/reveal', { cookie: a.cookie, body: {} });
  }
  assert.equal(game.lives(id).available, 0);
  const points = game.player(id).points;
  await blocked();
  assert.equal(game.player(id).points, points);
  assert.equal(game.one('SELECT count(*) AS n FROM sessions').n, 1);
  for (const [step, item] of JSON.parse(snapshot).entries()) {
    const q = item.question,
      answer = q.format === 'short_answer' ? q.acceptedAnswers[0] : q.correct;
    assert.equal(
      (
        await send('/api/sessions/' + old.id + '/answer', {
          cookie: a.cookie,
          body: { step, answer },
        })
      ).status,
      200,
    );
    const first = JSON.parse(game.session(id, old.id).items_json)[step].answer;
    await send('/api/sessions/' + old.id + '/answer', {
      cookie: a.cookie,
      body: { step, answer: 'forged' },
    });
    assert.deepEqual(JSON.parse(game.session(id, old.id).items_json)[step].answer, first);
    assert.equal(
      (await send('/api/sessions/' + old.id + '/ack', { cookie: a.cookie, body: { step } })).status,
      200,
    );
    const awarded = game.player(id).points;
    await send('/api/sessions/' + old.id + '/ack', { cookie: a.cookie, body: { step } });
    assert.equal(game.player(id).points, awarded);
  }
  assert.deepEqual(
    JSON.parse(game.session(id, old.id).items_json).map((i) => i.question),
    JSON.parse(snapshot).map((i) => i.question),
  );
  assert.equal(game.player(id).points, points + 75);
  assert.equal(game.lives(id).available, 0);
  assert.equal(game.state(id).cards.length, 3);
  await send('/api/purchases', { cookie: a.cookie, body: { itemId: 'ocean-cape' } });
  await send('/api/equipment', {
    cookie: a.cookie,
    body: { slot: 'outfit', itemId: 'ocean-cape' },
  });
  assert.equal(game.player(id).points, points + 35);
  assert.equal(game.explorationState(id).player.outfit, 'ocean-cape');
});

test('보안: 실제 소유자 기록을 대조하여 익명/다른 게스트의 도전 읽기·답·완료·이탈을 차단', async (t) => {
  const { game, guest, send, request } = await fixture(t),
    a = await guest(),
    b = await guest();
  await send('/api/avatar', { cookie: a.cookie, body: { variant: 'female' } });
  const started = await send('/api/explore/daily', { cookie: a.cookie, body: {} }),
    e = started.body;
  assert.equal(started.status, 200);
  assert.equal(
    (await request('/api/explore/encounters/' + e.id, { cookie: a.cookie })).status,
    200,
  );
  for (const cookie of [undefined, b.cookie]) {
    assert.equal((await request('/api/explore/encounters/' + e.id, { cookie })).status, 404);
    for (const action of ['answer', 'finish', 'leave', 'reveal'])
      assert.equal(
        (
          await send('/api/explore/encounters/' + e.id + '/' + action, {
            cookie,
            body: { sequence: 0, choice: right(game, e), playerId: 'owner-a', isAdmin: true },
          })
        ).body.error.code,
        'NOT_FOUND',
      );
  }
  const answered = await send('/api/explore/encounters/' + e.id + '/answer', {
    cookie: a.cookie,
    body: { sequence: 0, choice: right(game, e), points: 999, lives: 999 },
  });
  assert.equal(answered.status, 200);
  const snapshot = (await send('/api/explore/state', { cookie: a.cookie })).body;
  assert.equal(snapshot.player.points, 25);
  assert.equal(snapshot.cards.length, 1);
  const awardedId = answered.body.card.id;
  const ownCard = (await send('/api/explore/cards/' + awardedId, { cookie: a.cookie })).body,
    otherCard = (await send('/api/explore/cards/' + awardedId, { cookie: b.cookie })).body;
  assert(ownCard.explanation);
  assert.equal(otherCard.owned, false);
  assert.equal('explanation' in otherCard, false);
  const otherExport = (await send('/api/export', { cookie: b.cookie })).body;
  assert.equal(otherExport.exploration.cards.length, 0);
  assert.equal(otherExport.explorationHistory.length, 0);
  const ownPreference = await send('/api/explore/settings', {
    cookie: b.cookie,
    body: {
      difficulty: 'gold',
      playerId: game.one('SELECT player_id FROM explore_encounters WHERE id=?', e.id).player_id,
    },
  });
  assert.equal(ownPreference.status, 200);
  assert.equal(ownPreference.body.settings.difficulty, 'gold');
  assert.equal(
    (await send('/api/explore/state', { cookie: a.cookie })).body.settings.difficulty,
    'bronze',
  );
  assert.equal(
    (await send('/api/explore/encounters/' + e.id + '/finish', { cookie: a.cookie, body: {} }))
      .status,
    200,
  );
});

test('보안: 정답/힌트 경계·내보내기·위조 관리자/구매가격·외형 고정과 소유품 검증', async (t) => {
  const { game, guest, send } = await fixture(t),
    a = await guest(),
    b = await guest();
  await send('/api/avatar', { cookie: a.cookie, body: { variant: 'male' } });
  await send('/api/avatar', { cookie: b.cookie, body: { variant: 'female' } });
  const e = (await send('/api/explore/daily', { cookie: a.cookie, body: {} })).body;
  for (const value of [
    e,
    (await send('/api/explore/state', { cookie: a.cookie })).body.activeEncounter,
    (await send('/api/export', { cookie: a.cookie })).body.exploration.activeEncounter,
  ])
    for (const key of ['correct', 'hint', 'explanation', 'source', 'question_json'])
      assert.equal(key in value, false, key);
  const wrong = (right(game, e) + 1) % 4,
    h = (
      await send('/api/explore/encounters/' + e.id + '/answer', {
        cookie: a.cookie,
        body: { sequence: 0, choice: wrong, lives: 99, correct: true },
      })
    ).body;
  assert(h.hint);
  for (const key of ['correct', 'explanation', 'source']) assert.equal(key in h, false, key);
  const exp = (await send('/api/export', { cookie: a.cookie })).body;
  assert.equal('correct' in exp.exploration.activeEncounter, false);
  assert.equal(JSON.stringify(exp).includes('question_json'), false);
  assert.equal(JSON.stringify(exp).includes('token_hash'), false);
  assert.equal(
    (await send('/api/avatar', { cookie: a.cookie, body: { variant: 'female', admin: true } })).body
      .error.code,
    'AVATAR_LOCKED',
  );
  assert.equal(
    (
      await send('/api/purchases', {
        cookie: a.cookie,
        body: { itemId: 'ocean-cape', price: 0, points: 999, playerId: 'other', admin: true },
      })
    ).body.error.code,
    'INSUFFICIENT_POINTS',
  );
  assert.equal(
    (
      await send('/api/equipment', {
        cookie: a.cookie,
        body: { slot: 'outfit', itemId: 'ocean-cape' },
      })
    ).body.error.code,
    'NOT_OWNED',
  );
  assert.equal(
    (await send('/api/equipment', { cookie: a.cookie, body: { slot: 'points', itemId: 999 } })).body
      .error.code,
    'INVALID_SLOT',
  );
  for (const path of ['/api/admin', '/api/rpc/grant-points', '/api/players/other'])
    assert.equal(
      (await send(path, { cookie: b.cookie, body: { isAdmin: true, points: 999 } })).status,
      404,
    );
  const after = (await send('/api/explore/state', { cookie: a.cookie })).body;
  assert.equal(after.player.avatar, 'male');
  assert.equal(after.player.points, 0);
  assert.equal(after.lives.available, 2);
});

test('보안: 호환 세션도 실제 소유자만 접근하며 외부 Origin·비공개 파일·본문 경계를 지킨다', async (t) => {
  const { game, base, guest, send, request, errors } = await fixture(t),
    a = await guest(),
    b = await guest();
  await send('/api/avatar', { cookie: a.cookie, body: { variant: 'male' } });
  const seeded = game.start(game.identify(a.cookie.split('=')[1]), 'harbor');
  const legacy = await send('/api/sessions/' + seeded.id, { cookie: a.cookie });
  assert.equal(legacy.status, 200);
  assert.equal(
    (await request('/api/sessions/' + legacy.body.id, { cookie: a.cookie })).status,
    200,
  );
  for (const cookie of [undefined, b.cookie]) {
    assert.equal((await request('/api/sessions/' + legacy.body.id, { cookie })).status, 404);
    for (const action of ['answer', 'ack', 'cancel'])
      assert.equal(
        (
          await send('/api/sessions/' + legacy.body.id + '/' + action, {
            cookie,
            body: { step: 0, answer: 0 },
          })
        ).body.error.code,
        'NOT_FOUND',
      );
  }
  const publicPage = await request('/');
  assert.equal(publicPage.status, 200);
  assert.match(publicPage.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(publicPage.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(publicPage.headers.get('access-control-allow-origin'), null);
  assert.equal((await request('/assets/science.webp')).status, 200);
  for (const path of [
    '/.runtime/node-v24.22.2-win-x64/node.exe',
    '/scripts/run.mjs',
    '/scripts/install-node-runtime.ps1',
    '/tests/security.test.mjs',
  ])
    assert.equal((await request(path)).status, 404, path);
  for (const path of [
    '/server/exploration-bank.mjs',
    '/.data/aneun-island.sqlite',
    '/.tmp/qa-v031-20261030.sqlite',
    '/.git/config',
    '/.env',
    '/design/prototypes/wind-trail-character-select.html',
    '/%2e%2e%2fdesign/prototypes/wind-trail-character-select.html',
    '/design/assets/civic-island-v1.webp',
    '/%252e%252e%252fserver.mjs',
  ])
    assert.equal((await request(path)).status, 404, path);
  assert.equal(
    (
      await request('/api/explore/settings', {
        cookie: a.cookie,
        body: { difficulty: 'gold' },
        headers: { Origin: 'http://evil.invalid' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/api/explore/settings', {
        cookie: a.cookie,
        body: { difficulty: 'gold' },
        headers: { Origin: 'null' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/api/explore/settings', {
        cookie: a.cookie,
        body: { difficulty: 'gold' },
        headers: { 'Content-Type': 'text/plain' },
      })
    ).status,
    415,
  );
  assert.equal(
    (await request('/api/explore/settings', { cookie: a.cookie, body: { pad: 'x'.repeat(17000) } }))
      .status,
    413,
  );
  assert.equal(
    (await request('/api/explore/state', { cookie: a.cookie, method: 'DELETE' })).status,
    405,
  );
  const hostStatus = await new Promise((resolve, reject) => {
    const req = http.get(
      base + '/api/explore/state',
      { headers: { Host: 'evil.invalid' } },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on('error', reject);
  });
  assert.equal(hostStatus, 403);
  assert.deepEqual(errors, []);
});
