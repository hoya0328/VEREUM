import { badge } from './adventure-ui.js';
import { cardImage } from './island-world.js';
import { firstCollection } from './personal-space.js';
import { firstRecordReminder, rediscovery } from './home-continuity.js';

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
  const owned = s.collection
    .filter((c) => c.owned)
    .sort((a, b) => (b.acquiredAt ?? 0) - (a.acquiredAt ?? 0));
  const blocked = !d?.completed && !active && !s.lives.available && !exhausted;
  let destination = 'islands';
  let title = '오늘의 카드',
    description = '질문 하나에서 새로운 지식을 만나보세요.',
    action = 'daily',
    label = '오늘의 카드 열기';
  if (active) {
    title = '풀던 질문을 이어서';
    description =
      active.phase === 'hint'
        ? '힌트가 기다리고 있어요. 추가 라이프 없이 다시 골라보세요.'
        : '선택한 문제에서 계속할 수 있어요.';
    action = 'resume';
    label = '계속 풀기';
  } else if (completed) {
    title =
      d.phase === 'won'
        ? '오늘 모은 카드'
        : d.phase === 'abandoned'
          ? '질문을 남겨두었어요'
          : '오늘의 문제 완료';
    description =
      d.phase === 'won'
        ? '알게 된 지식이 한 장의 카드로 남았어요.'
        : '다른 질문은 탐험에서 만나보세요.';
    action = 'nav';
    label = '다른 카드 찾아보기';
    if (!s.lives.available) {
      destination = 'cards';
      label = owned.length ? '모은 카드 읽기' : '도감 둘러보기';
      description = owned.length
        ? '모은 카드의 뜻과 사용 예를 다시 읽을 수 있어요.'
        : '도감에서 앞으로 모을 카드를 살펴보세요.';
    }
  } else if (exhausted) {
    title = retry.length ? '재도전을 기다리는 중' : '이 난도의 카드를 모두 모았어요';
    description = retry.length
      ? '10분 뒤 다시 도전하거나 다른 난도를 골라보세요.'
      : '난도를 바꾸면 새로운 문제를 만날 수 있어요.';
    action = 'nav';
    label = '도감 보기';
    destination = 'cards';
  }
  const todayArt = !active && d?.phase === 'won' ? cardImage({ id: d.cardId }) : null;
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(s.serverTime);
  return `<div class="village-hero journal-home"><section class="today-panel ${completed ? 'is-completed' : ''}">
    <div class="today-heading"><span>${date}</span><button class="difficulty-link" data-action="preferences" aria-label="난도 설정, 현재 문제 ${ctx.esc(difficulty.label)}">${badge(difficulty.id)}${ctx.icon('down')}</button></div>
    <div class="today-intro"><h1 tabindex="-1">${title}</h1><p>${description}</p></div>
    ${completed && d.takeaway ? `<button class="today-memory" data-action="daily"><span><small>${d.phase === 'won' ? '오늘 알게 된 말' : '오늘 본 지식'}</small><strong>${ctx.esc(d.title)}</strong><span>${ctx.esc(d.takeaway)}</span></span>${ctx.icon('cards')}</button>` : ''}
    <div class="daily-card-stage ${todayArt ? 'has-owned-card' : 'has-closed-card'}"><button class="daily-art-button ${todayArt ? 'is-owned' : ''}" data-action="${todayArt ? 'daily' : action}" ${action === 'nav' && !todayArt ? `data-view="${destination}"` : ''} ${blocked ? 'disabled' : ''} aria-label="${todayArt ? `오늘 모은 ${ctx.esc(d.title)} 카드 보기` : label}"><img class="daily-art" src="${todayArt ?? '/assets/illustrated/card-back.webp'}" alt="${todayArt ? ctx.esc(d.title) + ' 일러스트 카드' : 'VEREUM 오늘의 카드 뒷면'}" fetchpriority="high">${todayArt ? `<span class="daily-owned-title">${ctx.esc(d.title)}</span>` : ''}</button></div>
    <p class="daily-reward-note">${todayArt ? '도감에서 언제든 다시 읽을 수 있어요.' : '정답을 맞히면 카드 1장을 받아요.'}</p>
    <button class="button primary today-primary" data-action="${action}" ${action === 'nav' ? `data-view="${destination}"` : ''} ${blocked ? 'disabled' : ''}>${label}</button>
    ${blocked ? `<button class="button secondary today-library" data-action="nav" data-view="cards">${ctx.icon('cards')}${owned.length ? '모은 카드 읽기' : '도감 둘러보기'}</button>` : ''}
    </section></div>
    ${firstRecordReminder(ctx)}
    ${!s.lives.available ? '<section class="app-notice home-life-notice"><strong>오늘의 라이프를 다 썼어요</strong><p>한국 시간 0시에 3개가 충전돼요. 열린 힌트와 모은 카드는 계속 볼 수 있어요.</p></section>' : ''}
    ${s.legacyActive ? '<section class="app-notice"><strong>이전 탐험 기록</strong><button class="text-button" data-action="legacy-resume">이어서 보기</button></section>' : ''}
    ${ctx.renderTrailHome?.() ?? ''}
    ${s.personal?.totalCollected && !completed ? `<button class="home-record-link" data-action="profile-records"><span>${ctx.icon('calendar')}<span>최근 7일 중 <strong>${s.personal.activeDays}일</strong>의 배움</span></span>${ctx.icon('arrow')}</button>` : ''}
    ${completed && s.personal ? firstCollection(ctx, { compact: true }) : ''}
    ${rediscovery(ctx)}
    ${
      owned.length
        ? `<section class="recent-collection"><div class="section-top"><h2>최근 모은 카드</h2><button class="text-button" data-action="nav" data-view="cards">모두 보기</button></div><div class="recent-card-grid">${owned
            .slice(0, 3)
            .map(
              (c) =>
                `<button class="recent-card" data-action="explore-card" data-card="${ctx.esc(c.id)}"><img src="${ctx.esc(cardImage(c))}" alt="" loading="lazy"><strong>${ctx.esc(c.title)}</strong><span>${badge(c.difficulty)}</span></button>`,
            )
            .join('')}</div></section>`
        : ''
    }
    <section class="home-islands"><div class="section-top"><h2>더 알아보고 싶은 분야</h2><span class="small muted">${s.regions.length}개의 섬</span></div><div class="island-destinations">${s.regions.map((r) => `<button class="island-destination ${r.id}" data-action="map-region" data-region="${r.id}"><img src="/assets/illustrated/${r.id}-chapter.webp" alt="" loading="lazy"><span class="destination-copy"><strong>${ctx.esc(r.domain)}</strong><span>${ctx.esc(r.short)}</span></span>${ctx.icon('arrow')}</button>`).join('')}</div></section>${recovery(ctx)}`;
}

export function preferences(ctx) {
  const s = ctx.state;
  const descriptions = {
    bronze: '익숙한 용어의 뜻',
    silver: '비슷한 개념 구별하기',
    gold: '조건과 맥락까지 이해하기',
  };
  return `<section class="preferences-sheet"><h2>질문의 난도</h2><p>${s.daily ? '오늘 카드는 그대로예요. 다음 날 카드부터 적용돼요.' : '선택한 난도로 섬 중 한 곳의 카드를 만나요.'}</p><div class="difficulty-options">${s.difficulties.map((d) => `<button data-action="difficulty" data-difficulty="${d.id}" aria-pressed="${s.settings.difficulty === d.id}">${badge(d.id)}<span>${descriptions[d.id]}</span>${s.settings.difficulty === d.id ? ctx.icon('check') : ''}</button>`).join('')}</div><button class="button secondary wide" data-action="qa-taster-open">예시 문제로 난도 골라보기</button><p class="small muted">난도는 편집상 권장 분류예요. 지식 등급 인증은 아니에요.</p></section>`;
}
