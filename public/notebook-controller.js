import * as notebookTools from './knowledge-notebook.js';

export function createNotebookController({
  api,
  context,
  show,
  current,
  notify,
  tools = notebookTools,
}) {
  let generation = 0,
    data = null,
    query = '',
    scope = null;
  function dispose() {
    generation++;
    data = null;
    query = '';
    scope = null;
  }
  async function open(search = '') {
    dispose();
    const run = generation,
      requestedScope = context().state.recordScope;
    const next = await api('/explore/notebook');
    if (run !== generation || context().state.recordScope !== requestedScope) return;
    if (next.recordScope !== requestedScope)
      throw new Error('연결된 기록이 바뀌었어요. 다시 열어주세요.');
    data = next;
    scope = requestedScope;
    query = String(search).trim().slice(0, 120);
    // Never put private search terms, notes or HTML in browser history.
    show(tools.renderNotebook(context(), data, query), { kind: 'notebook' });
  }
  function download() {
    if (!data || scope !== context().state.recordScope || !current()) return false;
    tools.downloadNotebook(data.entries, { query });
    notify('노트 파일 저장을 요청했어요. 내 메모가 포함된 개인 파일이에요.');
    return true;
  }
  return { open, download, dispose };
}
