import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQaTools } from '../public/qa-tools-controller.js';
import * as tools from '../public/qa-tools.js';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const owned = (id) => ({ id, owned: true, title: id, summary: '공개 뜻', recordScope: 'owner-a' });
function fixture(overrides = {}) {
  const state = {
    recordScope: 'owner-a',
    collection: ['one', 'two', 'three', 'four', 'five', 'six'].map(owned),
    archiveCards: [],
    trails: [],
  };
  let modal = null;
  const render = [],
    metadata = [],
    apiCalls = [],
    applied = [],
    downloads = [],
    notifications = [];
  const controller = createQaTools({
    api: async (path, body) => {
      apiCalls.push({ path, body });
      return overrides.api ? overrides.api(path, body) : owned(path.split('/').at(-1));
    },
    context: () => ({
      state,
      esc: (value) => String(value).replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')),
    }),
    show: (html, meta) => {
      modal = meta.kind;
      render.push(html);
      metadata.push(meta);
    },
    current: (kind) => modal === kind,
    notify: (value) => notifications.push(value),
    applyDifficulty: (grade) => applied.push(grade),
    download: (value) => downloads.push(value),
    tools: {
      ...tools,
      renderDifficultyTaster: (_ctx, data) => ({ mode: 'taster', ...structuredClone(data) }),
      renderKnowledgeSheet: (_ctx, data) => ({ mode: 'sheet', ...structuredClone(data) }),
      createKnowledgeSheet:
        overrides.create ??
        (async () => ({ blob: new Blob(['png'], { type: 'image/png' }), fileName: 'qa.png' })),
    },
  });
  return {
    state,
    render,
    metadata,
    apiCalls,
    applied,
    downloads,
    notifications,
    controller,
    setModal: (value) => {
      modal = value;
    },
  };
}

test('맛보기 답변은 서버호출0·명시적제안적용만하며 되풀이/위조선택을 막는다', async () => {
  const f = fixture();
  f.controller.open({ kind: 'difficulty-taster' });
  for (const example of tools.difficultyExamples) {
    await f.controller.action('qa-taster-next');
    await f.controller.action('qa-taster-answer', { choice: String(example.correct) });
    await f.controller.action('qa-taster-answer', { choice: '99' });
    await f.controller.action('qa-taster-next');
  }
  assert.equal(f.apiCalls.length, 0);
  assert.deepEqual(f.applied, []);
  await f.controller.action('qa-taster-apply', { grade: 'bronze' });
  assert.deepEqual(f.applied, []);
  await f.controller.action('qa-taster-apply', { grade: 'gold' });
  assert.deepEqual(f.applied, ['gold']);
  assert(f.metadata.every((meta) => JSON.stringify(meta) === '{"kind":"difficulty-taster"}'));
});

test('미완주·미소유 여정의 이미지 생성을 열지 않는다', () => {
  const f = fixture();
  f.state.trails = [{ id: 'incomplete', status: 'in-progress', cards: f.state.collection }];
  assert.throws(
    () => f.controller.open({ kind: 'trail-postcard', trailId: 'incomplete' }),
    /모은 여정/,
  );
  f.state.trails = [
    {
      id: 'complete',
      status: 'complete',
      cards: f.state.collection.map((card, index) => (index ? card : { ...card, owned: false })),
    },
  ];
  assert.throws(
    () => f.controller.open({ kind: 'trail-postcard', trailId: 'complete' }),
    /모은 여정/,
  );
});

test('큐레이션은3장만선택·현재소유권재확인·명시적이미지저장·화면변경후차단', async () => {
  const f = fixture();
  f.controller.open({ kind: 'curation' });
  await f.controller.action('qa-curation-toggle', { card: 'missing-card' });
  for (const card of f.state.collection.slice(0, 4))
    await f.controller.action('qa-curation-toggle', { card: card.id });
  assert.equal(f.render.at(-1).selected.length, 3);
  assert.equal(f.apiCalls.length, 0);
  assert.equal(f.downloads.length, 0);
  await f.controller.action('qa-image-generate');
  assert.equal(f.apiCalls.length, 3);
  assert(f.apiCalls.every((call) => call.body === undefined));
  assert.equal(f.downloads.length, 0);
  await f.controller.action('qa-image-download');
  assert.equal(f.downloads.length, 1);
  f.state.recordScope = 'owner-b';
  await f.controller.action('qa-image-download');
  assert.equal(f.downloads.length, 1);
  f.controller.dispose();
});

