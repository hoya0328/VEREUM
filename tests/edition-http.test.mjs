import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';

test('edition over real HTTP: page and assets, guest bootstrap, origin checks and a full daily', async (t) => {
  const { server, game } = await createApp({ database: ':memory:' });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => { server.close(done); server.closeAllConnections(); }));
  const base = 'http://127.0.0.1:' + server.address().port;

  const page = await fetch(base + '/edition.html');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /style-src 'self'/);
  const html = await page.text();
  assert(!/\sstyle\s*=|<script(?![^>]*\ssrc=)/.test(html), 'page has no inline style or script');
  for (const path of ['/edition/app.js', '/edition/screens.js', '/edition/edition-card.js', '/edition/edition.css', '/edition/card.css', '/edition/tokens.css', '/assets/edition/harbor.webp', '/assets/edition/history.webp', '/edition-switch.js'])
    assert.equal((await fetch(base + path)).status, 200, path);

  assert.equal((await fetch(base + '/api/edition/shelf')).status, 404, 'no guest is created by a non-bootstrap read');
  const first = await fetch(base + '/api/edition/home');
  assert.equal(first.status, 200);
  const cookie = first.headers.get('set-cookie').split(';')[0];
  const home = await first.json();
  assert.equal(home.daily.state, 'new');
  const call = (path, body, extra = {}) =>
    fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, ...(body === undefined ? {} : { 'content-type': 'application/json', origin: base }), ...extra },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  assert.equal((await fetch(base + '/api/edition/daily', { method: 'POST', headers: { cookie, 'content-type': 'application/json', origin: 'http://evil.example' }, body: '{}' })).status, 403);
  assert.equal((await call('/api/edition/daily', {}, { 'x-vereum-record-scope': 'wrong' })).status, 409, 'record scope is enforced');
  const opened = await (await call('/api/edition/daily', {})).json();
  assert.equal(opened.encounter.mode, 'edition-daily');
  const raw = JSON.stringify(opened);
  assert(!raw.includes('"correct"'), 'the answer is never sent while the question is open');
  const id = game.identify(cookie.split('=')[1], { create: false });
  const right = JSON.parse(game.encounter(id, opened.encounter.id).question_json).correct;
  const done = await (await call(`/api/explore/encounters/${opened.encounter.id}/answer`, { sequence: 0, choice: right })).json();
  assert.equal(done.phase, 'won');
  const after = await (await call('/api/edition/home')).json();
  assert.equal(after.rounds.open, true);
  const round = await (await call('/api/edition/rounds', { regionId: 'psychology' })).json();
  assert.equal(round.round.total, 3);
  assert.equal((await call('/api/edition/rounds', { regionId: 'unknown' })).status, 400);
  assert.deepEqual((await (await call('/api/edition/favorites', { categories: ['finance'] })).json()).favorites, ['finance']);
  assert.equal((await call('/api/edition/favorites', { categories: ['harbor'] })).status, 400);
  const other = await fetch(base + '/api/edition/rounds/' + round.round.id, { headers: { cookie: 'aneun_guest=' + 'a'.repeat(64) } });
  assert.equal(other.status, 404, 'another cookie cannot read my round');
  assert.equal((await call('/api/edition/weeks/2026-12-10')).status, 400);
});
