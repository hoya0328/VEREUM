import { badge, gradeLabel } from './adventure-ui.js';
import { cardImage, islandWorlds } from './island-world.js';
import { questionTitle } from './question-presentation.js';
import { retryStatus, islandProgress } from './experience-state.js';
import { knowledgeReveal, sourceLinks } from './knowledge-reveal.js';
import { renderCollection } from './collection-ui.js';
const reg = (ctx, id) => ctx.state.regions.find((r) => r.id === id);
export function collectible(ctx, c, { large = false, missing = false } = {}) {
  return `<div class="collectible grade-${c.difficulty} ${large ? 'large-card' : ''} ${missing ? 'sealed-card' : ''}"><div class="collectible-top"><span>VEREUM</span><span>No.${String(c.number).padStart(3, '0')}</span></div><div class="collectible-art"><img class="unique-card-art" src="${ctx.esc(cardImage(c) ?? reg(ctx, c.regionId).image)}" alt="${ctx.esc(c.title)}의 카드 일러스트" loading="lazy"></div><div class="collectible-bottom"><span class="eyebrow">${ctx.esc(reg(ctx, c.regionId).domain)}</span><h2>${ctx.esc(c.title)}</h2>${badge(c.difficulty)}<span class="card-status">${missing ? '아직 모으지 않은 카드' : '내 도감의 작은 발견'}</span></div>${missing ? '<span class="card-sealed-mark" aria-hidden="true">✦</span>' : ''}</div>`;
}
const difficultyGuides = {
  bronze: '브론즈 · 익숙한 말의 뜻부터 가볍게',
  silver: '실버 · 헷갈리는 개념을 구별하며 한 걸음 더',
  gold: '골드 · 조건과 맥락까지 살펴보는 깊은 발견',
};
function difficultyPicker(ctx, action, current) {
  return `<div class="difficulty-choice"><div class="filters" role="group" aria-label="오늘의 카드 난도">${ctx.state.difficulties.map((d) => `<button class="filter ${current === d.id ? 'selected' : ''}" aria-pressed="${current === d.id}" data-action="${action}" data-difficulty="${d.id}">${d.label}</button>`).join('')}</div><p class="difficulty-guide" role="status">${difficultyGuides[current] ?? difficultyGuides.bronze}<small>편집상 권장 수준이며 지식 등급 인증은 아니에요.</small></p></div>`;
}
export function onboarding(ctx) {
  return `<main class="onboarding"><div class="welcome-art"><img class="welcome-world" src="/assets/village.webp" alt="푸른 바다 위 탐험가 마을"><span class="brand">VEREUM<span>✦</span></span><div class="welcome-copy"><p class="eyebrow">하루 하나의 발견</p><h1 tabindex="-1">오늘 하나,<br>새롭게 알아가는 즐거움.</h1><p>한 문제의 발견이 카드 한 장으로.<br>더 궁금한 날엔 섬의 물음표를 골라요.</p></div></div><section class="welcome-form"><p class="eyebrow">모험의 시작</p><h2>누구와 떠나볼까요?</h2><p class="muted">탐험가 외형은 처음 한 번만 정해요.<br>옷과 소품은 나중에 자유롭게 꾸며요.</p><div class="avatar-options">${['male', 'female'].map((a) => `<button class="avatar-option ${ctx.selectedAvatar === a ? 'selected' : ''}" aria-pressed="${ctx.selectedAvatar === a}" data-action="choose-avatar" data-avatar="${a}">${ctx.character({ avatar: a, outfit: 'base', accessory: null, size: 'selection' })}<span>${a === 'male' ? '남성형' : '여성형'}</span><i>${ctx.selectedAvatar === a ? '✓' : '○'}</i></button>`).join('')}</div><p class="label">첫 카드는 어떤 난도로?</p>${difficultyPicker(ctx, 'initial-difficulty', ctx.selectedDifficulty)}<p class="small muted">난도는 마을에서 언제든 바꿀 수 있어요.</p><button class="button primary wide" data-action="begin">이 탐험가로 시작하기 ${ctx.icon('arrow')}</button><p class="welcome-note">하루 라이프 3개 · 정답이면 그대로 · 힌트 한 번 더</p><button class="text-button" data-action="about">기록은 어디에 저장되나요?</button></section></main>`;
}
function recovery(ctx) {
  const items = [...ctx.state.recovery].sort((a, b) => Number(b.regionId === ctx.selectedIsland) - Number(a.regionId === ctx.selectedIsland));
  if (!items.length) return '';
  const item = (c) => `<article class="recovery-item">${badge(c.difficulty)}<div><small>${ctx.esc(reg(ctx, c.regionId)?.short ?? '')} · ${c.reason === 'unfinished' ? '미완료 발견' : '오답 후 다시 도전'}</small><strong>${c.archived ? '이전 탐험 · ' : ''}${ctx.esc(c.title)}</strong><span data-countdown="${c.retryAt}">${retryStatus({ retryAt: c.retryAt, now: ctx.state.serverTime, lives: ctx.state.lives.available, active: Boolean(ctx.state.activeEncounter) }).text}</span></div><button class="button secondary small-button" data-action="recover" data-card="${ctx.esc(c.id)}" data-encounter="${ctx.esc(c.recoveryEncounterId ?? '')}" data-ready-at="${c.retryAt}" ${!c.ready || !ctx.state.lives.available || ctx.state.activeEncounter ? 'disabled' : ''}>${c.ready ? '다시 도전' : '기다리는 중'}</button></article>`;
  return `<section class="recovery-board"><div class="section-top"><h2>다시 만나볼 카드</h2><span class="tag">같은 카드는 그날 최대 1라이프</span></div><p class="muted small">${ctx.state.lives.available ? '오답 카드는 종료 10분 뒤, 라이프가 남아 있으면 다시 도전해요.' : '오늘의 라이프를 모두 썼어요. 새 도전은 내일 라이프 충전 후 열려요.'}</p><div class="recovery-list">${items.slice(0, 3).map(item).join('')}</div>${items.length > 3 ? `<details class="recovery-more"><summary>보관한 발견 ${items.length - 3}개 더 보기</summary><div class="recovery-list">${items.slice(3).map(item).join('')}</div></details>` : ''}<p class="small muted">10분 대기는 라이프 충전과 별개예요. 라이프가 0이면 내일 새 라이프로 시작해요.</p></section>`;
}
function growth(ctx) {
  const g = ctx.state.growth;
  if (!g) return '';
  const item = ctx.state.catalog.find((item) => !item.owned);
  let goal = '모은 소품으로 나답게 꾸미기';
  if (item) goal = ctx.state.player.points >= item.price
    ? `${item.name} 구입 가능`
    : `${item.name}까지 ${item.price - ctx.state.player.points}P`;
  return `<section class="growth-path" aria-label="탐험가 성장"><div><span class="eyebrow">나의 여정 · Lv.${g.level}</span><p>다음 레벨까지 <strong>${g.remaining}XP</strong></p><progress max="${g.span}" value="${g.earned}" aria-label="다음 레벨까지 ${g.remaining}XP"></progress></div><button class="text-button" data-action="nav" data-view="wardrobe">${ctx.esc(goal)} ${ctx.icon('arrow')}</button></section>`;
}
function dailyHero(s) {
  const base = {
    title: '오늘의 발견', description: '한 문제를 풀고 나만의 지식 카드를 모아요.',
    label: '오늘의 카드 열기', action: 'daily', icon: 'arrow', disabled: !s.lives.available,
  };
  if (s.activeEncounter) return {
    ...base, title: '열어둔 발견이 있어요', label: '열어둔 발견 이어가기', action: 'resume', disabled: false,
    description: s.activeEncounter.phase === 'hint'
      ? '보관한 힌트를 보고 한 번 더 답해요.' : '풀던 문제와 선택한 답을 이어서 볼 수 있어요.',
  };
  if (s.daily) return s.daily.completed ? {
    ...base, title: '오늘의 배움을 마쳤어요', description: '배운 내용을 다시 읽거나 새 섬을 탐험해요.',
    label: '오늘의 결과 다시 보기', icon: 'check', disabled: false,
  } : { ...base, label: '오늘의 배움 마무리' };
  const fresh = s.regions.reduce((sum, r) => sum + (r.grades.find((g) => g.id === s.settings.difficulty)?.fresh ?? 0), 0);
  const recoveries = s.recovery.filter((c) => !c.archived && c.difficulty === s.settings.difficulty);
  if (!fresh && !recoveries.some((c) => c.ready)) return {
    ...base, action: 'nav', label: '모은 카드 다시 읽기', disabled: false,
    title: recoveries.length ? '발견이 다시 열리기를 기다려요' : '이 난도의 카드를 모두 모았어요',
    description: recoveries.length
      ? '대기 중인 카드는 아래에서 확인해요. 다른 난도의 섬도 둘러볼까요?'
      : '난도를 바꿔 새 카드를 만나거나 모은 지식을 다시 읽어보세요.',
  };
  return base;
}
export function home(ctx) {
  const s = ctx.state, d = s.daily, hero = dailyHero(s);
  return `<section class="village-hero">
    <div class="hero-copy"><h1 tabindex="-1">${hero.title}</h1><p>${hero.description}</p>
      <button class="button primary" data-action="${hero.action}" ${hero.action === 'nav' ? 'data-view="cards"' : ''} ${hero.disabled ? 'disabled' : ''}>${hero.label} ${ctx.icon(hero.icon)}</button>
    </div>
    <div class="village-art"><img src="/assets/village.webp" alt="책방과 부두가 있는 바람길 마을">${ctx.character({ size: 'village-explorer' })}<button class="dock-pin" data-action="nav" data-view="islands">${ctx.icon('boat')} 섬 탐험</button></div>
  </section>
  ${d?.completed && d.takeaway ? `<section class="daily-memory" aria-label="오늘의 배움"><span class="memory-mark" aria-hidden="true">✦</span><div><p class="eyebrow">오늘 내 것이 된 지식</p><h2>${ctx.esc(d.title)}</h2><p>${ctx.esc(d.takeaway)}</p></div><button class="text-button" data-action="daily">다시 읽기 ${ctx.icon('arrow')}</button></section>` : ''}
  ${growth(ctx)}
  ${s.legacyActive ? '<div class="resume-banner legacy-notice"><div><strong>업데이트 전 탐험도 보관했어요.</strong><p>기존 문제와 답, 보유 카드는 사라지지 않아요.</p></div><button class="button secondary small-button" data-action="legacy-resume">이전 탐험 이어가기</button></div>' : ''}
  <section class="daily-preferences" aria-label="오늘의 카드 난도"><div><h2>나의 탐험 속도</h2><p>${d ? '오늘 카드는 유지돼요. 변경은 다음 날부터 적용해요.' : '세 섬 중 한 곳의 랜덤 카드를 이 난도로 만나요.'}</p></div>${difficultyPicker(ctx, 'difficulty', s.settings.difficulty)}</section>
  ${!s.lives.available ? emptyLife(ctx) : ''}
  <div class="section-top section-space"><div><h2>더 궁금한 날에는</h2><p class="small muted">세 섬에서 나만의 발견을 이어가요.</p></div><button class="text-button" data-action="nav" data-view="islands">모든 섬 보기</button></div><div class="mini-islands">${s.regions.map((r) => `<button class="mini-island ${r.id}" data-action="map-region" data-region="${r.id}"><img src="${r.image}" alt=""><div><span class="eyebrow">${r.domain}</span><h3>${r.name}</h3><p>모은 카드 ${r.owned} / ${r.total}</p></div></button>`).join('')}</div>
  <section class="collection-trail"><div><h2>차곡차곡 쌓이는 나의 발견</h2><p>이번 탐험 ${s.collection.filter((card) => card.owned).length}/${s.collection.length}장${s.archiveCards?.length ? ` · 이전 탐험 ${s.archiveCards.length}장 보관` : ' · 다음 발견은 어디에 있을까요?'}</p></div><button class="button secondary" data-action="nav" data-view="cards">도감 펼치기</button></section>${recovery(ctx)}`;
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
    ? '열어둔 발견을 먼저 마쳐주세요.'
    : progress.complete
      ? '이 섬의 체험 카드를 모두 모았어요. 도감에서 다시 읽어보세요.'
      : !s.lives.available
        ? '오늘의 라이프를 모두 썼어요. 새 물음표는 내일 열려요.'
        : !progress.fresh
          ? '새 물음표를 모두 만났어요. 아래의 다시 만나볼 카드를 살펴보세요.'
          : '물음표를 고르면 탐험가가 그곳으로 걸어가요.';
  return `<div class="world-title"><div><span class="world-domain">${r.domain}</span><h1 tabindex="-1">${r.name}</h1><p>${world.subtitle}</p></div><span class="world-progress">${r.owned} / ${r.total} 발견</span></div>
    <div class="island-tabs" role="group" aria-label="탐험할 섬">${s.regions.map((x) => `<button class="filter ${r.id === x.id ? 'selected' : ''}" aria-label="${x.name}, ${x.domain}" aria-pressed="${r.id === x.id}" data-action="map-region" data-region="${x.id}">${x.short}</button>`).join('')}</div>
    ${s.activeEncounter ? '<div class="resume-banner"><p>먼저 열어둔 문제를 이어가거나 문제 안에서 마쳐주세요.</p><button class="button secondary" data-action="resume">발견 이어가기</button></div>' : ''}
    ${islandCompletion(ctx, r, progress)}
    <div class="exploration-layout"><section class="explore-map walking-map ${r.id}" aria-label="${r.name} 탐험">
      <div class="map-heading"><div><span class="eyebrow">${r.domain}</span><h2>${r.name}</h2></div><p>체험 카드 ${r.owned}/${r.total}${progress.complete ? '<br><span class="small">수집 완료</span>' : ''}</p></div>
      <p class="walk-status" data-walk-status role="status">${status}</p>
      <div class="island-playfield"><img class="map-island-art" src="${r.image}" alt="${world.landmarks.join(', ')}이 있는 ${r.name}" width="900" height="900">
        <div class="map-explorer" aria-hidden="true">${ctx.character({ size: 'map-avatar' })}<span class="walking-shadow"></span></div>
        ${positions
          .map(({ d, node }) => {
            const g = r.grades.find((g) => g.id === d.id),
              collected = g.total > 0 && g.owned >= g.total,
              blocked = !g.fresh || !s.lives.available || s.activeEncounter;
            return `<button class="question-node node-${node} grade-${d.id}${collected ? ' collected' : ''}" data-action="node" data-region="${r.id}" data-difficulty="${d.id}" data-node="${node}" aria-label="${d.label} 물음표 ${(node % 2) + 1} · ${collected ? '수집 완료' : !g.fresh ? '새 발견 없음, 아래 다시 만나볼 카드에서 계속해요' : `${g.fresh}개의 새 문제`}" ${blocked ? 'disabled' : ''}><strong aria-hidden="true">${collected ? '✓' : !g.fresh ? '·' : '?'}</strong><span>${d.label}${collected ? ' 완료' : !g.fresh ? ' 대기' : ` ${(node % 2) + 1}`}</span></button>`;
          })
          .join('')}
      </div><div class="world-landmarks" aria-label="섬의 명소">${world.landmarks.map((place) => `<span>${place}</span>`).join('')}</div><div class="walk-instruction">${progress.complete ? '모은 카드는 도감에서 다시 읽을 수 있어요.' : !progress.fresh ? '미수집 카드는 아래의 다시 만나볼 카드에서 확인해요.' : '<span aria-hidden="true">✧</span> 물음표를 고르면 그곳에서 발견을 만나요.'}</div>
    </section>
    <aside class="exploration-journal"><h2>탐험 수첩</h2><p class="small muted">${progress.complete ? '이 섬의 체험 카드를 모두 모았어요.' : progress.fresh ? '색은 문제의 난도예요.<br>어느 물음표가 궁금한가요?' : '새 물음표를 모두 만났어요.<br>미수집 카드는 다시 만나볼 카드에서 확인해요.'}</p>
      <div class="map-legend">${r.grades.map((g) => `<div>${badge(g.id)}<span>${g.total > 0 && g.owned >= g.total ? '수집 완료' : `새 발견 ${g.fresh}개`}</span><small>수집 ${g.owned}/${g.total}</small></div>`).join('')}</div>
      <p class="small muted map-note">위치는 문제의 고정 주소가 아니에요. 같은 색은 같은 추첨 조건이며, 이번 체험은 섬마다 ${r.total}장을 준비했어요.</p>
    </aside></div>${!s.lives.available ? emptyLife(ctx) : ''}${recovery(ctx)}`;
}

