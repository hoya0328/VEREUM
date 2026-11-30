import { cardImage } from './island-world.js';

export function renderConnections(ctx, data) {
  if (
    !data ||
    typeof data.sourceId !== 'string' ||
    !/^[a-z0-9-]+$/.test(data.sourceId) ||
    !Array.isArray(data.related)
  )
    return '';
  const { esc } = ctx;
  const region = ctx.state.regions.find((item) => item.id === data.regionId);
  const related = data.related.filter(
    (card) =>
      typeof card.id === 'string' && /^[a-z0-9-]+$/.test(card.id) && card.id !== data.sourceId,
  );
  return `<section class="knowledge-connections" aria-labelledby="knowledge-connections-title"><div class="section-top"><h3 id="knowledge-connections-title">함께 알아두면 좋은 말</h3></div>${
    related.length
      ? `<p class="kc-intro">이미 모은 카드 중 함께 읽어볼 만한 말을 골랐어요.</p><div class="kc-card-list">${related
          .map(
            (card) =>
              `<article class="kc-card"><img src="${esc(cardImage(card))}" alt="" loading="lazy"><div><h4>${esc(card.title)}</h4><p>${esc(card.summary ?? '')}</p><div class="kc-card-actions"><button class="button secondary" data-action="explore-card" data-card="${esc(card.id)}">카드 읽기</button><button class="button secondary" data-action="compare-with" data-card="${esc(data.sourceId)}" data-other="${esc(card.id)}">나란히 읽기</button></div></div></article>`,
          )
          .join('')}</div><p class="kc-editorial-note">함께 읽기 위한 편집 제안이에요.</p>`
      : `<div class="kc-empty"><p>지금은 함께 읽을 카드가 없어요.</p><p class="small muted">나의 도감을 살펴보거나 ${esc(region?.domain ?? '이 분야')}의 섬을 더 탐험해보세요.</p>${region ? `<button class="button secondary" data-action="map-region" data-region="${esc(region.id)}">이 분야 탐험하기</button>` : ''}</div>`
  }</section>`;
}
