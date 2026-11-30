import { badge } from './adventure-ui.js';
import { cardImage, islandWorlds, worldImage } from './island-world.js';
import { learningScreen } from './learning-screen.js';
import { retryStatus, islandProgress } from './experience-state.js';
import { renderCollection } from './collection-ui.js';
import { cardReader } from './personal-library.js';
const reg = (ctx, id) => ctx.state.regions.find((r) => r.id === id);
export function collectible(ctx, c, { large = false, missing = false } = {}) {
  const image = missing ? '/assets/illustrated/card-back.webp' : cardImage(c);
  return `<div class="collectible grade-${c.difficulty} ${large ? 'large-card' : ''} ${missing ? 'sealed-card' : ''}"><div class="collectible-top"><span>VEREUM</span>${!missing && c.number != null ? `<span>No.${String(c.number).padStart(3, '0')}</span>` : ''}</div><div class="collectible-art"><img class="unique-card-art" src="${ctx.esc(image ?? '/assets/illustrated/card-back.webp')}" alt="${missing ? '아직 모으지 않은 카드 뒷면' : ctx.esc(c.title) + ' 일러스트'}" loading="${large ? 'eager' : 'lazy'}"></div><div class="collectible-bottom"><span class="card-domain">${ctx.esc(reg(ctx, c.regionId)?.domain ?? '이전 탐험')}</span><h2>${ctx.esc(c.title)}</h2>${badge(c.difficulty)}<span class="card-status">${missing ? '아직 모으지 않은 카드' : '모은 카드'}</span></div></div>`;
}
const difficultyGuides = {
  bronze: '브론즈: 익숙한 용어의 뜻',
  silver: '실버: 비슷한 개념 구별하기',
  gold: '골드: 조건과 맥락까지 이해하기',
};
function difficultyPicker(ctx, action, current) {
  return `<div class="difficulty-choice"><div class="filters" role="group" aria-label="오늘의 카드 난도">${ctx.state.difficulties.map((d) => `<button class="filter ${current === d.id ? 'selected' : ''}" aria-pressed="${current === d.id}" data-action="${action}" data-difficulty="${d.id}">${d.label}</button>`).join('')}</div><p class="difficulty-guide" role="status">${difficultyGuides[current] ?? difficultyGuides.bronze}<small>난도는 나중에도 바꿀 수 있어요.</small></p></div>`;
}
export function onboarding(ctx) {
  const difficulty =
    ctx.state.difficulties.find((item) => item.id === ctx.selectedDifficulty)?.label ?? '브론즈';
  return `<main class="onboarding"><header class="welcome-brand">VEREUM</header>
    <div class="welcome-art"><img class="welcome-world" src="/assets/illustrated/card-back.webp" alt="VEREUM 지식 카드 뒷면"></div>
    <section class="welcome-form"><h1 tabindex="-1">하루 한 질문, 나의 지식 한 장</h1><p class="muted">뉴스와 대화 속 낯선 말을 알아가요.<br>정답을 맞히면 카드로 소장해요.</p>
      <div class="avatar-options" aria-label="함께할 탐험가 모습">${['male', 'female'].map((avatar) => `<button class="avatar-option ${ctx.selectedAvatar === avatar ? 'selected' : ''}" aria-pressed="${ctx.selectedAvatar === avatar}" data-action="choose-avatar" data-avatar="${avatar}">${ctx.character({ avatar, outfit: 'base', accessory: null, size: 'selection' })}<span>${avatar === 'male' ? '남성형' : '여성형'}</span>${ctx.selectedAvatar === avatar ? ctx.icon('check') : ''}</button>`).join('')}</div>
      <p class="avatar-choice-note small muted">외형은 처음 한 번만 정해요. 옷과 소품은 바꿀 수 있어요.</p>
      <details class="initial-difficulty"><summary>처음 만날 질문 <strong>${difficulty}</strong><span>난도 바꾸기</span></summary>${difficultyPicker(ctx, 'initial-difficulty', ctx.selectedDifficulty)}<button class="text-button" data-action="qa-taster-open">예시 문제로 난도 골라보기</button></details>
      <button class="button primary wide" data-action="begin">첫 질문 만나기</button><p class="welcome-note">매일 라이프 3개. 맞힌 문제에는 쓰지 않아요.</p>
      <button class="text-button" data-action="restore-records">복구키로 이어서 사용하기</button><button class="text-button" data-action="about">내 기록은 어떻게 보관되나요?</button>
    </section></main>`;
}
export function recovery(ctx) {
  const items = [...ctx.state.recovery].sort(
    (a, b) => Number(b.regionId === ctx.selectedIsland) - Number(a.regionId === ctx.selectedIsland),
  );
  if (!items.length) return '';
  const item = (c) =>
    `<article class="recovery-item">${badge(c.difficulty)}<div><small>${ctx.esc(reg(ctx, c.regionId)?.short ?? '')} · ${c.reason === 'unfinished' ? '미완료 문제' : '오답 후 다시 도전'}</small><strong>${c.archived ? '이전 탐험 · ' : ''}${ctx.esc(c.title)}</strong><span data-countdown="${c.retryAt}">${retryStatus({ retryAt: c.retryAt, now: ctx.state.serverTime, lives: ctx.state.lives.available, active: Boolean(ctx.state.activeEncounter) }).text}</span></div><button class="button secondary small-button" data-action="recover" data-card="${ctx.esc(c.id)}" data-encounter="${ctx.esc(c.recoveryEncounterId ?? '')}" data-ready-at="${c.retryAt}" ${!c.ready || !ctx.state.lives.available || ctx.state.activeEncounter ? 'disabled' : ''}>${c.ready ? '다시 도전' : '기다리는 중'}</button></article>`;
  return `<section class="recovery-board"><div class="section-top"><h2>재도전할 카드</h2><span class="tag">같은 카드는 그날 최대 1라이프</span></div><p class="muted small">${ctx.state.lives.available ? '오답 카드는 종료 10분 뒤, 라이프가 남아 있으면 다시 도전해요.' : '오늘의 라이프를 모두 썼어요. 새 도전은 내일 라이프 충전 후 열려요.'}</p><div class="recovery-list">${items.slice(0, 3).map(item).join('')}</div>${items.length > 3 ? `<details class="recovery-more"><summary>보관한 문제 ${items.length - 3}개 더 보기</summary><div class="recovery-list">${items.slice(3).map(item).join('')}</div></details>` : ''}<p class="small muted">10분 대기는 라이프 충전과 별개예요. 라이프가 0이면 내일 새 라이프로 시작해요.</p></section>`;
}
function emptyLife() {
  return '<div class="life-empty"><h2>오늘의 새로운 도전은 여기까지</h2><p>라이프를 모두 썼어요. 내일 한국 시간 0시에 3개로 충전돼요.<br>이미 연 문제의 힌트와 해설, 보유 카드는 계속 볼 수 있어요.</p><p class="small muted">추가 라이프·무제한 이용권은 아직 준비 중이며 실제 결제는 없어요.</p></div>';
}
function islandCompletion(ctx, region, progress) {
  if (!progress.complete) return '';
  const next = progress.nextRegion;
  const milestone = region.total >= 30 ? '1차 탐험 클리어' : '체험 수집 완료';
  return `<section class="island-completion" aria-label="${milestone}">
    <div><h2>${progress.allComplete ? '이번 탐험의 모든 카드를 모았어요!' : `${ctx.esc(region.name)} ${milestone}`}</h2>
      <p>${progress.allComplete ? `총 ${ctx.state.collection.length}장의 발견이 도감에 쌓였어요.` : `이 섬의 준비된 카드 ${region.total}장을 모두 모았어요.`} 모은 카드는 도감에서 다시 읽을 수 있어요.</p></div>
    <div class="island-completion-actions">
      ${next ? `<button class="button primary" data-action="map-region" data-region="${next.id}">다음 섬: ${ctx.esc(next.short)}</button>` : ''}
      <button class="button ${next ? 'secondary' : 'primary'}" data-action="nav" data-view="cards">모은 카드 보기</button>
    </div></section>`;
}

