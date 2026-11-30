import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  postcardContent,
  comparisonCandidates,
  renderComparePicker,
  renderCardComparison,
  renderPostcard,
  wrapCanvasText,
  createPostcard,
  postcardShareSupported,
  sharePostcard,
  downloadPostcard,
} from '../public/card-tools.js';

const card = {
  id: 'v1-harbor-bada97d0c3f1',
  owned: true,
  title: '단위가격',
  regionId: 'harbor',
  difficulty: 'bronze',
  summary: '같은 단위의 양으로 바꾼 가격',
  learning: {
    oneLine: '같은 단위의 양으로 바꾼 가격',
    example: '용량이 다른 우유의 100mL 가격을 비교해요.',
    limit: '배송비와 필요한 양도 함께 살펴요.',
  },
  source: { url: 'https://www.example.org/prices', label: '가격 안내' },
  journal: { note: '나만의 비공개 메모 334499', saved: true },
  recordScope: 'private-player-scope',
  playerId: 'private-player-id',
  acquiredAt: 300,
};
const other = { ...card, id: 'v1-harbor-8e1926390949', title: '수수료', acquiredAt: 200 };
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
function context(collection = [card, other], archiveCards = []) {
  return {
    state: { collection, archiveCards, regions: [{ id: 'harbor', domain: '생활경제' }] },
    esc,
    icon: () => '',
  };
}

function canvasFixture({ nullBlob = false, throwBlob = false, naturalWidth = 512 } = {}) {
  const drawn = [];
  const ctx = {
    fillRect() {},
    drawImage() {},
    fillText: (value) => drawn.push(value),
    measureText: (value) => ({ width: Array.from(value).length * 24 }),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
    toBlob(done) {
      if (throwBlob) throw new Error('tainted');
      done(nullBlob ? null : new Blob(['fake-png'], { type: 'image/png' }));
    },
  };
  return {
    canvas,
    drawn,
    canvasFactory: () => canvas,
    imageLoader: async () => ({ naturalWidth, naturalHeight: 768 }),
  };
}

test('지식 엽서는 공개 개념만 projection하고 개인 메모·식별자·기록을 복사하지 않는다', () => {
  const result = postcardContent(card);
  assert.deepEqual(Object.keys(result).sort(), [
    'definition',
    'domain',
    'grade',
    'image',
    'sourceHost',
    'title',
  ]);
  assert.equal(result.definition, card.learning.oneLine);
  assert.equal(result.sourceHost, 'www.example.org');
  for (const privateValue of [
    card.journal.note,
    card.playerId,
    card.recordScope,
    String(card.acquiredAt),
  ])
    assert(!JSON.stringify(result).includes(privateValue));
  assert.equal(
    postcardContent({ ...card, source: { url: 'https://secret:password@example.org/private' } })
      .sourceHost,
    'VEREUM 지식 도감',
  );
});

test('미수집·진행 카드나 잘못된 식별자는 도구 렌더와 엽서 생성 전에 차단한다', async () => {
  for (const hidden of [
    { ...card, owned: false },
    { ...card, owned: 1 },
    { ...card, id: '../private' },
    { ...card, id: { toString: () => card.id } },
  ]) {
    assert.throws(() => postcardContent(hidden));
    assert.throws(() => renderComparePicker(context(), hidden));
    assert.throws(() => renderCardComparison(context(), card, hidden));
    assert.throws(() => renderPostcard(context(), hidden));
    await assert.rejects(createPostcard(hidden, canvasFixture()));
  }
});

test('비교 후보는 보유 카드만 중복 없이 최근순으로 찾고 비공개 메모로 검색하지 않는다', () => {
  const hidden = { ...card, id: 'hidden', title: '보면 안 되는 문제', owned: false };
  const archived = { ...other, id: 'old-card', acquiredAt: 100 };
  const state = context([card, other, hidden], [other, archived]).state;
  assert.deepEqual(
    comparisonCandidates(state, card.id).map((c) => c.id),
    [other.id, archived.id],
  );
  assert.equal(comparisonCandidates(state, card.id, '334499').length, 0);
  assert.equal(comparisonCandidates(state, card.id, '같은 단위').length, 2);
  assert.equal(comparisonCandidates(state, card.id, '보면 안 되는 문제').length, 0);
});

test('비교/엽서 HTML은 카드 내용을 이스케이프하고 소스 프로토콜과 미리보기 URL을 제한한다', () => {
  const hostile = {
    ...other,
    title: '<img src=x onerror=alert(1)>',
    learning: { oneLine: '<script>bad()</script>' },
    source: { url: 'javascript:alert(1)' },
  };
  const html =
    renderComparePicker(context([card, hostile]), card) +
    renderCardComparison(context(), card, hostile) +
    renderPostcard(context(), hostile, { previewUrl: 'https://outside.example/upload' });
  assert(!html.includes('<script>'));
  assert(!html.includes('<img src=x'));
  assert(html.includes('&lt;img'));
  assert(!html.includes('javascript:'));
  assert(!html.includes('outside.example'));
  assert(!html.includes(card.journal.note));
  assert.throws(() => renderCardComparison(context(), card, card));
});

