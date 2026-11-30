import { gradeLabel } from './adventure-ui.js';
export const COLLECTION_PAGE_SIZE = 24;
const collectionTitleOrder = new Intl.Collator('ko-KR', { numeric: true });

export function collectionPage(
  collection,
  {
    filter = 'all',
    gradeFilter = 'all',
    ownershipFilter = 'all',
    collectionSearch = '',
    collectionPage = 0,
    collectionSort = 'recent',
  } = {},
) {
  const query = collectionSearch.trim().normalize('NFC').toLocaleLowerCase('ko-KR');
  const matches = collection.filter(
    (card) =>
      (filter === 'all' || card.regionId === filter) &&
      (ownershipFilter === 'all' ||
        (ownershipFilter === 'saved'
          ? card.owned && card.saved
          : ownershipFilter === 'noted'
            ? card.owned && card.noted
            : ownershipFilter === 'owned'
              ? card.owned
              : !card.owned)) &&
      (gradeFilter === 'all' ||
        (gradeFilter === 'owned' && card.owned) ||
        (gradeFilter === 'missing' && !card.owned) ||
        card.difficulty === gradeFilter) &&
      (!query ||
        `${card.title} ${card.owned ? (card.searchText ?? '') : ''}`
          .normalize('NFC')
          .toLocaleLowerCase('ko-KR')
          .includes(query)),
  );
  matches.sort(
    (a, b) =>
      Number(Boolean(b.owned)) - Number(Boolean(a.owned)) ||
      (collectionSort === 'name'
        ? collectionTitleOrder.compare(String(a.title ?? ''), String(b.title ?? ''))
        : 0) ||
      (Number(b.acquiredAt) || 0) - (Number(a.acquiredAt) || 0),
  );
  const pages = Math.max(1, Math.ceil(matches.length / COLLECTION_PAGE_SIZE));
  const page = Math.max(
    0,
    Math.min(pages - 1, Number.isSafeInteger(collectionPage) ? collectionPage : 0),
  );
  return {
    total: matches.length,
    page,
    pages,
    items: matches.slice(page * COLLECTION_PAGE_SIZE, (page + 1) * COLLECTION_PAGE_SIZE),
  };
}