export function islands(ctx) {
  const s = ctx.state,
    r = reg(ctx, ctx.selectedIsland),
    world = islandWorlds[r.id],
    progress = islandProgress(r, s.regions),
    positions = s.difficulties.flatMap((d, i) => [i * 2, i * 2 + 1].map((node) => ({ d, node })));
  const status = s.activeEncounter
    ? '풀던 문제를 먼저 마쳐주세요.'
    : progress.complete
      ? '이 섬의 체험 카드를 모두 모았어요. 도감에서 다시 읽어보세요.'
      : !s.lives.available
        ? '오늘의 라이프를 모두 썼어요. 새 물음표는 내일 열려요.'
        : !progress.fresh
          ? '새 물음표를 모두 만났어요. 아래의 재도전할 카드를 살펴보세요.'
          : '물음표를 눌러 문제를 골라보세요.';
  return `<div class="world-title"><div><span class="world-domain">${r.domain}</span><h1 tabindex="-1">${r.name}</h1><p>${world.subtitle}</p></div><span class="world-progress">${r.owned} / ${r.total}장</span></div>
    <div class="island-tabs" role="group" aria-label="탐험할 섬">${s.regions.map((x) => `<button class="filter ${r.id === x.id ? 'selected' : ''}" aria-label="${x.name}, ${x.domain}" aria-pressed="${r.id === x.id}" data-action="map-region" data-region="${x.id}">${x.short}</button>`).join('')}</div>
    ${s.activeEncounter ? '<div class="resume-banner"><p>먼저 열어둔 문제를 이어가거나 문제 안에서 마쳐주세요.</p><button class="button secondary" data-action="resume">문제 이어풀기</button></div>' : ''}
    ${islandCompletion(ctx, r, progress)}
    <div class="exploration-layout"><section class="explore-map walking-map ${r.id}" aria-label="${r.name} 탐험">
      <div class="map-heading"><div><span class="eyebrow">${r.domain}</span><h2>${r.name}</h2></div><p>체험 카드 ${r.owned}/${r.total}${progress.complete ? '<br><span class="small">수집 완료</span>' : ''}</p></div>
      <p class="walk-status" data-walk-status role="status">${status}</p>
      <div class="island-playfield"><img class="map-island-art" src="${worldImage(r)}" alt="${world.landmarks.join(', ')}이 있는 ${r.name}" width="900" height="900">
        <div class="map-explorer" aria-hidden="true">${ctx.character({ size: 'map-avatar' })}<span class="walking-shadow"></span></div>
        ${positions
          .map(({ d, node }) => {
            const g = r.grades.find((g) => g.id === d.id),
              collected = g.total > 0 && g.owned >= g.total,
              blocked = !g.fresh || !s.lives.available || s.activeEncounter;
            return `<button class="question-node node-${node} grade-${d.id}${collected ? ' collected' : ''}" data-action="node" data-region="${r.id}" data-difficulty="${d.id}" data-node="${node}" aria-label="${d.label} 물음표 ${(node % 2) + 1} · ${collected ? '수집 완료' : !g.fresh ? '새 문제 없음, 아래 재도전할 카드에서 계속해요' : `${g.fresh}개의 새 문제`}" ${blocked ? 'disabled' : ''}><strong aria-hidden="true">${collected ? '✓' : !g.fresh ? '·' : '?'}</strong><span>${d.label}${collected ? ' 완료' : !g.fresh ? ' 대기' : ''}</span></button>`;
          })
          .join('')}
      </div><div class="world-landmarks" aria-label="섬의 명소">${world.landmarks.map((place) => `<span>${place}</span>`).join('')}</div><div class="walk-instruction">${progress.complete ? '모은 카드는 도감에서 다시 읽을 수 있어요.' : !progress.fresh ? '미수집 카드는 아래의 재도전할 카드에서 확인해요.' : '<span aria-hidden="true">✧</span> 물음표를 고르면 그곳에서 발견을 만나요.'}</div>
    </section>
    ${ctx.renderMapTrails?.() ?? ''}<details class="exploration-journal"><summary>난도별 수집 현황</summary><p class="small muted">${progress.complete ? '이 섬의 체험 카드를 모두 모았어요.' : progress.fresh ? '색은 문제의 난도예요.<br>어느 물음표가 궁금한가요?' : '새 물음표를 모두 만났어요.<br>미수집 카드는 재도전할 카드에서 확인해요.'}</p>
      <div class="map-legend">${r.grades.map((g) => `<div>${badge(g.id)}<span>${g.total > 0 && g.owned >= g.total ? '수집 완료' : `새 문제 ${g.fresh}개`}</span><small>수집 ${g.owned}/${g.total}</small></div>`).join('')}</div>
      <p class="small muted map-note">위치는 문제의 고정 주소가 아니에요. 같은 색은 같은 추첨 조건이며, 이번 체험은 섬마다 ${r.total}장을 준비했어요.</p>
    </details></div>${!s.lives.available ? emptyLife(ctx) : ''}${recovery(ctx)}`;
}

// Compatibility export shares the current renderer, so fairness checks cover the live UI.
export function encounter(ctx) {
  return learningScreen(ctx, collectible);
}
export function cards(ctx) {
  return renderCollection(ctx, collectible);
}
export function cardDetail(ctx, c) {
  const pending = ctx.state.recovery.find((x) => x.id === c.id),
    ready = pending?.ready;
  return cardReader(
    ctx,
    c,
    pending
      ? `<p data-countdown="${pending.retryAt}">${retryStatus({ retryAt: pending.retryAt, now: ctx.state.serverTime, lives: ctx.state.lives.available, active: Boolean(ctx.state.activeEncounter) }).text}</p><button class="button primary wide" data-action="recover" data-card="${c.id}" data-encounter="${c.recoveryEncounterId ?? ''}" data-ready-at="${pending.retryAt}" ${!ready || !ctx.state.lives.available || ctx.state.activeEncounter ? 'disabled' : ''}>같은 카드 다시 도전</button>`
      : !c.owned
        ? `<button class="button secondary wide" data-action="map-region" data-region="${c.regionId}">이 섬 탐험하기</button>`
        : '',
  );
}
