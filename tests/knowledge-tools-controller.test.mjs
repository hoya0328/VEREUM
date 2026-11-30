import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKnowledgeTools } from '../public/knowledge-tools-controller.js';

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
function fixture(options = {}) {
  let meta = null;
  const state = { recordScope: 'a', regions: [] },
    views = [],
    downloads = [];
  const controller = createKnowledgeTools({
    api: async (path) => ({ id: path.split('/').at(-1), owned: true }),
    context: () => ({ state }),
    current: (kind, id) => meta?.kind === kind && meta?.cardId === id,
    show: (html, next) => {
      meta = next;
      views.push(html);
    },
    notify: () => {},
    tools: {
      renderPostcard: (_ctx, card, settings) => ({ cardId: card.id, ...settings }),
      renderComparePicker: () => 'picker',
      renderCardComparison: () => 'comparison',
      postcardShareSupported: () => true,
      createPostcard: async () => ({
        blob: new Blob(['png'], { type: 'image/png' }),
        fileName: 'knowledge.png',
      }),
      downloadPostcard: (result) => downloads.push(result),
      sharePostcard: async () => true,
      ...options.tools,
    },
    ...options.controller,
  });
  return { controller, state, views, downloads };
}

test('늦게 도착한 엽서 생성은 닫거나 기록이 바뀐 화면을 다시 열지 않는다', async () => {
  const image = deferred();
  let signal;
  const f = fixture({
    tools: {
      createPostcard: (_card, options) => {
        signal = options.signal;
        return image.promise;
      },
    },
  });
  await f.controller.open({ kind: 'postcard', cardId: 'card-a' });
  const creating = f.controller.generate();
  f.state.recordScope = 'different';
  f.controller.dispose();
  const rendered = f.views.length;
  image.resolve({ blob: new Blob(['png']), fileName: 'a.png' });
  await creating;
  assert.equal(signal.aborted, true);
  assert.equal(f.views.length, rendered);
  f.controller.download();
  assert.equal(f.downloads.length, 0);
});

test('소유하지 않은 카드와 다른 기록에서 늦게 도착한 내용은 도구에 표시하지 않는다', async () => {
  const unowned = fixture({
    controller: {
      api: async () => ({ id: 'private', owned: false, journal: { note: 'private' } }),
    },
  });
  await assert.rejects(
    unowned.controller.open({ kind: 'compare-picker', cardId: 'private' }),
    /모은 카드/,
  );
  assert.deepEqual(unowned.views, []);
  const response = deferred();
  const f = fixture({ controller: { api: () => response.promise } });
  const opening = f.controller.open({ kind: 'postcard', cardId: 'card-a' });
  f.state.recordScope = 'b';
  response.resolve({ id: 'card-a', owned: true });
  await opening;
  assert.equal(f.views.length, 0);
});

test('이전 엽서의 공유 실패가 새 카드 화면에 오류를 덮어쓰지 않는다', async (t) => {
  const sharing = deferred();
  const f = fixture({ tools: { sharePostcard: () => sharing.promise } });
  t.after(() => f.controller.dispose());
  await f.controller.open({ kind: 'postcard', cardId: 'card-a' });
  await f.controller.generate();
  const request = f.controller.share();
  await f.controller.open({ kind: 'postcard', cardId: 'card-b' });
  const rendered = f.views.length;
  sharing.reject(new Error('old share failed'));
  await request;
  assert.equal(f.views.length, rendered);
  assert.equal(f.views.at(-1).cardId, 'card-b');
  assert(!f.views.at(-1).error);
});

test('공유는 클릭 처리 시 바로 요청하며 사용자의 취소를 오류로 바꾸지 않는다', async (t) => {
  let requested = false;
  const f = fixture({
    tools: {
      sharePostcard: () => {
        requested = true;
        const error = new Error('cancelled');
        error.name = 'AbortError';
        return Promise.reject(error);
      },
    },
  });
  t.after(() => f.controller.dispose());
  await f.controller.open({ kind: 'postcard', cardId: 'card-a' });
  await f.controller.generate();
  const views = f.views.length,
    sharing = f.controller.share();
  assert.equal(requested, true);
  await sharing;
  assert.equal(f.views.length, views);
});