function result(ctx) {
  const e = ctx.encounter,
    s = ctx.state,
    q = e.card,
    r = reg(ctx, q.regionId),
    won = e.phase === 'won';
  return `<section class="single-result">
    <h1 tabindex="-1">${won ? '카드 한 장을 모았어요!' : '새로운 배움이 남았어요'}</h1>
    <div class="single-result-layout">
      <div class="result-card">${won ? collectible(ctx, q, { large: true }) : `<div class="unwon-card">${collectible(ctx, q, { large: true, missing: true })}<span>수집은 다음 도전에</span></div>`}</div>
      <article class="knowledge-reveal">
        <p class="correct-answer"><span>정답</span> ${ctx.esc(e.choices[e.correct])}</p>
        ${e.learning?.oneLine ? `<div class="result-takeaway"><h2>오늘 배운 한 줄</h2><p>${ctx.esc(e.learning.oneLine)}</p></div>` : ''}
        ${e.learning?.example ? `<section class="result-example"><h3>이럴 때 떠올려요</h3><p>${ctx.esc(e.learning.example)}</p></section>` : ''}
        ${e.confusion ? `<section class="result-example result-confusion"><h3>헷갈리기 쉬워요</h3><p>${ctx.esc(e.confusion)}</p></section>` : ''}
        <details class="result-details"><summary>해설과 출처</summary><div class="result-details-body">
          <div class="section-top">${badge(q.difficulty)}<span class="tag">${r.domain}</span></div>
          <h2>${ctx.esc(e.prompt)}</h2>${knowledgeReveal(ctx, e, { includeOneLine: false })}${sourceLinks(ctx, e)}
        </div></details>
        ${!won ? `<p class="small muted" data-countdown="${e.retryAt}">${ctx.esc(retryStatus({ retryAt: e.retryAt, now: s.serverTime, lives: s.lives.available, active: Boolean(s.activeEncounter) }).text)}</p><p class="small muted">같은 카드는 그날 라이프를 최대 1개만 써요. 대기와 라이프 충전은 별개예요.</p>` : ''}
      </article>
      <div class="result-toolbar">
        <div class="immediate-reward"><div><strong>${e.acknowledged ? '받은 보상 ' : ''}+${e.reward.points ?? 0}P</strong><span>+${e.reward.xp ?? 0}XP · ${e.acknowledged ? '지급 완료' : e.reward.card ? '새 카드 1장' : '학습 기록 저장'} · ${s.lives.available}/3 라이프</span></div>${won ? '<button class="text-button result-collection-link" data-action="finish" data-next="cards">도감 보기 →</button>' : ''}</div>
        <div class="result-actions" role="group" aria-label="배움 마무리">
          <button class="button primary" data-action="finish" data-next="islands">${s.lives.available ? '섬 탐험 계속' : '섬 지도 보기'} ${ctx.icon('arrow')}</button>
          <button class="button secondary" data-action="finish" data-next="home">마을로</button>
        </div>
      </div>
    </div>
  </section>`;
}

