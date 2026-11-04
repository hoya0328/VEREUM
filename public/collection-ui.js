import { gradeLabel } from './adventure-ui.js';
export const COLLECTION_PAGE_SIZE = 24;

export function collectionPage(
  collection,
  { filter = 'all', gradeFilter = 'all', collectionSearch = '', collectionPage = 0 } = {},
) {
  const query = collectionSearch.trim().toLocaleLowerCase('ko-KR');
  const matches = collection.filter(
    (card) =>
      (filter === 'all' || card.regionId === filter) &&
      (gradeFilter === 'all' ||
        (gradeFilter === 'owned' && card.owned) ||
        (gradeFilter === 'missing' && !card.owned) ||
        card.difficulty === gradeFilter) &&
      (!query || card.title.toLocaleLowerCase('ko-KR').includes(query)),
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
    result = collectionPage(s.collection, ctx),
    archive = s.archiveCards ?? [];
  const owned = s.collection.filter((card) => card.owned).length;
  const renderCard = (card) =>
    `<button class="card-button" data-action="explore-card" data-card="${card.id}" aria-label="${gradeLabel(card.difficulty)} ${ctx.esc(card.title)} ${card.owned ? '보유 카드' : '미수집 카드'}">${collectible(ctx, card, { missing: !card.owned })}</button>`;
  return `${ctx.heading('나의 발견 기록', '한 문제, 한 장의 발견.', '정답으로 모은 카드가 차곡차곡 남아요. 카드 뒷면에서 배운 내용을 다시 읽어요.')}
  <div class="collection-summary"><div><strong>${owned}<small> / ${s.collection.length}</small></strong><span>이번 탐험 카드</span></div><div><strong>${archive.length + s.legacyCards.length}</strong><span>보존된 이전 카드</span></div><button class="button secondary" data-action="nav" data-view="islands">물음표에서 카드 찾기 →</button></div>
  <div class="filters" role="group" aria-label="카드 분야">${[['all', '모든 분야'], ...s.regions.map((region) => [region.id, region.domain])].map(([id, name]) => `<button class="filter ${ctx.filter === id ? 'selected' : ''}" aria-pressed="${ctx.filter === id}" data-action="filter" data-filter="${id}">${name}</button>`).join('')}</div>
  <div class="filters" role="group" aria-label="카드 난도와 보유">${[['all', '전체'], ['owned', '보유'], ['missing', '미수집'], ...s.difficulties.map((d) => [d.id, d.label])].map(([id, name]) => `<button class="filter ${ctx.gradeFilter === id ? 'selected' : ''}" aria-pressed="${ctx.gradeFilter === id}" data-action="grade-filter" data-filter="${id}">${name}</button>`).join('')}</div>
  <form class="collection-tools" data-collection-search role="search"><label>카드 이름 찾기<input name="query" type="search" maxlength="80" value="${ctx.esc(ctx.collectionSearch ?? '')}" placeholder="궁금한 개념을 찾아보세요"></label><button class="button secondary" type="submit">찾기</button>${ctx.collectionSearch ? '<button class="text-button" type="button" data-action="collection-clear">검색 지우기</button>' : ''}</form>
  <p id="collection-results" class="small muted" role="status" tabindex="-1">${result.total}장 중 ${result.total ? result.page * COLLECTION_PAGE_SIZE + 1 : 0}~${Math.min(result.total, (result.page + 1) * COLLECTION_PAGE_SIZE)}장</p>
  <div class="collectible-grid">${result.items.map(renderCard).join('')}</div>
  ${!result.total ? '<section class="empty"><h2>이 조건의 카드가 아직 없어요</h2><button class="button secondary" data-action="collection-clear" data-reset-filters="true">검색과 필터 초기화</button></section>' : ''}
  <nav class="collection-pages" aria-label="카드 도감 페이지"><button class="button secondary" data-action="collection-page" data-page="${result.page - 1}" ${result.page === 0 ? 'disabled' : ''}>이전</button><span aria-live="polite">${result.page + 1} / ${result.pages}</span><button class="button secondary" data-action="collection-page" data-page="${result.page + 1}" ${result.page >= result.pages - 1 ? 'disabled' : ''}>다음</button></nav>
  ${archive.length ? `<section class="recovery-board"><h2>처음 모았던 체험 카드</h2><p class="small muted">이전 탐험의 카드와 보상을 그대로 보관했어요. 새 섬의 수집 진도와 별도로 남아요.</p><div class="collectible-grid">${archive.map(renderCard).join('')}</div></section>` : ''}
  ${s.legacyCards.length ? `<section class="recovery-board"><h2>이전 탐험의 도감도 그대로</h2><p class="small muted">기존 개념 카드·등급·포인트·소유품을 보존했어요.</p><div class="legacy-card-list">${s.legacyCards.map((card) => `<button class="button secondary small-button" data-action="legacy-card" data-card="${card.id}">${ctx.esc(card.title)} · ${gradeLabel(card.grade)}</button>`).join('')}</div></section>` : ''}`;
}
