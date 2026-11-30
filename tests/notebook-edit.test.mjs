import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNotebookController } from '../public/notebook-controller.js';
import { renderNotebookEditor } from '../public/knowledge-notebook.js';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function fixture() {
  const state = { recordScope: 'owner-a' },
    noteDrafts = new Map(),
    rendered = [],
    metadata = [],
    calls = [];
  let journal = { note: '장보기 메모', revision: 1 },
    modal = 'notebook',
    failure = null,
    waiting = null,
    responseScope = 'owner-a';
  const card = () => ({
    id: 'owned-card',
    title: '소유 용어',
    summary: '뜻',
    owned: true,
    recordScope: responseScope,
    journal: { ...journal },
  });
  const controller = createNotebookController({
    api: async (path, body) => {
      calls.push({ path, body });
      if (body) {
        if (waiting) return waiting;
        if (failure) throw failure;
        journal = { note: body.note, revision: journal.revision + 1, updatedAt: 2 };
        return { ...journal, recordScope: responseScope };
      }
      if (path === '/explore/notebook')
        return {
          recordScope: responseScope,
          entries: [{ id: 'owned-card', title: '소유 용어', note: journal.note }],
        };
      if (waiting) return waiting;
      return card();
    },
    context: () => ({ state, noteDrafts }),
    current: () => ['notebook', 'notebook-edit'].includes(modal),
    show: (data, meta) => {
      rendered.push(data);
      metadata.push(meta);
      modal = meta.kind;
    },
    notify: () => {},
    tools: {
      renderNotebook: (_ctx, data, query) => ({ type: 'notebook', data, query }),
      renderNotebookEditor: (_ctx, value, draft) => ({
        type: 'editor',
        card: value,
        draft: draft ? { ...draft } : null,
      }),
      downloadNotebook() {},
    },
  });
  return {
    state,
    noteDrafts,
    rendered,
    metadata,
    calls,
    controller,
    card,
    setJournal: (value) => {
      journal = value;
    },
    fail: (error) => {
      failure = error;
    },
    wait: (promise) => {
      waiting = promise;
    },
    respondAs: (scope) => {
      responseScope = scope;
    },
  };
}

test('노트에서 직접 수정·소유revision저장 후 검색조건으로 돌아가며 private내용은history에없다', async () => {
  const f = fixture();
  await f.controller.open('장보기');
  await f.controller.edit('owned-card');
  assert.deepEqual(f.controller.input('장보기에서 느낀 새 메모'), { count: 13, dirty: true });
  assert.equal(f.noteDrafts.get('owned-card').baseRevision, 1);
  assert.equal(await f.controller.save(), true);
  assert.equal(f.noteDrafts.size, 0);
  assert.equal(f.rendered.at(-1).type, 'notebook');
  assert.equal(f.rendered.at(-1).query, '장보기');
  assert.equal(f.rendered.at(-1).data.entries[0].note, '장보기에서 느낀 새 메모');
  assert.equal(f.calls.find((call) => call.body).body.expectedRecordScope, 'owner-a');
  for (const meta of f.metadata) {
    assert(!JSON.stringify(meta).includes('장보기'));
    assert(!JSON.stringify(meta).includes('새 메모'));
  }
});

test('수정 초안은 메모리에서 취소/닫기 뒤 유지하고 명시적버리기만 지운다', async () => {
  const f = fixture();
  await f.controller.open('검색어');
  await f.controller.edit('owned-card');
  f.controller.input('아직 저장하지 않은 생각');
  await f.controller.cancelEdit();
  assert.equal(f.noteDrafts.size, 1);
  await f.controller.edit('owned-card', '검색어');
  assert.equal(f.rendered.at(-1).draft.text, '아직 저장하지 않은 생각');
  f.controller.dispose();
  assert.equal(f.noteDrafts.size, 1);
  await f.controller.edit('owned-card', '검색어');
  await f.controller.discardEdit();
  assert.equal(f.noteDrafts.size, 0);
  assert.equal(f.rendered.at(-1).query, '검색어');
});

