import { renderWardrobe } from './wardrobe-ui.js';
import { cardImage } from './island-world.js';

export function firstCollection(ctx, { compact = false } = {}) {
  const { state, esc, icon } = ctx;
  const goal = state.personal?.goal ?? { completed: 0, regionIds: [], target: 3 };
  // This original milestone still covers the first three domains; a new island must not
  // rewrite the meaning or denominator of already-earned achievements.
  const goalRegions = state.regions.filter((region) =>
    ['harbor', 'civic', 'science'].includes(region.id),
  );
  if (compact)
    return `<button class="goal-notice" data-action="profile-records"><span><strong>${goal.completed === 3 ? '세 분야의 첫 카드 완성' : '세 분야에서 한 장씩'}</strong><span>${goal.completed === 3 ? '나의 기록에서 모은 지식을 돌아보세요.' : `최근 7일 중 ${state.personal?.activeDays ?? 0}일의 배움 · 나의 기록`}</span></span><span class="goal-notice-count">${goal.completed}/3</span>${icon('arrow')}</button>`;
  return `<section class="first-collection ${compact ? 'is-compact' : ''}"><div class="section-top"><h2>${goal.completed === 3 ? '세 분야의 첫 카드 완성' : '세 분야에서 한 장씩'}</h2><span>${goal.completed}/3</span></div><p class="muted small">${goal.completed === 3 ? '생활경제, 사회와 미디어, 우주와 항공을 모두 만났어요.' : '익숙한 분야 옆에, 아직 몰랐던 지식도 한 장.'}</p><div class="collection-stamps">${goalRegions
    .map((region) => {
      const complete = goal.regionIds.includes(region.id);
      return `<button class="${complete ? 'is-collected' : ''}" data-action="map-region" data-region="${region.id}" aria-label="${esc(region.domain)}, ${complete ? '첫 카드 수집 완료' : '아직 모으지 않음'}, 섬 탐험하기"><img src="/assets/illustrated/${region.id}-chapter.webp" alt="" loading="lazy"><strong>${esc(region.domain)}</strong><span class="${complete ? 'stamp-complete' : ''}">${complete ? icon('check') + '첫 카드 수집' : '첫 카드 찾아보기'}</span></button>`;
    })
    .join('')}</div></section>`;
}

function records(ctx) {
  const { state, esc, icon } = ctx,
    p = state.personal;
  if (!p)
    return '<section class="empty"><h2>기록을 불러오는 중이에요</h2><button class="button secondary" data-action="reload">다시 연결하기</button></section>';
  return `<section class="library-passport"><div><p>나의 지식 도감</p><h2><strong>${p.totalCollected}</strong>장의 발견</h2><div class="passport-counts"><span>살펴본 지식 <strong>${p.totalLearned}개</strong></span><span>따로 저장 <strong>${p.savedCount}장</strong></span></div></div><button class="passport-link" data-action="nav" data-view="cards" aria-label="나의 도감 열기">${icon('cards')}<span>도감 열기</span></button></section>
    <section class="weekly-journal"><div class="section-top"><h2>최근 7일의 기록</h2><span>${p.activeDays}일의 배움</span></div><ol class="week-days" aria-label="최근 7일 학습 기록">${p.days.map((day) => `<li class="${day.learned ? 'has-learning' : ''} ${day.today ? 'is-today' : ''}" aria-label="${day.day}${day.today ? ', 오늘' : ''}, 살펴본 지식 ${day.learned}개, 모은 카드 ${day.collected}장"><span>${day.label}</span><strong>${Number(day.day.slice(-2))}</strong><small>${day.learned ? `${day.learned}개` : day.today ? '오늘' : '—'}</small></li>`).join('')}</ol><p class="small muted">${p.activeDays ? '쉬는 날이 있어도, 알게 된 것은 남아요.' : '오늘 한 질문부터 시작해보세요. 매일 채우지 않아도 괜찮아요.'}</p></section>
    ${firstCollection(ctx)}
    <section class="personal-recent"><div class="section-top"><h2>최근에 알게 된 말</h2><button class="text-button" data-action="nav" data-view="cards">도감 보기</button></div>${p.recent.length ? `<div class="knowledge-index">${p.recent.map((card) => `<button data-action="explore-card" data-card="${esc(card.id)}"><img src="${esc(cardImage(card))}" alt="" loading="lazy"><span><strong>${esc(card.title)}</strong><span>${esc(card.summary)}</span></span>${icon('arrow')}</button>`).join('')}</div>` : '<div class="personal-empty"><p>처음 모은 카드가 여기에 남아요.</p><button class="button secondary" data-action="nav" data-view="home">오늘의 카드 만나기</button></div>'}</section>`;
}

export function personalSpace(ctx) {
  const tab = ctx.profileTab === 'wardrobe' ? 'wardrobe' : 'records';
  return `${ctx.heading('', '내 공간')}<div class="profile-tabs" role="group" aria-label="내 공간 보기"><button data-action="profile-tab" data-tab="records" aria-pressed="${tab === 'records'}">나의 기록</button><button data-action="profile-tab" data-tab="wardrobe" aria-pressed="${tab === 'wardrobe'}">탐험가 꾸미기</button></div>${tab === 'records' ? records(ctx) : renderWardrobe(ctx, { showHeading: false, showSettings: false })}<section class="record-settings"><h2>기록과 설정</h2><button data-action="notebook-open">${ctx.icon('notebook')}<span>나의 지식 노트</span>${ctx.icon('arrow')}</button><button data-action="service-info">${ctx.icon('cards')}<span>VEREUM 이용 안내</span>${ctx.icon('arrow')}</button><button data-action="preferences">${ctx.icon('settings')}<span>질문의 난도</span>${ctx.icon('arrow')}</button><button data-action="about">${ctx.icon('shield')}<span>내 기록 보관과 복구</span>${ctx.icon('arrow')}</button><button data-action="install-help">${ctx.icon('home')}<span>홈 화면에 VEREUM 두기</span>${ctx.icon('arrow')}</button><a href="/api/export" download>${ctx.icon('download')}<span>내 기록 내보내기</span>${ctx.icon('arrow')}</a></section>`;
}