export function encounter(ctx, { inSheet = false } = {}) {
  const e = ctx.encounter;
  if (!e)
    return `${ctx.heading('새로운 발견', '발견을 불러오고 있어요.')}<button class="button secondary" data-action="reload">다시 연결하기</button>`;
  if (e.phase === 'abandoned')
    return `${ctx.heading('잠시 쉬어가는 발견', '다음에 다시 만나도 좋아요.', '미완료 카드는 다시 만나볼 카드에 남아 있어요.')}<button class="button primary" data-action="nav" data-view="islands">물음표로 돌아가기</button>`;
  const q = e.card,
    r = reg(ctx, q.regionId);
  const daily = e.mode.startsWith('daily');
  const hint = e.phase === 'hint';
  const header = inSheet ? '' : `<div class="encounter-header">
    <button class="text-button" data-action="nav" data-view="${daily ? 'home' : 'islands'}">${ctx.icon('back')} ${daily ? '마을로' : '지도로'}</button>
    <span>${e.archived ? '이전 탐험에서 보관한 문제' : daily ? '오늘의 퀴즈' : ctx.esc(r.name)}</span>
  </div>`;
  if (['won', 'lost', 'revealed'].includes(e.phase)) return header + result(ctx);
  return `${header}<section class="lesson-layout discovery-lesson"><article class="question-panel">
    <div class="section-top">${badge(q.difficulty)}<span class="question-count question-topic">${ctx.esc(questionTitle(q))}</span></div>
    <p class="question-life-rule">${hint ? '힌트 재도전은 무료 · 한 번 더 답할 수 있어요' : '오답 시 카드당 하루 최대 1라이프 · 힌트 재도전은 무료'}</p>
    <h1 tabindex="-1">${ctx.esc(e.prompt)}</h1>
    ${hint ? `<section class="thinking-hint" aria-labelledby="feedback-heading"><h2 id="feedback-heading" tabindex="-1">다시 생각할 힌트</h2><p class="hint-excluded">${e.answers.map((i) => String.fromCharCode(65 + i)).join(', ')}번은 정답이 아니에요.</p><p>${ctx.esc(e.hint)}</p><span class="hint-protection">라이프를 더 쓰지 않고 한 번 더 답할 수 있어요.</span></section>` : ''}
    <div class="choices">${e.choices.map((c, i) => `<button class="choice ${e.answers.includes(i) ? 'incorrect' : ''}" data-action="explore-answer" data-choice="${i}" ${e.answers.includes(i) ? 'disabled' : ''}><span class="choice-letter">${String.fromCharCode(65 + i)}</span><span>${ctx.esc(c)}${e.answers.includes(i) ? '<small class="choice-feedback">선택한 오답</small>' : ''}</span></button>`).join('')}</div>
    ${hint ? '<button class="text-button centered" data-action="reveal">정답과 해설을 보고 마치기</button>' : `<p class="question-note">첫 오답에는 힌트를 받아요. 같은 카드는 하루에 라이프를 최대 1개 써요.</p>
    <button class="text-button centered" data-action="leave">미완료로 남기고 지도 보기</button>`}
  </article></section>`;
}
export function cards(ctx) {
  return renderCollection(ctx, collectible);
}
export function cardDetail(ctx, c) {
  const pending = ctx.state.recovery.find((x) => x.id === c.id),
    ready = pending?.ready;
  return `<p class="eyebrow">나의 지식 카드</p><h2>${ctx.esc(c.title)}</h2>${collectible(ctx, c, { missing: !c.owned })}<p class="small muted">${c.owned ? (c.assisted ? '힌트와 함께 얻은 나의 카드예요.' : '정답으로 얻은 나의 카드예요.') : '정답을 맞히면 이 카드를 모을 수 있어요.'}</p>${c.explanation ? `${knowledgeReveal(ctx, c)}${sourceLinks(ctx, c)}` : '<p class="small muted">문제를 마치면 정답과 해설을 볼 수 있어요.</p>'}${pending ? `<p data-countdown="${pending.retryAt}">${retryStatus({ retryAt: pending.retryAt, now: ctx.state.serverTime, lives: ctx.state.lives.available, active: Boolean(ctx.state.activeEncounter) }).text}</p><button class="button primary wide" data-action="recover" data-card="${c.id}" data-encounter="${c.recoveryEncounterId ?? ''}" data-ready-at="${pending.retryAt}" ${!ready || !ctx.state.lives.available || ctx.state.activeEncounter ? 'disabled' : ''}>같은 카드 다시 도전</button>` : !c.owned ? `<button class="button secondary wide" data-action="map-region" data-region="${c.regionId}">이 섬의 물음표로 →</button>` : ''}`;
}
