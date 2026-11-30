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
    scope = null,
    editing = null;
  const drafts = () => context().noteDrafts;
  const valid = (run = generation) =>
    run === generation && scope === context().state.recordScope && current();
  function sameRecord(value, expected = scope) {
    if (value?.recordScope === expected) return;
    const error = new Error('연결된 기록이 바뀌었어요. 다시 열어주세요.');
    error.code = 'RECORD_CHANGED';
    throw error;
  }
  function dispose() {
    generation++;
    data = null;
    query = '';
    scope = null;
    editing = null;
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
  function renderEditor() {
    if (!editing || !valid()) return;
    show(tools.renderNotebookEditor(context(), editing.card, drafts()?.get(editing.card.id)), {
      kind: 'notebook-edit',
      cardId: editing.card.id,
    });
  }
  async function edit(cardId, search) {
    if (typeof cardId !== 'string' || !/^[a-z0-9-]+$/.test(cardId))
      throw new Error('메모할 카드를 다시 골라주세요.');
    const run = ++generation,
      requestedScope = context().state.recordScope;
    const card = await api('/explore/cards/' + encodeURIComponent(cardId));
    if (run !== generation || requestedScope !== context().state.recordScope) return;
    sameRecord(card, requestedScope);
    if (card.owned !== true || card.id !== cardId || !card.journal)
      throw new Error('모은 카드의 메모만 수정할 수 있어요.');
    scope = requestedScope;
    if (search !== undefined) query = String(search).trim().slice(0, 120);
    const draft = drafts()?.get(cardId);
    if (
      draft &&
      draft.baseRevision !== card.journal.revision &&
      draft.baseNote !== card.journal.note
    )
      draft.conflict = true;
    else if (draft) draft.baseRevision = card.journal.revision;
    editing = { card };
    // renderEditor cannot require the new modal kind before show() updates history.
    show(tools.renderNotebookEditor(context(), card, draft), { kind: 'notebook-edit', cardId });
  }
  function input(text) {
    if (!editing || !valid()) return { count: 0, dirty: false };
    const { card } = editing;
    const value = String(text);
    if (value === card.journal.note) drafts()?.delete(card.id);
    else
      drafts()?.set(card.id, {
        baseNote: card.journal.note,
        baseRevision: card.journal.revision,
        ...drafts()?.get(card.id),
        text: value,
      });
    return { count: [...value].length, dirty: value !== card.journal.note };
  }
  async function save() {
    if (!editing || !valid()) return false;
    const card = editing.card,
      draft = drafts()?.get(card.id);
    const text = draft?.text ?? card.journal.note;
    if (draft?.conflict) throw new Error('최신 메모를 확인한 뒤 저장할 내용을 정해주세요.');
    if ([...text].length > 600) throw new Error('메모는 600자까지 저장할 수 있어요.');
    const run = generation;
    try {
      const journal = await api('/explore/cards/' + encodeURIComponent(card.id) + '/journal', {
        note: text,
        revision: draft?.baseRevision ?? card.journal.revision,
        expectedRecordScope: scope,
      });
      if (!valid(run)) return false;
      sameRecord(journal);
      const latestDraft = drafts()?.get(card.id);
      if (latestDraft?.text === text) drafts()?.delete(card.id);
      else if (latestDraft) {
        latestDraft.baseRevision = journal.revision;
        latestDraft.baseNote = journal.note;
      }
      editing.card = { ...card, journal };
      if (drafts()?.has(card.id)) renderEditor();
      else await open(query);
      notify('메모를 저장했어요.');
      return true;
    } catch (error) {
      if (!valid(run)) return false;
      if (error.code !== 'JOURNAL_CHANGED') throw error;
      const next = await api('/explore/cards/' + encodeURIComponent(card.id));
      if (!valid(run)) return false;
      sameRecord(next);
      if (next.owned !== true || !next.journal)
        throw new Error('현재 연결된 기록을 다시 확인해주세요.');
      const currentDraft = drafts()?.get(card.id) ?? {
        text,
        baseRevision: card.journal.revision,
        baseNote: card.journal.note,
      };
      currentDraft.conflict = true;
      drafts()?.set(card.id, currentDraft);
      editing.card = next;
      renderEditor();
      notify(error.message, true);
      return false;
    }
  }
  async function cancelEdit() {
    if (!editing || !valid()) return;
    await open(query);
  }
  async function discardEdit() {
    if (!editing || !valid()) return;
    drafts()?.delete(editing.card.id);
    await open(query);
  }
  function acceptLatest() {
    if (!editing || !valid()) return;
    const draft = drafts()?.get(editing.card.id);
    if (!draft) return;
    draft.baseRevision = editing.card.journal.revision;
    draft.baseNote = editing.card.journal.note;
    draft.conflict = false;
    renderEditor();
  }
  return { open, edit, input, save, cancelEdit, discardEdit, acceptLatest, download, dispose };
}
