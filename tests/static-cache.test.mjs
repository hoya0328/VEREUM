import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createApp } from '../server.mjs';

test('공개 파일만 ETag로 재검증하고 파일 변경·HEAD·개인 API는 정확히 처리한다', async (t) => {
  await mkdir('.tmp/static-cache-qa', { recursive: true });
  const folder = await mkdtemp(resolve('.tmp/static-cache-qa/public-'));
  const asset = join(folder, 'example.css');
  await writeFile(asset, 'body{color:red}');
  const { server, game } = await createApp({ database: ':memory:', publicDirectory: folder });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(
    () =>
      new Promise((done) => {
        server.close(done);
        server.closeAllConnections();
      }),
  );
  const base = 'http://127.0.0.1:' + server.address().port;
  const first = await fetch(base + '/example.css'),
    etag = first.headers.get('etag');
  assert.equal(first.status, 200);
  assert(etag);
  assert.equal(await first.text(), 'body{color:red}');
  for (const match of [etag, 'W/' + etag, '"different", ' + etag, '*']) {
    const repeat = await fetch(base + '/example.css', { headers: { 'If-None-Match': match } });
    assert.equal(repeat.status, 304);
    assert.equal(await repeat.text(), '');
    assert.equal(repeat.headers.get('cache-control'), 'no-cache');
  }
  await writeFile(asset, 'body{color:blue}');
  const changed = await fetch(base + '/example.css', { headers: { 'If-None-Match': etag } });
  assert.equal(changed.status, 200);
  assert.notEqual(changed.headers.get('etag'), etag);
  assert.equal(await changed.text(), 'body{color:blue}');
  const head = await fetch(base + '/example.css', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert(head.headers.get('etag'));
  assert.equal(
    game.one('SELECT COUNT(*) AS n FROM players').n,
    0,
    'public cache revalidation never creates sessions',
  );
  const state = await fetch(base + '/api/explore/state', { headers: { 'If-None-Match': '*' } });
  assert.equal(state.status, 200);
  assert.equal(state.headers.get('cache-control'), 'no-store');
  assert.equal(state.headers.get('etag'), null);
  assert.equal(state.headers.get('content-encoding'),'gzip');
  assert.equal(state.headers.get('vary'),'Accept-Encoding');
  assert((await state.json()).collection.length>0,'compressed response decodes to the real state');
  for(const encoding of ['identity','gzip;q=0','gzip;q=0.000','gzip;q=2']) {
    const plain=await fetch(base+'/api/explore/state',{headers:{'Accept-Encoding':encoding}});
    assert.equal(plain.headers.get('content-encoding'),null,encoding);
    assert((await plain.json()).collection.length>0);
  }
  const allowed=await fetch(base+'/api/explore/state',{headers:{'Accept-Encoding':'br, gzip;q=0.5'}});
  assert.equal(allowed.headers.get('content-encoding'),'gzip');
  for (const path of ['/.data/aneun-island.sqlite', '/server.mjs'])
    assert.equal((await fetch(base + path, { headers: { 'If-None-Match': '*' } })).status, 404);
});
