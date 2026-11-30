import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNotebookController } from '../public/notebook-controller.js';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function fixture(api) {
  const state = { recordScope: 'owner-a' },
    rendered = [],
    downloaded = [],
    metadata = [];
  const controller = createNotebookController({
    api,
    context: () => ({ state }),
    current: () => true,
    show: (html, meta) => {
      rendered.push(html);
      metadata.push(meta);
    },
    notify: () => {},
    tools: {
      renderNotebook: (_ctx, data, query) => ({ data, query }),
      downloadNotebook: (entries, options) => downloaded.push({ entries, options }),
    },
  });
  return { state, rendered, downloaded, metadata, controller };
}
test('개인 노트는 닫거나 기록이 바뀐 뒤 늦게 도착해도 표시·내보내지 않는다', async () => {
  const pending = deferred(),
    f = fixture(() => pending.promise);
  const opening = f.controller.open('개인 검색어');
  f.controller.dispose();
  pending.resolve({ recordScope: 'owner-a', entries: [{ note: '개인 메모' }] });
  await opening;
  assert.deepEqual(f.rendered, []);
  assert.equal(f.controller.download(), false);
  assert.deepEqual(f.downloaded, []);
});
test('서버 응답의 기록 범위가 다르면 개인 내용을 렌더링하지 않는다', async () => {
  const f = fixture(async () => ({
    recordScope: 'owner-b',
    entries: [{ note: '다른 사람 메모' }],
  }));
  await assert.rejects(f.controller.open(), /연결된 기록/);
  assert.deepEqual(f.rendered, []);
  assert.equal(f.controller.download(), false);
});
test('검색어/메모를 history에 넣지 않고 명시적 저장만 허용하며 연결 변경 시 막는다', async () => {
  const f = fixture(async () => ({ recordScope: 'owner-a', entries: [{ note: '내 메모' }] }));
  await f.controller.open('민감한 검색어');
  assert.deepEqual(f.metadata, [{ kind: 'notebook' }]);
  assert.equal(f.downloaded.length, 0);
  assert.equal(f.controller.download(), true);
  assert.equal(f.downloaded[0].options.query, '민감한 검색어');
  f.state.recordScope = 'owner-b';
  assert.equal(f.controller.download(), false);
  assert.equal(f.downloaded.length, 1);
});