test('엽서 UI는 만들기·준비·오류·미지원·빈 비교 상태를 구분한다', () => {
  const initial = renderPostcard(context(), card);
  assert(initial.includes('data-action="postcard-generate"'));
  assert(!initial.includes('data-action="postcard-share"'));
  const ready = renderPostcard(context(), card, {
    ready: true,
    canShare: true,
    previewUrl: 'blob:https://local/test',
  });
  assert(ready.includes('data-action="postcard-download"'));
  assert(ready.includes('data-action="postcard-share"'));
  assert(ready.includes('blob:https://local/test'));
  assert(renderPostcard(context(), card, { busy: true }).includes('disabled'));
  assert(renderPostcard(context(), card, { error: '실패' }).includes('role="alert"'));
  assert(renderComparePicker(context([card]), card).includes('카드 한 장을 더 만나보세요'));
  assert(renderComparePicker(context(), card, '없는단어').includes('이 이름의 카드는 아직 없어요'));
});

test('캔버스 줄바꿈은 한글·이모지를 깨뜨리지 않고 제한 높이에서 말줄임한다', () => {
  const measure = { measureText: (value) => ({ width: Array.from(value).length * 10 }) };
  assert.deepEqual(wrapCanvasText(measure, '가나😀다라마', 30), ['가나😀', '다라마']);
  assert.deepEqual(wrapCanvasText(measure, '가나😀다라마', 30, 1), ['가나…']);
  assert.deepEqual(wrapCanvasText(measure, '', 30), []);
  assert.deepEqual(wrapCanvasText(measure, '텍스트', 0), []);
});

test('엽서 생성은 1080×1440 PNG만 반환하고 개인 정보는 캔버스에도 그리지 않는다', async () => {
  const fixture = canvasFixture();
  const result = await createPostcard(card, fixture);
  assert.equal(result.blob.type, 'image/png');
  assert.equal(result.width, 1080);
  assert.equal(result.height, 1440);
  assert.equal(result.fileName, 'VEREUM-단위가격.png');
  const text = fixture.drawn.join('\n');
  assert(text.includes('단위가격'));
  assert(text.includes('같은 단위'));
  assert(!text.includes('334499'));
  assert(!text.includes('private-player'));
  assert.equal(fixture.canvas.width, 0, 'completed canvas memory is released');
});

test('이미지 실패·0크기·null Blob·오염 캔버스는 성공한 엽서로 처리하지 않는다', async () => {
  await assert.rejects(
    createPostcard(card, {
      ...canvasFixture(),
      imageLoader: async () => {
        throw new Error('asset load failed');
      },
    }),
    /asset load failed/,
  );
  await assert.rejects(createPostcard(card, canvasFixture({ naturalWidth: 0 })), /크기/);
  await assert.rejects(createPostcard(card, canvasFixture({ nullBlob: true })), /저장하지 못/);
  await assert.rejects(createPostcard(card, canvasFixture({ throwBlob: true })), /저장할 수 없/);
});

test('화면을 닫아 취소하면 준비가 끝나도 이미지나 성공 결과를 만들지 않는다', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(createPostcard(card, { ...canvasFixture(), signal: controller.signal }), {
    name: 'AbortError',
  });
  const active = new AbortController(),
    fixture = canvasFixture();
  let imageSignal;
  const pending = createPostcard(card, {
    ...fixture,
    signal: active.signal,
    imageLoader: (_, signal) => {
      imageSignal = signal;
      return new Promise(() => {});
    },
  });
  active.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert(imageSignal.aborted);
  assert.equal(fixture.canvas.width, 0);
  assert.equal(fixture.drawn.length, 0);
});

test('이미 만든 PNG만 사용자 공유 대상으로 주고 지원되지 않으면 false로 반환한다', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls = [];
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      canShare: () => true,
      share: (data) => {
        calls.push(data);
        return Promise.resolve();
      },
    },
  });
  t.after(() =>
    original
      ? Object.defineProperty(globalThis, 'navigator', original)
      : delete globalThis.navigator,
  );
  const result = await createPostcard(card, canvasFixture());
  assert(postcardShareSupported(result));
  const sharing = sharePostcard(result);
  assert.equal(calls.length, 1, 'native sharing is invoked synchronously inside user activation');
  assert(await sharing);
  assert.deepEqual(Object.keys(calls[0]), ['files']);
  assert.equal(calls[0].files[0].type, 'image/png');
  assert.equal(calls[0].files[0].name, 'VEREUM-단위가격.png');
  navigator.canShare = () => false;
  assert.equal(postcardShareSupported(result), false);
  assert.equal(await sharePostcard(result), false);
  assert.equal(calls.length, 1);
});

test('공유 취소는 성공으로 숨기지 않고 다운로드 URL은 클릭 실패에도 해제한다', async (t) => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldCreate = URL.createObjectURL,
    oldRevoke = URL.revokeObjectURL,
    oldTimer = globalThis.setTimeout;
  t.after(() => {
    nav ? Object.defineProperty(globalThis, 'navigator', nav) : delete globalThis.navigator;
    doc ? Object.defineProperty(globalThis, 'document', doc) : delete globalThis.document;
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
    globalThis.setTimeout = oldTimer;
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      canShare: () => true,
      share: () => Promise.reject(new DOMException('cancel', 'AbortError')),
    },
  });
  const result = await createPostcard(card, canvasFixture());
  await assert.rejects(sharePostcard(result), { name: 'AbortError' });
  const events = [];
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      body: { appendChild() {} },
      createElement: () => ({
        click() {
          throw new Error('download denied');
        },
        remove() {
          events.push('removed');
        },
      }),
    },
  });
  URL.createObjectURL = () => 'blob:test-download';
  URL.revokeObjectURL = (url) => events.push(url);
  globalThis.setTimeout = (callback) => {
    callback();
    return 0;
  };
  assert.throws(() => downloadPostcard(result), /download denied/);
  assert.deepEqual(events, ['removed', 'blob:test-download']);
});
