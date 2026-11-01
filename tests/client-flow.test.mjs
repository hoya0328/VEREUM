import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoverDaily } from '../public/daily-discovery.js';
import { createApiClient } from '../public/api-client.js';

const question = { mode: 'daily', phase: 'question', id: 'server-assigned' };
const fresh = { daily: null, activeEncounter: null };
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => (resolve = done));
  return { promise, resolve };
};

test('오늘 배정 응답을 기다리는 중 Back은 늦게 도착한 카드 연출을 열지 않는다', async () => {
  const pending = deferred(),
    controller = new AbortController();
  let refreshes = 0,
    draws = 0;
  const opening = discoverDaily({
    state: fresh,
    signal: controller.signal,
    open: () => pending.promise,
    refresh: async () => refreshes++,
    draw: async () => {
      draws++;
      return true;
    },
  });
  controller.abort();
  pending.resolve(question);
  assert.equal(await opening, null);
  assert.equal(refreshes, 0);
  assert.equal(draws, 0);
});

test('상태 재조회 중 Back도 연출을 막고, 사용자의 나중에 선택은 같은 배정을 보존한다', async () => {
  const pending = deferred(),
    started = deferred(),
    controller = new AbortController();
  let draws = 0;
  const opening = discoverDaily({
    state: fresh,
    signal: controller.signal,
    open: async () => question,
    refresh: async () => {
      started.resolve();
      await pending.promise;
    },
    draw: async () => {
      draws++;
      return true;
    },
  });
  await started.promise;
  controller.abort();
  pending.resolve();
  assert.equal(await opening, null);
  assert.equal(draws, 0);
  const later = await discoverDaily({
    state: fresh,
    signal: new AbortController().signal,
    open: async () => question,
    refresh: async () => {},
    draw: async () => false,
  });
  assert.equal(later.accepted, false);
  assert.equal(later.result, question);
});

test('API는 무응답을 제한 시간에 중단하고 다시 연결할 안내를 제공한다', async () => {
  let aborted = false;
  const api = createApiClient({
    timeoutMs: 10,
    fetchImpl: async (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener(
          'abort',
          () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          },
          { once: true },
        );
      }),
  });
  await assert.rejects(api('/explore/state'), /응답이 오래/);
  assert.equal(aborted, true);
});

test('API는 네트워크/잘못된 JSON/서버 거부를 구분하고 기존 POST 계약을 유지한다', async () => {
  const network = createApiClient({
    fetchImpl: async () => {
      throw new TypeError('fetch failed');
    },
  });
  await assert.rejects(network('/explore/state'), /서버에 연결하지 못했어요/);
  const malformed = createApiClient({
    fetchImpl: async () => new Response('<html>', { status: 502 }),
  });
  await assert.rejects(malformed('/explore/state'), /응답을 읽을 수 없어요/);
  const rejected = createApiClient({
    fetchImpl: async () =>
      Response.json({ error: { message: '라이프를 모두 썼어요.' } }, { status: 409 }),
  });
  await assert.rejects(rejected('/explore/daily', {}), /라이프를 모두/);
  const api = createApiClient({
    fetchImpl: async (url, options) => {
      assert.equal(url, '/api/explore/encounters/test/answer');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers['Content-Type'], 'application/json');
      assert.deepEqual(JSON.parse(options.body), { sequence: 1, choice: 2 });
      return Response.json({ phase: 'won' });
    },
  });
  assert.deepEqual(await api('/explore/encounters/test/answer', { sequence: 1, choice: 2 }), {
    phase: 'won',
  });
});
