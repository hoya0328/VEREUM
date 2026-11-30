import * as qaTools from './qa-tools.js';
import { downloadPostcard } from './card-tools.js';

export function createQaTools({
  api,
  context,
  show,
  current,
  notify,
  applyDifficulty,
  tools = qaTools,
  download = downloadPostcard,
}) {
  let generation = 0,
    kind = '',
    scope = '',
    meta = null,
    selected = [],
    trail = null,
    page = 0;
  let answers = [],
    index = 0,
    pending = null,
    result = null,
    previewUrl = '',
    errorMessage = '',
    copyGeneration = 0;
  const valid = (run = generation) =>
    run === generation && scope === context().state.recordScope && current(kind);
  function clearImage() {
    pending?.abort();
    pending = null;
    result = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    errorMessage = '';
  }
  function dispose() {
    generation++;
    copyGeneration++;
    clearImage();
    kind = scope = '';
    meta = trail = null;
    selected = [];
    answers = [];
    index = page = 0;
  }
  function render(options = {}) {
    if (scope !== context().state.recordScope) return;
    const html =
      kind === 'difficulty-taster'
        ? tools.renderDifficultyTaster(context(), { index, answers })
        : kind === 'definition-copy'
          ? tools.renderDefinitionCopy(context(), meta.cardId)
          : tools.renderKnowledgeSheet(context(), {
              kind,
              selected,
              trail,
              busy: Boolean(pending),
              previewUrl,
              error: errorMessage,
              page,
              ...options,
            });
    show(html, meta);
  }
  function open(next) {
    dispose();
    if (
      !['difficulty-taster', 'curation', 'trail-postcard', 'definition-copy'].includes(next?.kind)
    )
      return;
    kind = next.kind;
    scope = context().state.recordScope;
    meta = { kind };
    if (kind === 'trail-postcard') {
      trail = (context().state.trails ?? []).find((item) => item.id === next.trailId);
      if (
        !trail ||
        trail.status !== 'complete' ||
        trail.cards?.length !== 6 ||
        trail.cards.some((card) => card.owned !== true)
      ) {
        dispose();
        throw new Error('여섯 장을 모두 모은 여정으로 만들 수 있어요.');
      }
      selected = trail.cards.map((card) => card.id);
      meta.trailId = trail.id;
    }
    if (kind === 'definition-copy') meta.cardId = next.cardId;
    render();
  }
  async function generate() {
    if (!valid() || pending || !['curation', 'trail-postcard'].includes(kind)) return;
    const required = kind === 'curation' ? 3 : 6;
    if (selected.length !== required) throw new Error(`카드 ${required}장을 골라주세요.`);
    clearImage();
    const run = generation,
      controller = new AbortController();
    pending = controller;
    render();
    try {
      const cards = await Promise.all(
        selected.map(async (id) => {
          const card = await api('/explore/cards/' + encodeURIComponent(id));
          if (card.owned !== true || card.id !== id || card.recordScope !== scope)
            throw new Error('현재 모은 카드인지 다시 확인해주세요.');
          return card;
        }),
      );
      if (!valid(run) || controller.signal.aborted) return;
      const next = await tools.createKnowledgeSheet(cards, {
        title: trail?.title ?? '나의 취향 세 장',
        signal: controller.signal,
      });
      if (!valid(run) || controller.signal.aborted) return;
      result = next;
      previewUrl = URL.createObjectURL(next.blob);
    } catch (error) {
      if (valid(run) && !controller.signal.aborted)
        errorMessage = error.message || '이미지를 만들지 못했어요.';
    } finally {
      if (pending === controller) {
        pending = null;
        if (valid(run)) render();
      }
    }
  }
  function copyDefinition(cardId) {
    const requestedScope = context().state.recordScope,
      run = generation,
      copy = ++copyGeneration;
    const text = tools.definitionForCopy(context().state, cardId);
    const fallback = () => {
      if (
        run === generation &&
        copy === copyGeneration &&
        requestedScope === context().state.recordScope
      )
        open({ kind: 'definition-copy', cardId });
    };
    const clipboard = globalThis.navigator?.clipboard;
    if (typeof clipboard?.writeText !== 'function') {
      fallback();
      return Promise.resolve();
    }
    let writing;
    try {
      writing = clipboard.writeText(text);
    } catch {
      fallback();
      return Promise.resolve();
    }
    return Promise.resolve(writing).then(() => {
      if (
        run === generation &&
        copy === copyGeneration &&
        requestedScope === context().state.recordScope
      )
        notify('카드의 뜻 한 줄을 복사했어요.');
    }, fallback);
  }
  async function action(action, dataset = {}) {
    if (action === 'qa-definition-copy') {
      await copyDefinition(dataset.card);
      return true;
    }
    if (
      ![
        'qa-taster-answer',
        'qa-taster-next',
        'qa-taster-restart',
        'qa-taster-apply',
        'qa-curation-toggle',
        'qa-curation-page',
        'qa-image-generate',
        'qa-image-download',
      ].includes(action)
    )
      return false;
    if (!valid()) return true;
    if (action.startsWith('qa-taster-') && kind !== 'difficulty-taster') return true;
    if (action === 'qa-taster-answer') {
      const choice = Number(dataset.choice),
        example = tools.difficultyExamples[index];
      if (
        example &&
        !Number.isInteger(answers[index]) &&
        Number.isInteger(choice) &&
        choice >= 0 &&
        choice < example.choices.length
      ) {
        answers[index] = choice;
        render();
      }
    } else if (action === 'qa-taster-next') {
      if (index < tools.difficultyExamples.length && Number.isInteger(answers[index])) {
        index++;
        render();
      }
    } else if (action === 'qa-taster-restart') {
      answers = [];
      index = 0;
      render();
    } else if (action === 'qa-taster-apply') {
      if (
        index === tools.difficultyExamples.length &&
        dataset.grade === tools.recommendedGrade(answers)
      )
        await applyDifficulty?.(dataset.grade);
    } else if (action === 'qa-curation-toggle' && kind === 'curation' && !pending) {
      const id = dataset.card;
      if (!tools.ownedSheetCandidates(context().state).some((card) => card.id === id)) return true;
      clearImage();
      if (selected.includes(id)) selected = selected.filter((card) => card !== id);
      else if (selected.length < 3) selected.push(id);
      else {
        notify('세 장까지 고를 수 있어요. 먼저 고른 카드를 눌러 빼보세요.');
        return true;
      }
      render();
    } else if (action === 'qa-curation-page' && kind === 'curation' && !pending) {
      const next = Number(dataset.page),
        pages = Math.max(1, Math.ceil(tools.ownedSheetCandidates(context().state).length / 6));
      if (Number.isSafeInteger(next) && next >= 0 && next < pages) {
        page = next;
        render();
      }
    } else if (action === 'qa-image-generate') await generate();
    else if (
      action === 'qa-image-download' &&
      result &&
      !pending &&
      ['curation', 'trail-postcard'].includes(kind)
    ) {
      download(result);
      notify('이미지 저장을 요청했어요.');
    }
    return true;
  }
  return { open, action, copyDefinition, dispose };
}
