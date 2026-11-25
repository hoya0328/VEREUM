import { badge } from './adventure-ui.js';
import { cardImage } from './island-world.js';

export function mobileHome(ctx, recovery) {
  const s = ctx.state,
    d = s.daily,
    active = s.activeEncounter;
  const difficulty = s.difficulties.find(
    (item) => item.id === (active?.card?.difficulty ?? d?.difficulty ?? s.settings.difficulty),
  );
  const fresh = s.regions.some((r) =>
    r.grades.some((g) => g.id === s.settings.difficulty && g.fresh),
  );
  const retry = s.recovery.filter((c) => !c.archived && c.difficulty === s.settings.difficulty);
  const exhausted = !d && !active && !fresh && !retry.some((c) => c.ready);
  const completed = d?.completed && !active;
  let title = '오늘의 카드',
    description = '하루 한 문제, 어떤 주제가 나올까요?',
    action = 'daily',
    label = '오늘의 카드 열기';
  if (active) {
    title = '풀던 문제가 있어요';
    description =
      active.phase === 'hint' ? '힌트를 보고 다시 골라보세요.' : '같은 문제에서 계속할 수 있어요.';
    action = 'resume';
    label = '계속 풀기';
  } else if (completed) {
    title =
      d.phase === 'won'
        ? '카드를 모았어요'
        : d.phase === 'abandoned'
          ? '문제를 보관했어요'
          : '오늘의 문제 완료';
    description = '더 풀고 싶다면 섬에서 문제를 골라보세요.';
    action = 'nav';
    label = '섬 탐험';
  } else if (exhausted) {
    title = retry.length ? '재도전을 기다리는 중' : '이 난도의 카드를 모두 모았어요';
    description = retry.length
      ? '10분 뒤 다시 도전하거나 다른 난도를 골라보세요.'
      : '난도를 바꾸면 새로운 문제를 만날 수 있어요.';
    action = 'nav';
    label = '도감 보기';
  }
  const goal = s.catalog.find((item) => !item.owned);
  const owned = s.collection.filter((c) => c.owned).length;
  const todayArt = !active && d?.phase === 'won' ? cardImage({ id: d.cardId }) : null;
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
  }).format(s.serverTime);
  return `<div class="village-hero home-hub"><div class="village-heading"><h1 tabindex="-1">바람길 마을</h1><span>Lv.${s.player.level}</span></div>
    <section class="village-scene" aria-label="바람길 마을"><img src="/assets/village.webp" alt="책방과 부두가 있는 바람길 마을" fetchpriority="high">${ctx.character({ size: 'hub-explorer' })}<button class="dock-pin" data-action="nav" data-view="islands">${ctx.icon('boat')}부두</button></section>
    <section class="today-panel"><div class="today-heading"><span>${date}</span><button class="difficulty-link" data-action="preferences" aria-label="난도 설정, 현재 문제 ${ctx.esc(difficulty.label)}">${badge(difficulty.id)}${ctx.icon('down')}</button></div><div class="today-ticket"><div><h2>${title}</h2><p>${description}</p></div><div class="daily-cover${todayArt ? ` daily-cover-open grade-${d.difficulty}` : ''}" aria-hidden="true"><span>VEREUM</span><img src="${todayArt ?? '/assets/village.webp'}" alt=""><span>${todayArt ? ctx.esc(d.title) : '오늘의 카드'}</span></div></div><button class="button primary today-primary" data-action="${action}" ${action === 'nav' ? `data-view="${completed ? 'islands' : 'cards'}"` : ''} ${!d?.completed && !active && !s.lives.available && !exhausted ? 'disabled' : ''}>${label}${ctx.icon('arrow')}</button>
    ${completed && d.takeaway ? `<button class="today-memory" data-action="daily"><span><small>${d.phase === 'won' ? '오늘 모은 지식' : '오늘 본 지식'}</small><strong>${ctx.esc(d.title)}</strong><span>${ctx.esc(d.takeaway)}</span></span>${ctx.icon('cards')}</button>` : ''}</section></div>
    ${!s.lives.available ? '<section class="app-notice"><strong>오늘의 라이프를 다 썼어요</strong><p>한국 시간 0시에 3개가 충전돼요. 열린 힌트와 모은 카드는 볼 수 있어요.</p></section>' : ''}
    ${s.legacyActive ? '<section class="app-notice"><strong>이전 탐험 기록</strong><button class="text-button" data-action="legacy-resume">이어서 보기</button></section>' : ''}
    <section class="home-islands"><div class="section-top"><h2>섬 여행</h2><span class="small muted">${owned}/${s.collection.length}장</span></div><div class="island-destinations">${s.regions.map((r) => `<button class="island-destination ${r.id}" data-action="map-region" data-region="${r.id}"><img src="${r.image}" alt=""><strong>${ctx.esc(r.short)}</strong><span>${r.owned}/${r.total}</span></button>`).join('')}</div></section>
    <button class="home-growth" data-action="nav" data-view="wardrobe">${ctx.character({ size: 'growth-avatar' })}<span><small>옷장</small><strong>${goal ? (s.player.points >= goal.price ? `${ctx.esc(goal.name)} 구입 가능` : `${ctx.esc(goal.name)}까지 ${goal.price - s.player.points}P`) : '옷과 소품 바꾸기'}</strong></span>${ctx.icon('arrow')}</button>${recovery(ctx)}`;
}

export function preferences(ctx) {
  const s = ctx.state;
  const descriptions = {
    bronze: '익숙한 용어의 뜻',
    silver: '비슷한 개념 구별하기',
    gold: '조건과 맥락까지 이해하기',
  };
  return `<section class="preferences-sheet"><p class="eyebrow">탐험 설정</p><h2>오늘의 카드 난도</h2><p>${s.daily ? '오늘 카드는 그대로예요. 다음 날 카드부터 적용돼요.' : '선택한 난도로 세 섬 중 한 곳의 카드를 만나요.'}</p><div class="difficulty-options">${s.difficulties.map((d) => `<button data-action="difficulty" data-difficulty="${d.id}" aria-pressed="${s.settings.difficulty === d.id}">${badge(d.id)}<span>${descriptions[d.id]}</span><span aria-hidden="true">${s.settings.difficulty === d.id ? '✓' : ''}</span></button>`).join('')}</div><p class="small muted">난도는 편집상 권장 분류예요. 지식 등급 인증은 아니에요.</p></section>`;
}