export function renderCollection(ctx, collectible) {
  const s = ctx.state,
    archive = s.archiveCards ?? [],
    archived = ctx.collectionScope === 'archive' && archive.length > 0,
    result = collectionPage(archived ? archive : s.collection, ctx);
  const sort = ctx.collectionSort === 'name' ? 'name' : 'recent';
  const sortLabel = sort === 'name' ? '이름순' : '최근 모은 순';
  const nextSort = sort === 'name' ? 'recent' : 'name';
  const nextSortLabel = sort === 'name' ? '최근 모은 순' : '이름순';
  const owned = s.collection.filter((card) => card.owned).length;
  const regions = [['all', '모든 분야'], ...s.regions.map(({ id, domain }) => [id, domain])];
  const grades = [['all', '전체'], ...s.difficulties.map(({ id, label }) => [id, label])];
  const applied = [
    regions.find(([id]) => id !== 'all' && id === ctx.filter)?.[1],
    grades.find(([id]) => id !== 'all' && id === ctx.gradeFilter)?.[1],
    [
      ['owned', '보유'],
      ['missing', '미수집'],
      ['saved', '저장한 카드'],
      ['noted', '메모한 카드'],
    ].find(([id]) => id === ctx.ownershipFilter)?.[1],
  ]
    .filter(Boolean)
    .join(' · ');
  const options = (items, selected, action) =>
    items
      .map(([id, name]) => {
        const pressed = selected === id;
        return `<button class="filter ${pressed ? 'selected' : ''}" aria-pressed="${pressed}" data-action="${action}" data-filter="${ctx.esc(id)}">${ctx.esc(name)}</button>`;
      })
      .join('');
  const renderCard = (card) =>
    `<button class="card-button" data-action="explore-card" data-card="${ctx.esc(card.id)}" aria-label="${gradeLabel(card.difficulty)} ${ctx.esc(card.title)} ${card.owned ? '보유 카드' : '미수집 카드'}">${collectible(ctx, card, { missing: !card.owned })}${card.owned && card.noted ? '<span class="collection-note-mark">나의 메모</span>' : ''}</button>`;
  return `<header class="collection-heading"><h1 tabindex="-1">도감</h1><p><strong>${owned}</strong> / ${s.collection.length}장 수집</p></header>
  <div class="filters collection-ownership" role="group" aria-label="카드 보유 여부">${options(
    [
      ['all', '전체'],
      ['owned', '모은 카드'],
      ['missing', '미수집'],
    ],
    ctx.ownershipFilter ?? 'all',
    'ownership-filter',
  )}</div>
  <form class="collection-tools" data-collection-search role="search">
    <input aria-label="단어, 뜻, 내 메모 찾기" name="query" type="search" maxlength="80" value="${ctx.esc(ctx.collectionDraft ?? ctx.collectionSearch ?? '')}" placeholder="단어·뜻·내 메모 찾기">
    <button class="button secondary" type="submit">찾기</button>
  </form>
  <details class="collection-filters">
    <summary>도감 도구<span>${applied ? ctx.esc(applied) : '분야 · 난도 · 노트'}</span></summary>
    <div class="library-shortcuts"><button data-action="notebook-open">${ctx.icon?.('notebook') ?? ''}나의 지식 노트</button>${s.trails?.length ? `<button class="collection-trail-link" data-action="trails-open">${ctx.icon?.('islands') ?? ''}지식 여정</button>` : ''}<button data-action="qa-curation-open">${ctx.icon?.('cards') ?? ''}나의 취향 3장</button></div>
    ${
      archive.length
        ? `<div class="filters collection-scope" role="group" aria-label="도감 선택">${options(
            [
              ['current', '지금의 탐험'],
              ['archive', `이전 탐험 ${archive.length}장`],
            ],
            archived ? 'archive' : 'current',
            'collection-scope',
          )}</div>`
        : ''
    }
    <div class="collection-quick-filters"><button class="collection-saved-toggle" data-action="ownership-filter" data-filter="${ctx.ownershipFilter === 'saved' ? 'all' : 'saved'}" aria-pressed="${ctx.ownershipFilter === 'saved'}">${ctx.icon?.('bookmark') ?? ''}<span>저장한 카드</span><strong>${(archived ? archive : s.collection).filter((card) => card.owned && card.saved).length}</strong></button><button class="collection-saved-toggle" data-action="ownership-filter" data-filter="${ctx.ownershipFilter === 'noted' ? 'all' : 'noted'}" aria-pressed="${ctx.ownershipFilter === 'noted'}">${ctx.icon?.('notebook') ?? ''}<span>메모한 카드</span><strong>${(archived ? archive : s.collection).filter((card) => card.owned && card.noted).length}</strong></button></div>
  ${archived ? '<p class="small muted">이전 탐험에서 모은 카드예요. 현재 섬의 수집 진도와 별도로 보관해요.</p>' : `<div class="collection-progress" aria-label="섬별 수집 진도">${s.regions.map((r) => `<button data-action="map-region" data-region="${ctx.esc(r.id)}"><span>${ctx.esc(r.short)}</span><strong>${r.owned}/${r.total}</strong><progress max="${Math.max(1, r.total)}" value="${r.owned}" aria-label="${ctx.esc(r.name)} ${r.total}장 중 ${r.owned}장 수집"></progress></button>`).join('')}</div>`}
    <div class="filters" role="group" aria-label="카드 분야">${options(regions, ctx.filter, 'filter')}</div>
    <div class="filters" role="group" aria-label="카드 난도">${options(grades, ctx.gradeFilter, 'grade-filter')}</div>
    <button class="text-button" data-action="collection-clear" data-reset-filters="true">검색과 필터 초기화</button>
  </details>
  <div class="collection-result-line library-order-line"><p id="collection-results" class="small muted" role="status" tabindex="-1">${result.total}장 중 ${result.total ? result.page * COLLECTION_PAGE_SIZE + 1 : 0}~${Math.min(result.total, (result.page + 1) * COLLECTION_PAGE_SIZE)}장<span class="library-order-hint">모은 카드 먼저<span class="sr-only">, ${sortLabel}</span></span></p><button class="library-order-toggle" data-action="collection-sort" data-sort="${nextSort}" aria-label="현재 ${sortLabel}. ${nextSortLabel}으로 바꾸기. 두 순서 모두 모은 카드가 먼저 표시돼요."><span>${sortLabel}</span><span class="library-order-icon" aria-hidden="true">↕</span></button>${ctx.collectionSearch ? '<button class="text-button" data-action="collection-clear">검색 지우기</button>' : ''}</div>
  <div class="collectible-grid">${result.items.map(renderCard).join('')}</div>
  ${!result.total ? '<section class="empty"><h2>이 조건의 카드가 아직 없어요</h2><button class="button secondary" data-action="collection-clear" data-reset-filters="true">검색과 필터 초기화</button></section>' : ''}
  ${result.pages > 1 ? `<nav class="collection-pages" aria-label="카드 도감 페이지"><button class="button secondary" data-action="collection-page" data-page="${result.page - 1}" ${result.page === 0 ? 'disabled' : ''}>이전</button><span aria-live="polite">${result.page + 1} / ${result.pages}</span><button class="button secondary" data-action="collection-page" data-page="${result.page + 1}" ${result.page >= result.pages - 1 ? 'disabled' : ''}>다음</button></nav>` : ''}
  ${s.legacyCards.length ? `<section class="recovery-board"><h2>이전 탐험의 도감도 그대로</h2><p class="small muted">기존 개념 카드·등급·포인트·소유품을 보존했어요.</p><div class="legacy-card-list">${s.legacyCards.map((card) => `<button class="button secondary small-button" data-action="legacy-card" data-card="${card.id}">${ctx.esc(card.title)} · ${gradeLabel(card.grade)}</button>`).join('')}</div></section>` : ''}`;
}
