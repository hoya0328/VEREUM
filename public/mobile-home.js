import { badge } from './adventure-ui.js';

export function mobileHome(ctx, recovery) {
  const s = ctx.state,
    d = s.daily,
    active = s.activeEncounter;
  const difficulty = s.difficulties.find((item) => item.id === s.settings.difficulty);
  const fresh = s.regions.some((r) =>
    r.grades.some((g) => g.id === s.settings.difficulty && g.fresh),
  );
  const retry = s.recovery.filter((c) => !c.archived && c.difficulty === s.settings.difficulty);
  const exhausted = !d && !active && !fresh && !retry.some((c) => c.ready);
  const completed = d?.completed && !active;
  let title = '오늘은 어떤 발견을 할까요?',
    description = '카드 한 장, 새롭게 알아가는 즐거움.',
    action = 'daily',
    label = '오늘의 카드 열기';
  if (active) {
    title = '이어갈 발견이 기다려요';
    description =
      active.phase === 'hint'
        ? '남겨둔 힌트에서 한 번 더 생각해요.'
        : '풀던 문제를 그대로 이어가요.';
    action = 'resume';
    label = '발견 이어가기';
  } else if (completed) {
    title = '오늘도 하나, 내 지식으로';
    description = '더 궁금한 날엔 다른 섬으로 떠나요.';
    action = 'nav';
    label = '섬으로 떠나기';
  } else if (exhausted) {
    title = retry.length ? '다음 발견을 기다리는 시간' : '이 난도의 카드를 모두 모았어요';
    description = retry.length
      ? '보관한 발견을 기다리거나 다른 난도로 떠나요.'
      : '다른 난도의 발견도 만나볼까요?';
    action = 'nav';
    label = '모은 카드 다시 읽기';
  }
  const goal = s.catalog.find((item) => !item.owned);
  const owned = s.collection.filter((c) => c.owned).length;
  return `<div class="village-hero home-hub">
    <section class="village-scene" aria-label="바람길 마을"><img src="/assets/village.webp" alt="책방과 부두를 잇는 바람길 마을" fetchpriority="high"><div class="scene-label"><span>나의 작은 세계</span><h1 tabindex="-1">바람길 마을</h1></div>${ctx.character({ size: 'hub-explorer' })}<button class="dock-pin" data-action="nav" data-view="islands">${ctx.icon('boat')} 부두로</button></section>
    <section class="today-panel"><div class="today-heading"><span class="label">하루 하나의 발견</span><button class="difficulty-link" data-action="preferences" aria-label="오늘 카드 난도 설정, ${ctx.esc(difficulty.label)}">${badge(difficulty.id)}<span aria-hidden="true">⌄</span></button></div><h2>${title}</h2><p>${description}</p><button class="button primary today-primary" data-action="${action}" ${action === 'nav' ? `data-view="${completed ? 'islands' : 'cards'}"` : ''} ${!d?.completed && !active && !s.lives.available && !exhausted ? 'disabled' : ''}>${label}${ctx.icon('arrow')}</button>
    ${completed && d.takeaway ? `<button class="today-memory" data-action="daily"><span class="memory-symbol" aria-hidden="true">${ctx.icon('cards')}</span><span><small>오늘 알게 된 말</small><strong>${ctx.esc(d.title)}</strong><span>${ctx.esc(d.takeaway)}</span></span>${ctx.icon('arrow')}</button>` : ''}</section>
  </div>
  ${!s.lives.available ? '<section class="app-notice"><strong>오늘은 여기까지, 내일 또 만나요</strong><p>한국 시간 0시에 라이프 3개가 돌아와요. 열린 힌트와 모은 카드는 계속 볼 수 있어요.</p></section>' : ''}
  ${s.legacyActive ? '<section class="app-notice"><strong>이전 탐험도 보관했어요</strong><button class="text-button" data-action="legacy-resume">이어서 보기 →</button></section>' : ''}
  <section class="home-islands"><div class="section-top"><h2>다음 발견은 어디에?</h2><span class="small muted">${owned}/${s.collection.length}장 수집</span></div><div class="island-destinations">${s.regions.map((r) => `<button class="island-destination ${r.id}" data-action="map-region" data-region="${r.id}"><img src="${r.image}" alt=""><strong>${ctx.esc(r.short)}</strong><span>${r.owned}/${r.total}</span></button>`).join('')}</div></section>
  <button class="home-growth" data-action="nav" data-view="wardrobe">${ctx.character({ size: 'growth-avatar' })}<span><small>나의 여정 · Lv.${s.player.level}</small><strong>${goal ? (s.player.points >= goal.price ? `${ctx.esc(goal.name)}를 만날 수 있어요` : `${ctx.esc(goal.name)}까지 ${goal.price - s.player.points}P`) : '오늘은 어떤 모습으로 떠날까요?'}</strong></span>${ctx.icon('arrow')}</button>
  ${recovery(ctx)}`;
}

export function preferences(ctx) {
  const s = ctx.state;
  const descriptions = {
    bronze: '익숙한 개념의 뜻부터 가볍게',
    silver: '헷갈리는 개념을 구별하며 한 걸음 더',
    gold: '조건과 맥락까지 살펴보는 깊은 발견',
  };
  return `<section class="preferences-sheet"><p class="eyebrow">내 속도로 탐험해요</p><h2>오늘 카드의 난도</h2><p>${s.daily ? '오늘 카드는 그대로예요. 다음 날 카드부터 적용돼요.' : '선택한 난도로 세 섬 중 한 곳의 카드를 만나요.'}</p><div class="difficulty-options">${s.difficulties.map((d) => `<button data-action="difficulty" data-difficulty="${d.id}" aria-pressed="${s.settings.difficulty === d.id}">${badge(d.id)}<span>${descriptions[d.id]}</span><span aria-hidden="true">${s.settings.difficulty === d.id ? '✓' : ''}</span></button>`).join('')}</div><p class="small muted">난도는 편집상 권장 분류예요. 지식 등급 인증은 아니에요.</p></section>`;
}