test('600자 초과·네트워크실패는 저장을 성공으로 표시하거나 초안을 지우지 않는다', async () => {
  const f = fixture();
  await f.controller.edit('owned-card');
  f.controller.input('😀'.repeat(601));
  await assert.rejects(f.controller.save(), /600자/);
  assert.equal(f.calls.filter((call) => call.body).length, 0);
  f.controller.input('보존할 초안');
  f.fail(new Error('network offline'));
  await assert.rejects(f.controller.save(), /network offline/);
  assert.equal(f.noteDrafts.get('owned-card').text, '보존할 초안');
});

test('실제 기존메모의409 충돌 뒤 최신메모를 확인하기 전에는 덮어쓰지 않는다', async () => {
  const f = fixture();
  await f.controller.edit('owned-card');
  f.controller.input('내 편집 초안');
  f.setJournal({ note: '다른 화면에서 저장한 메모', revision: 2 });
  f.fail(Object.assign(new Error('다른 화면에서 바뀌었어요'), { code: 'JOURNAL_CHANGED' }));
  assert.equal(await f.controller.save(), false);
  assert.equal(f.noteDrafts.get('owned-card').text, '내 편집 초안');
  assert.equal(f.rendered.at(-1).card.journal.note, '다른 화면에서 저장한 메모');
  assert.equal(f.noteDrafts.get('owned-card').conflict, true);
  await assert.rejects(f.controller.save(), /최신 메모/);
  assert.equal(f.calls.filter((call) => call.body).length, 1);
  f.controller.acceptLatest();
  f.fail(null);
  assert.equal(await f.controller.save(), true);
  assert.equal(f.calls.filter((call) => call.body).at(-1).body.revision, 2);
});

test('편집/저장 응답의 소유범위가 다르면 private 내용과저장상태를받아들이지않는다', async () => {
  const f = fixture();
  f.respondAs('owner-b');
  await assert.rejects(f.controller.edit('owned-card'), { code: 'RECORD_CHANGED' });
  assert.equal(f.rendered.length, 0);
  f.respondAs('owner-a');
  await f.controller.edit('owned-card');
  f.controller.input('내 초안');
  f.respondAs('owner-b');
  await assert.rejects(f.controller.save(), { code: 'RECORD_CHANGED' });
  assert.equal(f.noteDrafts.get('owned-card').text, '내 초안');
});

test('닫기나기록변경후늦은편집/저장응답은새화면을열거나초안을지우지않는다', async () => {
  const f = fixture(),
    wait = deferred();
  f.wait(wait.promise);
  const editing = f.controller.edit('owned-card');
  f.controller.dispose();
  wait.resolve(f.card());
  await editing;
  assert.equal(f.rendered.length, 0);
  f.wait(null);
  await f.controller.edit('owned-card');
  f.controller.input('저장 중 초안');
  const saved = deferred();
  f.wait(saved.promise);
  const saving = f.controller.save();
  f.state.recordScope = 'owner-b';
  saved.resolve({ note: '저장 중 초안', revision: 2, recordScope: 'owner-a' });
  assert.equal(await saving, false);
  assert.equal(f.noteDrafts.get('owned-card').text, '저장 중 초안');
});

test('노트편집렌더는제목·초안·최신메모를평문으로표시한다', () => {
  const esc = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const html = renderNotebookEditor(
    { esc },
    {
      id: 'owned-card',
      title: '<img src=x>',
      journal: { note: '<script>stored</script>', revision: 2 },
    },
    { text: '</textarea><script>draft</script>', conflict: true },
  );
  assert(!html.includes('<script>'));
  assert(!html.includes('<img src=x>'));
  assert(html.includes('&lt;script&gt;'));
  assert(html.includes('notebook-accept-latest'));
});
