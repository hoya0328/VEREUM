import { badge } from './adventure-ui.js';
import { cardImage } from './island-world.js';

const trailsFor = (ctx) => (Array.isArray(ctx.state.trails) ? ctx.state.trails : []);
const regionFor = (ctx, trail) => ctx.state.regions.find((r) => r.id === trail.regionId);
const gradeName = (grade) => ({ bronze: '브론즈', silver: '실버', gold: '골드' })[grade] ?? '';

function progress(ctx, trail) {
  return `<span class="trail-progress" role="img" aria-label="${ctx.esc(trail.title)}, ${trail.total}장 중 ${trail.completed}장 수집"><span class="trail-progress-dots" aria-hidden="true">${Array.from({ length: trail.total }, (_, index) => `<i class="${index < trail.completed ? 'is-filled' : ''}"></i>`).join('')}</span><span>${trail.completed}/${trail.total}</span></span>`;
}

function trailTile(ctx, trail) {
  const region = regionFor(ctx, trail);
  return `<button class="trail-tile trail-${ctx.esc(trail.regionId)} ${trail.status === 'complete' ? 'is-complete' : ''}" data-action="trail-open" data-trail="${ctx.esc(trail.id)}"><img class="trail-tile-landscape" src="/assets/illustrated/${ctx.esc(trail.regionId)}-chapter.webp" alt="" loading="lazy"><span class="trail-tile-copy"><span class="trail-domain">${ctx.esc(region?.domain ?? '')}${trail.status === 'complete' ? ' · 수집 완료' : ''}</span><strong>${ctx.esc(trail.title)}</strong><span class="trail-description">${ctx.esc(trail.description)}</span>${progress(ctx, trail)}</span><span class="trail-tile-arrow" aria-hidden="true">${ctx.icon(trail.status === 'complete' ? 'check' : 'arrow')}</span></button>`;
}

export function renderTrailLibrary(ctx) {
  const trails = trailsFor(ctx);
  if (!trails.length) return '';
  return `<section class="knowledge-trails" aria-labelledby="trail-library-title"><div class="section-top"><h2 id="trail-library-title">지식 여정</h2><span class="small muted">${trails.filter((trail) => trail.status === 'complete').length}/${trails.length}개 수집 완료</span></div><p class="trail-intro">궁금한 주제의 카드 여섯 장을 모아보세요.</p><div class="trail-library-grid">${trails.map((trail) => trailTile(ctx, trail)).join('')}</div></section>`;
}

export function renderTrailHome(ctx) {
  const trails = trailsFor(ctx);
  if (!trails.length) return '';
  const ongoing = trails
    .filter((trail) => trail.status === 'in-progress')
    .sort((a, b) => b.completed / b.total - a.completed / a.total);
  const trail =
    trails.find((item) => item.id === ctx.state.trailPreference) ??
    ongoing[0] ??
    trails.find(
      (item) => item.status !== 'complete' && item.regionId === ctx.state.player.preferredRegion,
    ) ??
    trails.find((item) => item.status !== 'complete') ??
    trails[0];
  return `<section class="knowledge-trails trail-home" aria-labelledby="trail-home-title"><div class="section-top"><h2 id="trail-home-title">${trail.id === ctx.state.trailPreference ? '나의 지식 여정' : trail.status === 'complete' ? '완성한 지식 여정' : '이어서 모아볼까요?'}</h2><button class="text-button" data-action="trails-open">모든 여정</button></div>${trailTile(ctx, trail)}</section>`;
}

export function renderTrailDetail(ctx, trailId) {
  const trail = trailsFor(ctx).find((item) => item.id === trailId);
  if (!trail)
    return '<section class="trail-empty"><h2>여정을 불러오지 못했어요</h2><p>도감에서 다른 여정을 선택해보세요.</p><button class="button secondary" data-action="nav" data-view="cards">도감으로</button></section>';
  const region = regionFor(ctx, trail);
  const selected = trail.id === ctx.state.trailPreference;
  return `<article class="trail-detail trail-${ctx.esc(trail.regionId)}"><header class="trail-detail-heading"><img src="/assets/illustrated/${ctx.esc(trail.regionId)}-chapter.webp" alt="" loading="lazy"><span class="trail-domain">${ctx.esc(region?.domain ?? '')}</span><h2>${ctx.esc(trail.title)}</h2><p>${ctx.esc(trail.description)}</p>${progress(ctx, trail)}<div class="trail-preference-controls"><button class="button secondary" data-action="trail-select" data-trail="${selected ? '' : ctx.esc(trail.id)}" aria-pressed="${selected}">${selected ? '나의 여정에서 해제' : '나의 여정으로 정하기'}</button><p class="small muted">${selected ? '홈에서 이 여정을 먼저 보여드려요.' : '홈에서 이어서 모을 여정으로 둘 수 있어요.'}</p></div></header><section class="trail-collection" aria-label="여정의 카드"><h3>${trail.status === 'complete' ? '이 주제의 카드 6장을 모았어요' : '탐험하며 한 장씩 발견해요'}</h3><p class="small muted">${trail.status === 'complete' ? '수집 완료는 이 여정의 카드를 모두 모았다는 뜻이에요.' : '미수집 카드의 이름과 그림은 맞힌 뒤 공개돼요.'}</p><ol class="trail-card-list">${trail.cards
    .map((card) =>
      card.owned
        ? `<li><button class="trail-owned-card" data-action="explore-card" data-card="${ctx.esc(card.id)}"><img src="${ctx.esc(cardImage(card))}" alt="" loading="lazy"><span><strong>${ctx.esc(card.title)}</strong><span>${ctx.esc(card.summary ?? '')}</span>${badge(card.difficulty)}</span>${ctx.icon('arrow')}</button></li>`
        : `<li class="trail-hidden-card"><span class="trail-hidden-art" aria-hidden="true">?</span><span><strong>아직 만나지 않은 카드</strong>${badge(card.difficulty)}</span></li>`,
    )
    .join(
      '',
    )}</ol></section>${trail.next ? `<section class="trail-next"><h3>다음 발견을 찾아서</h3><p>${ctx.esc(region?.name ?? '섬')}의 ${gradeName(trail.next.difficulty)} 물음표에서 다음 카드를 찾아보세요.</p><button class="button primary" data-action="trail-map" data-region="${ctx.esc(trail.next.regionId)}" data-difficulty="${ctx.esc(trail.next.difficulty)}">${ctx.esc(region?.short ?? '섬')} 탐험하기</button><p class="small muted">문제는 난도 안에서 랜덤으로 만나요. 여정의 카드가 바로 나오는 것은 아니에요.</p></section>` : `<section class="trail-completion"><span aria-hidden="true">${ctx.icon('check')}</span><h3>이 여정의 카드를 모두 모았어요</h3><p>궁금할 때마다 다시 꺼내 읽어보세요.</p>${trail.status === 'complete' && trail.cards.length === 6 && trail.cards.every((card) => card.owned === true) ? `<button class="button primary" data-action="qa-trail-postcard" data-trail="${ctx.esc(trail.id)}">여섯 장을 엽서로 간직하기</button>` : ''}<button class="button secondary" data-action="nav" data-view="cards">다른 여정 보기</button></section>`}</article>`;
}
