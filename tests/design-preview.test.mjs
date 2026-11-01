import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createDesignPreviewServer } from '../scripts/preview-design.mjs';

test('디자인 검토 서버는 지정된 공개 화면/이미지만 제공하고 API·원본·비공개 파일을 막는다', async (t) => {
  const server = createDesignPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const base = 'http://127.0.0.1:' + server.address().port;
  const root = await fetch(base + '/');
  assert.equal(root.status, 200);
  assert.match(await root.text(), /검토안/);
  assert.match(root.headers.get('content-security-policy'), /connect-src 'none'/);
  const image = await fetch(base + '/assets/harbor.webp');
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/webp');
  for (const path of [
    '/api/explore/state',
    '/server.mjs',
    '/.data/aneun-island.sqlite',
    '/.env',
    '/.git/config',
    '/design/assets/village-v1.png',
    '/design/vendor-skills/frontend-design/SKILL.md',
  ])
    assert.equal((await fetch(base + path)).status, 404, path);
  assert.equal((await fetch(base + '/assets/%00.webp')).status, 400);
  assert.equal((await fetch(base + '/%', { method: 'GET' })).status, 400);
  const malformedTarget = await new Promise((resolve, reject) => {
    const request = http.request(base, { path: 'http://[' }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    request.on('error', reject);
    request.end();
  });
  assert.equal(malformedTarget, 400);
  assert.equal((await fetch(base + '/', { method: 'POST', body: '{}' })).status, 405);
  assert.equal((await fetch(base + '/', { method: 'HEAD' })).status, 200);
  assert.equal(
    (await fetch(base + '/')).status,
    200,
    'invalid inputs must not crash the preview server',
  );
});
