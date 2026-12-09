import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server.mjs';

const publicOrigin = 'https://pilot.trycloudflare.com';

test('tunnel host is accepted only with its own origin and a Secure cookie', async (t) => {
  const { server } = await createApp({ database: ':memory:', publicOrigin });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  const call = (headers, method = 'GET', path = '/api/state') =>
    new Promise((done, fail) => {
      const req = http.request(
        { port: server.address().port, host: '127.0.0.1', path, method, headers },
        (res) => {
          res.resume();
          done(res);
        },
      );
      req.on('error', fail);
      req.end(method === 'POST' ? '{}' : undefined);
    });

  const ok = await call({ host: 'pilot.trycloudflare.com' });
  assert.equal(ok.statusCode, 200);
  assert.match(ok.headers['set-cookie'][0], /; Secure$/);
  assert.equal((await call({ host: 'evil.example' })).statusCode, 403);
  const foreign = await call(
    { host: 'pilot.trycloudflare.com', origin: 'https://evil.example' },
    'POST',
  );
  assert.equal(foreign.statusCode, 403);
});