test('이미지 생성 중 닫기/기록변경 뒤 늦은 응답은 화면이나 다운로드에 남지 않는다', async () => {
  const waiting = deferred();
  let generated = 0;
  const f = fixture({
    api: () => waiting.promise,
    create: async () => {
      generated++;
      return {};
    },
  });
  f.controller.open({ kind: 'curation' });
  for (const card of f.state.collection.slice(0, 3))
    await f.controller.action('qa-curation-toggle', { card: card.id });
  const task = f.controller.action('qa-image-generate');
  f.controller.dispose();
  const count = f.render.length;
  waiting.resolve(owned('one'));
  await task;
  assert.equal(f.render.length, count);
  assert.equal(generated, 0);
  await f.controller.action('qa-image-download');
  assert.equal(f.downloads.length, 0);
});

test('현재 연결과 다른 응답/생성 실패는 오류로 남기고 재시도할 수 있다', async () => {
  const f = fixture({
    api: (path) => ({ ...owned(path.split('/').at(-1)), recordScope: 'owner-b' }),
  });
  f.controller.open({ kind: 'curation' });
  for (const card of f.state.collection.slice(0, 3))
    await f.controller.action('qa-curation-toggle', { card: card.id });
  await f.controller.action('qa-image-generate');
  assert.match(f.render.at(-1).error, /현재 모은 카드/);
  assert.equal(f.render.at(-1).busy, false);
  await f.controller.action('qa-image-download');
  assert.equal(f.downloads.length, 0);
});

test('만들어진 이미지 URL은 선택변경/닫기시해제하고history에는넣지않는다', async (t) => {
  const originalCreate = URL.createObjectURL,
    originalRevoke = URL.revokeObjectURL;
  const revoked = [];
  URL.createObjectURL = () => 'blob:synthetic-sheet';
  URL.revokeObjectURL = (value) => revoked.push(value);
  t.after(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });
  const f = fixture();
  f.controller.open({ kind: 'curation' });
  for (const card of f.state.collection.slice(0, 3))
    await f.controller.action('qa-curation-toggle', { card: card.id });
  await f.controller.action('qa-image-generate');
  assert.equal(f.render.at(-1).previewUrl, 'blob:synthetic-sheet');
  assert(f.metadata.every((meta) => !JSON.stringify(meta).includes('blob:')));
  await f.controller.action('qa-curation-toggle', { card: 'one' });
  assert.deepEqual(revoked, ['blob:synthetic-sheet']);
  f.controller.dispose();
  assert.deepEqual(revoked, ['blob:synthetic-sheet']);
});

test('한줄복사는명시적으로만공개뜻을복사하고거부/미지원시안전한선택글을보여준다', async (t) => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  t.after(() =>
    original ? Object.defineProperty(navigator, 'clipboard', original) : delete navigator.clipboard,
  );
  const copied = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (text) => {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
  const f = fixture();
  assert.equal(copied.length, 0);
  await f.controller.copyDefinition('one');
  assert.deepEqual(copied, ['one — 공개 뜻']);
  assert.equal(f.apiCalls.length, 0);
  assert.equal(f.notifications.length, 1);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: () => Promise.reject(new Error('denied')) },
  });
  await f.controller.copyDefinition('two');
  assert.deepEqual(f.metadata.at(-1), { kind: 'definition-copy', cardId: 'two' });
  assert(f.render.at(-1).includes('카드의 공개된 뜻'));
  assert(!f.render.at(-1).includes('개인 메모 667788'));
  assert.throws(() => f.controller.copyDefinition('not-owned'), /모은 카드/);
});

test('클립보드 거부가 늦게 도착해도 닫은 화면을 다시 열지 않는다', async (t) => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  t.after(() =>
    original ? Object.defineProperty(navigator, 'clipboard', original) : delete navigator.clipboard,
  );
  let reject;
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: () =>
        new Promise((_done, fail) => {
          reject = fail;
        }),
    },
  });
  const f = fixture();
  const task = f.controller.copyDefinition('one');
  f.controller.dispose();
  reject(new Error('denied later'));
  await task;
  assert.equal(f.render.length, 0);
  assert.equal(f.metadata.length, 0);
  assert.equal(f.notifications.length, 0);
});
