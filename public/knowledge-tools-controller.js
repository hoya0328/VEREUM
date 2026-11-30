import * as cardTools from './card-tools.js';

// Only IDs enter navigation history; owned content and image blobs stay in memory.
export function createKnowledgeTools({ api, context, show, current, notify, tools = cardTools }) {
  let generation = 0,
    pending = null,
    result = null,
    previewUrl = '',
    card = null;
  function dispose() {
    generation++;
    pending?.abort();
    pending = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    result = card = null;
  }
  async function owned(id) {
    const value = await api('/explore/cards/' + encodeURIComponent(id));
    if (!value.owned) throw new Error('모은 카드로만 이 기능을 사용할 수 있어요.');
    return value;
  }
  const validScope = (scope) => context().state.recordScope === scope;
  function postcard(options = {}) {
    show(
      tools.renderPostcard(context(), card, {
        ready: Boolean(result),
        canShare: Boolean(result && tools.postcardShareSupported(result)),
        previewUrl,
        ...options,
      }),
      { kind: 'postcard', cardId: card.id },
    );
  }
  async function open(meta) {
    dispose();
    const run = generation,
      scope = context().state.recordScope;
    const left = await owned(meta.cardId);
    if (run !== generation || !validScope(scope)) return;
    if (meta.kind === 'compare-picker') {
      const query = typeof meta.query === 'string' ? meta.query.slice(0, 80) : '';
      show(tools.renderComparePicker(context(), left, query), {
        kind: meta.kind,
        cardId: left.id,
        query,
      });
    } else if (meta.kind === 'card-comparison') {
      const right = await owned(meta.otherId);
      if (run !== generation || !validScope(scope)) return;
      show(tools.renderCardComparison(context(), left, right), {
        kind: meta.kind,
        cardId: left.id,
        otherId: right.id,
      });
    } else if (meta.kind === 'postcard') {
      card = left;
      postcard();
    }
  }
  async function generate() {
    if (!card || pending || !current('postcard', card.id)) return;
    const run = generation,
      scope = context().state.recordScope;
    const controller = new AbortController();
    pending = controller;
    const regionLabel =
      context().state.regions.find(({ id }) => id === card.regionId)?.domain ?? '지식 카드';
    postcard({ busy: true, status: '일러스트와 글을 한 장에 담고 있어요.' });
    try {
      const next = await tools.createPostcard(card, { regionLabel, signal: controller.signal });
      if (
        controller.signal.aborted ||
        run !== generation ||
        !validScope(scope) ||
        !current('postcard', card.id)
      )
        return;
      result = next;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(next.blob);
      postcard({ status: '엽서가 완성됐어요. 저장하거나 공유해보세요.' });
    } catch (error) {
      if (
        !controller.signal.aborted &&
        run === generation &&
        validScope(scope) &&
        current('postcard', card?.id)
      )
        postcard({ error: error.message || '엽서를 만들지 못했어요. 다시 시도해주세요.' });
    } finally {
      if (pending === controller) pending = null;
    }
  }
  function download() {
    if (!card || !result || !current('postcard', card.id)) return false;
    tools.downloadPostcard(result);
    notify('이미지 저장을 요청했어요. 브라우저의 다운로드를 확인해주세요.');
    return true;
  }
  async function share() {
    if (!card || !result || !current('postcard', card.id)) return;
    const run = generation,
      scope = context().state.recordScope,
      cardId = card.id;
    // Call directly from the click handler, before any asynchronous work.
    try {
      await tools.sharePostcard(result);
    } catch (error) {
      if (
        error.name !== 'AbortError' &&
        run === generation &&
        validScope(scope) &&
        current('postcard', cardId)
      )
        postcard({
          error: '이 브라우저에서는 공유를 마치지 못했어요. 이미지 저장을 이용해주세요.',
        });
    }
  }
  return { open, generate, download, share, dispose };
}
