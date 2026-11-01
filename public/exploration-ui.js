import { badge, gradeLabel } from './adventure-ui.js';
import { cardArt } from './card-art.js';
import { retryStatus, islandProgress } from './experience-state.js';
const reg = (ctx, id) => ctx.state.regions.find((r) => r.id === id);
const formatSource = (ctx, s) =>
  `<a class="source" href="${ctx.esc(s.url)}" target="_blank" rel="noopener noreferrer">출처: ${ctx.esc(s.label)} ↗</a><span class="source-date">확인 ${ctx.esc(s.checkedAt)}</span>`;
export function collectible(ctx, c, { large = false, missing = false } = {}) {
  return `<div class="collectible grade-${c.difficulty} ${large ? 'large-card' : ''} ${missing ? 'sealed-card' : ''}"><div class="collectible-top"><span>VEREUM</span><span>No.${String(c.number).padStart(3, '0')}</span></div><div class="collectible-art"><img class="card-landscape" src="${reg(ctx, c.regionId).image}" alt="" loading="lazy"><span class="card-motif">${cardArt(c.theme)}</span></div><div class="collectible-bottom"><span class="eyebrow">${ctx.esc(reg(ctx, c.regionId).domain)}</span><h2>${ctx.esc(c.title)}</h2>${badge(c.difficulty)}<span class="card-status">${missing ? '아직 모으지 않은 카드' : '내 도감의 작은 발견'}</span></div>${missing ? '<span class="card-sealed-mark" aria-hidden="true">✦</span>' : ''}</div>`;
}
function difficultyPicker(ctx, action, current) {
  return `<div class="filters" role="group" aria-label="오늘의 카드 난도">${ctx.state.difficulties.map((d) => `<button class="filter ${current === d.id ? 'selected' : ''}" aria-pressed="${current === d.id}" data-action="${action}" data-difficulty="${d.id}">${d.label}</button>`).join('')}</div>`;
}
export function onboarding(ctx) {
  return `<main class="onboarding"><div class="welcome-art"><img class="welcome-world" src="/assets/village.webp" alt="푸른 바다 위 탐험가 마을"><span class="brand">VEREUM<span>✦</span></span><div class="welcome-copy"><p class="eyebrow">하루 하나의 발견</p><h1 tabindex="-1">오늘 하나,<br>새롭게 알아가는 즐거움.</h1><p>한 문제의 발견이 카드 한 장으로.<br>더 궁금한 날엔 섬의 물음표를 골라요.</p></div></div><section class="welcome-form"><p class="eyebrow">모험의 시작</p><h2>누구와 떠나볼까요?</h2><p class="muted">처음 확정한 탐험가는 바꿀 수 없어요.<br>옷과 소품은 모험하며 자유롭게 꾸며요.</p><div class="avatar-options">${['male', 'female'].map((a) => `<button class="avatar-option ${ctx.selectedAvatar === a ? 'selected' : ''}" aria-pressed="${ctx.selectedAvatar === a}" data-action="choose-avatar" data-avatar="${a}">${ctx.character({ avatar: a, outfit: 'base', accessory: null, size: 'selection' })}<span>${a === 'male' ? '남성형' : '여성형'}</span><i>${ctx.selectedAvatar === a ? '✓' : '○'}</i></button>`).join('')}</div><p class="label">첫 카드는 어떤 난도로?</p>${difficultyPicker(ctx, 'initial-difficulty', ctx.selectedDifficulty)}<p class="small muted">기초부터 천천히, 또는 조금 더 어렵게.<br>추천 진단은 준비 중이며 지금은 직접 고를 수 있어요.</p><button class="button primary wide" data-action="begin">이 탐험가로 시작하기 ${ctx.icon('arrow')}</button><p class="welcome-note">하루 라이프 3개 · 정답이면 그대로 · 힌트 한 번 더</p><button class="text-button" data-action="about">기록은 어디에 저장되나요?</button></section></main>`;
}
function recovery(ctx) {
  const items = ctx.state.recovery;
  if (!items.length) return '';
  return `<section class="recovery-board"><div class="section-top"><h2>다시 만나볼 카드</h2><span class="tag">같은 카드는 그날 최대 1라이프</span></div><p class="muted small">${ctx.state.lives.available ? '오답 카드는 종료 10분 뒤, 라이프가 남아 있으면 다시 도전해요.' : '오늘의 라이프를 모두 썼어요. 새 도전은 내일 라이프 충전 후 열려요.'}</p><div class="recovery-list">${items.map((c) => `<article class="recovery-item">${badge(c.difficulty)}<div><strong>${ctx.esc(c.title)}</strong><span data-countdown="${c.retryAt}">${retryStatus({ retryAt: c.retryAt, now: ctx.state.serverTime, lives: ctx.state.lives.available, active: Boolean(ctx.state.activeEncounter) }).text}</span></div><button class="button secondary small-button" data-action="recover" data-card="${c.id}" data-ready-at="${c.retryAt}" ${!c.ready || !ctx.state.lives.available || ctx.state.activeEncounter ? 'disabled' : ''}>${c.ready ? '다시 도전' : '기다리는 중'}</button></article>`).join('')}</div><p class="small muted">10분 대기는 라이프 충전과 별개예요. 라이프가 0이면 내일 새 라이프로 시작해요.</p></section>`;
}
export function home(ctx) {
  const s = ctx.state,
    d = s.daily,
    active = s.activeEncounter;
  const label = active
    ? '열어둔 발견 이어가기'
    : d
      ? d.completed
        ? '오늘의 결과 다시 보기'
        : '오늘의 배움 마무리'
      : '오늘의 카드 열기';
  const blocked = !d && !s.lives.available && !active;
  return `${ctx.heading('오늘의 작은 모험', d?.completed ? '오늘의 배움을 마쳤어요.' : '오늘은 어떤 발견이 기다릴까요?')}
  ${active ? `<div class="resume-banner"><div><strong>${active.phase === 'hint' ? '힌트와 함께 한 번 더 생각해볼까요?' : '열어둔 발견이 있어요.'}</strong><p>문제와 선택한 답은 그대로 보관했어요.</p></div><button class="button secondary" data-action="resume">발견 이어가기</button></div>` : ''}
  ${s.legacyActive ? '<div class="resume-banner legacy-notice"><div><strong>업데이트 전 탐험도 보관했어요.</strong><p>기존 문제와 답, 보유 카드는 사라지지 않아요.</p></div><button class="button secondary small-button" data-action="legacy-resume">이전 탐험 이어가기</button></div>' : ''}
  <section class="village-hero"><div class="hero-copy"><span class="tag">${d?.completed ? '오늘의 발견 완료' : '하루 하나의 상식'}</span><h2>${d?.completed ? '오늘의 작은 배움이<br>내 세계에 남았어요.' : '새로운 세상을<br>한 장씩 모아요.'}</h2><p>${d?.completed ? '다음 호기심은 어느 섬에 있을까요?' : '가볍게 한 문제.<br>오늘의 호기심이 다음 섬으로 이어져요.'}</p><button class="button primary" data-action="${active ? 'resume' : 'daily'}" ${blocked ? 'disabled' : ''}>${label} ${ctx.icon(d?.completed ? 'check' : 'arrow')}</button><p class="hero-note">${d ? '오늘 열린 카드는 그대로 이어져요.' : '카드를 열어 문제를 만나고, 정답으로 수집해요.'}</p></div><div class="village-art"><img src="/assets/village.webp" alt="책방과 부두가 있는 바람길 마을">${ctx.character({ size: 'village-explorer' })}<button class="dock-pin" data-action="nav" data-view="islands">${ctx.icon('boat')} 섬 탐험</button></div></section>
  <section class="daily-preferences" aria-label="오늘의 카드 난도"><div><h2>나의 탐험 속도</h2><p>${d ? '오늘 카드는 유지돼요. 변경은 다음 날부터 적용해요.' : '세 섬 중 한 곳의 랜덤 카드를 이 난도로 만나요.'}</p></div>${difficultyPicker(ctx, 'difficulty', s.settings.difficulty)}</section>
  ${!s.lives.available ? emptyLife(ctx) : ''}
  <div class="section-top section-space"><div><h2>더 궁금한 날에는</h2><p class="small muted">세 섬에서 나만의 발견을 이어가요.</p></div><button class="text-button" data-action="nav" data-view="islands">모든 섬 보기</button></div><div class="mini-islands">${s.regions.map((r) => `<button class="mini-island ${r.id}" data-action="map-region" data-region="${r.id}"><img src="${r.image}" alt=""><div><span class="eyebrow">${r.domain}</span><h3>${r.name}</h3><p>모은 카드 ${r.owned} / ${r.total}</p></div></button>`).join('')}</div>
  <section class="collection-trail"><div><h2>차곡차곡 쌓이는 나의 발견</h2><p>모은 카드 ${s.cards.length}장 · 다음 발견은 어디에 있을까요?</p></div><button class="button secondary" data-action="nav" data-view="cards">도감 펼치기</button></section>${recovery(ctx)}`;
}
function emptyLife() {
  return '<div class="life-empty"><h2>오늘의 새로운 도전은 여기까지</h2><p>라이프를 모두 썼어요. 내일 한국 시간 0시에 3개로 충전돼요.<br>이미 연 문제의 힌트와 해설, 보유 카드는 계속 볼 수 있어요.</p><p class="small muted">추가 라이프·무제한 이용권은 아직 준비 중이며 실제 결제는 없어요.</p></div>';
}
function islandCompletion(ctx, region, progress) {
  if (!progress.complete) return '';
  const next = progress.nextRegion;
  return `<section class="island-completion" aria-label="체험 수집 완료">
    <div><h2>${progress.allComplete ? '이번 체험의 모든 카드를 모았어요!' : `${ctx.esc(region.name)} 체험 수집 완료`}</h2>
      <p>${progress.allComplete ? `총 ${ctx.state.collection.length}장의 발견이 도감에 쌓였어요.` : `이 섬의 체험 카드 ${region.total}장을 모두 모았어요.`} 모은 카드는 도감에서 다시 읽을 수 있어요.</p></div>
    <div class="island-completion-actions">
      ${next ? `<button class="button primary" data-action="map-region" data-region="${next.id}">다음 섬: ${ctx.esc(next.short)}</button>` : ''}
      <button class="button ${next ? 'secondary' : 'primary'}" data-action="nav" data-view="cards">모은 카드 보기</button>
    </div></section>`;
}

export function islands(ctx) {
  const s = ctx.state,
    r = reg(ctx, ctx.selectedIsland),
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
  return `${ctx.heading('나의 다음 호기심', progress.complete ? '체험 카드 수집을 마쳤어요.' : progress.fresh ? '어느 물음표가 끌리나요?' : '다시 만날 카드를 살펴볼까요?')}
    <div class="island-tabs" role="group" aria-label="탐험할 섬">${s.regions.map((x) => `<button class="filter ${r.id === x.id ? 'selected' : ''}" aria-pressed="${r.id === x.id}" data-action="map-region" data-region="${x.id}">${x.domain} · ${x.short}</button>`).join('')}</div>
    ${s.activeEncounter ? '<div class="resume-banner"><p>먼저 열어둔 문제를 이어가거나 문제 안에서 마쳐주세요.</p><button class="button secondary" data-action="resume">발견 이어가기</button></div>' : ''}
    ${islandCompletion(ctx, r, progress)}
    <div class="exploration-layout"><section class="explore-map walking-map ${r.id}" aria-label="${r.name} 탐험">
      <div class="map-heading"><div><span class="eyebrow">${r.domain}</span><h2>${r.name}</h2></div><p>체험 카드 ${r.owned}/${r.total}${progress.complete ? '<br><span class="small">수집 완료</span>' : ''}</p></div>
      <p class="walk-status" data-walk-status role="status">${status}</p>
      <div class="island-playfield"><img class="map-island-art" src="${r.image}" alt="길과 부두로 이어진 ${r.name}">
        <div class="map-explorer" aria-hidden="true">${ctx.character({ size: 'map-avatar' })}<span class="walking-shadow"></span></div>
        ${positions
          .map(({ d, node }) => {
            const g = r.grades.find((g) => g.id === d.id),
              collected = g.total > 0 && g.owned >= g.total,
              blocked = !g.fresh || !s.lives.available || s.activeEncounter;
            return `<button class="question-node node-${node} grade-${d.id}${collected ? ' collected' : ''}" data-action="node" data-region="${r.id}" data-difficulty="${d.id}" data-node="${node}" aria-label="${d.label} 물음표 ${(node % 2) + 1} · ${collected ? '수집 완료' : `${g.fresh}개의 새 문제`}" ${blocked ? 'disabled' : ''}><strong aria-hidden="true">${collected ? '✓' : '?'}</strong><span>${d.label}${collected ? '' : ` ${(node % 2) + 1}`}</span></button>`;
          })
          .join('')}
      </div><div class="walk-instruction">${progress.complete ? '모은 카드는 도감에서 다시 읽을 수 있어요.' : !progress.fresh ? '미수집 카드는 아래의 다시 만나볼 카드에서 확인해요.' : '<span aria-hidden="true">✧</span> 물음표 선택 → 걸어서 발견 → 문제 카드 열기'}</div>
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
    <p class="eyebrow">${won ? '나만의 새로운 발견' : '오늘의 배움'}</p>
    <h1 tabindex="-1">${won ? '카드 한 장을 모았어요!' : '오늘 하나, 새롭게 알아갔어요.'}</h1>
    <p class="muted">${won ? (e.sequence > 1 ? '힌트와 함께 찾은 답도 같은 빛깔로 남아요.' : '정답 하나가 내 도감의 한 장이 됐어요.') : '카드는 다시 도전할 수 있어요. 지금은 정답과 이유를 함께 알아가요.'}</p>
    <div class="single-result-layout">
      <div class="result-toolbar">
        <div class="immediate-reward"><strong>${e.acknowledged ? '받은 보상 ' : ''}+${e.reward.points ?? 0}P</strong><span>${e.acknowledged ? '지급 완료' : e.reward.card ? '새 카드 1장' : '학습 기록 저장'} · ${s.lives.available}/3 라이프</span></div>
        <p class="result-note">정답과 해설은 아래에서 읽어보세요.</p>
        <div class="result-actions" role="group" aria-label="배움 마무리">
          <button class="button primary" data-action="finish" data-next="islands">${s.lives.available ? '섬 탐험 계속' : '섬 지도 보기'} ${ctx.icon('arrow')}</button>
          <button class="button secondary" data-action="finish" data-next="home">마을로</button>
        </div>
      </div>
      <div class="result-card">${won ? collectible(ctx, q, { large: true }) : `<div class="unwon-card">${collectible(ctx, q, { large: true, missing: true })}<span>수집은 다음 도전에</span></div>`}</div>
      <article class="knowledge-reveal"><div class="section-top">${badge(q.difficulty)}<span class="tag">${r.domain}</span></div>
        <h2>${ctx.esc(e.prompt)}</h2><p class="correct-answer"><span>정답</span> ${ctx.esc(e.choices[e.correct])}</p><p>${ctx.esc(e.explanation)}</p>${formatSource(ctx, e.source)}
        ${!won ? `<p class="small muted" data-countdown="${e.retryAt}">${ctx.esc(retryStatus({ retryAt: e.retryAt, now: s.serverTime, lives: s.lives.available, active: Boolean(s.activeEncounter) }).text)}</p><p class="small muted">같은 카드는 그날 라이프를 최대 1개만 써요. 대기와 라이프 충전은 별개예요.</p>` : ''}
      </article>
    </div>
  </section>`;
}

export function encounter(ctx) {
  const e = ctx.encounter,
    s = ctx.state;
  if (!e)
    return `${ctx.heading('새로운 발견', '발견을 불러오고 있어요.')}<button class="button secondary" data-action="reload">다시 연결하기</button>`;
  if (e.phase === 'abandoned')
    return `${ctx.heading('잠시 쉬어가는 발견', '다음에 다시 만나도 좋아요.', '미완료 카드는 다시 만나볼 카드에 남아 있어요.')}<button class="button primary" data-action="nav" data-view="islands">물음표로 돌아가기</button>`;
  const q = e.card,
    r = reg(ctx, q.regionId);
  if (['won', 'lost', 'revealed'].includes(e.phase)) return result(ctx);
  return `<div class="lesson-top"><button class="text-button" data-action="${e.phase === 'hint' ? 'reveal' : 'leave'}">${e.phase === 'hint' ? '정답 해설을 보고 마치기' : '← 나중에 만나기 · 지도'}</button><span class="tag">${e.mode.startsWith('daily') ? '오늘의 퀴즈' : e.mode === 'recovery' ? '다시 만나는 카드' : '물음표의 발견'} · 한 문제</span></div><section class="lesson-layout discovery-lesson"><aside class="lesson-scene ${r.id}"><img src="${r.image}" alt="${r.name}의 풍경"><div><span class="eyebrow">${r.domain}</span><h2>${r.name}</h2><p>이 발견이 어떤 카드가 될까요?</p></div>${ctx.character({ size: 'lesson-avatar' })}</aside><article class="question-panel"><div class="section-top">${badge(q.difficulty)}<span class="question-count">${e.phase === 'hint' ? '힌트 기회' : '첫 도전'}</span></div><p class="eyebrow question-topic">${ctx.esc(q.title)}</p><h1 tabindex="-1">${ctx.esc(e.prompt)}</h1>${e.phase === 'hint' ? `<section class="thinking-hint" aria-label="다시 생각할 힌트"><span class="eyebrow">다시 생각할 힌트</span><h2 id="feedback-heading" tabindex="-1">다른 관점으로 한 번 더 생각해볼까요?</h2><p>${ctx.esc(e.hint)}</p><span class="hint-protection">추가 라이프 차감 없이 한 번 더 답할 수 있어요.</span></section>` : ''}<div class="choices">${e.choices.map((c, i) => `<button class="choice ${e.answers.includes(i) ? 'incorrect' : ''}" data-action="explore-answer" data-choice="${i}" ${e.answers.includes(i) ? 'disabled' : ''}><span class="choice-letter">${String.fromCharCode(65 + i)}</span><span>${ctx.esc(c)}</span></button>`).join('')}</div>${e.phase === 'hint' ? '<button class="text-button centered" data-action="reveal">정답과 해설을 보고 마칠래요</button>' : ''}${e.phase === 'hint' ? '' : '<p class="question-note">정답이면 즉시 카드 한 장. 첫 오답에는 힌트가 나타나요.<br>같은 카드는 그날 라이프를 최대 1개만 써요.</p>'}</article></section>`;
}
export function cards(ctx) {
  const s = ctx.state,
    list = s.collection.filter(
      (c) =>
        (ctx.filter === 'all' || c.regionId === ctx.filter) &&
        (ctx.gradeFilter === 'all' ||
          (ctx.gradeFilter === 'missing' && !c.owned) ||
          (ctx.gradeFilter === 'owned' && c.owned) ||
          c.difficulty === ctx.gradeFilter),
    );
  return `${ctx.heading('나의 발견 기록', '한 문제, 한 장의 발견.', '정답으로 모은 카드가 차곡차곡 남아요. 카드 뒷면에서 배운 내용을 다시 읽어요.')}<div class="collection-summary"><div><strong>${s.cards.length}<small> / ${s.collection.length}</small></strong><span>이번 체험 카드</span></div><div><strong>${s.legacyCards.length}</strong><span>보존된 이전 카드</span></div><button class="button secondary" data-action="nav" data-view="islands">물음표에서 카드 찾기 →</button></div><div class="filters" role="group" aria-label="카드 분야">${[['all', '모든 분야'], ...s.regions.map((r) => [r.id, r.domain])].map(([id, n]) => `<button class="filter ${ctx.filter === id ? 'selected' : ''}" aria-pressed="${ctx.filter === id}" data-action="filter" data-filter="${id}">${n}</button>`).join('')}</div><div class="filters" role="group" aria-label="카드 난도와 보유">${[['all', '전체'], ['owned', '보유'], ['missing', '미수집'], ...s.difficulties.map((d) => [d.id, d.label])].map(([id, n]) => `<button class="filter ${ctx.gradeFilter === id ? 'selected' : ''}" aria-pressed="${ctx.gradeFilter === id}" data-action="grade-filter" data-filter="${id}">${n}</button>`).join('')}</div><div class="collectible-grid">${list.map((c) => `<button class="card-button" data-action="explore-card" data-card="${c.id}" aria-label="${gradeLabel(c.difficulty)} ${ctx.esc(c.title)} ${c.owned ? '보유 카드' : '미수집 카드'}">${collectible(ctx, c, { missing: !c.owned })}</button>`).join('')}</div>${!list.length ? '<section class="empty"><h2>이 조건의 카드가 아직 없어요</h2><button class="button secondary" data-action="grade-filter" data-filter="all">모든 카드 보기</button></section>' : ''}${s.legacyCards.length ? `<section class="recovery-board"><h2>이전 탐험의 도감도 그대로</h2><p class="small muted">기존 개념 카드·등급·포인트·소유품을 보존했어요. 새 문제별 카드와 별도로 보여드려요.</p><div class="legacy-card-list">${s.legacyCards.map((c) => `<button class="button secondary small-button" data-action="legacy-card" data-card="${c.id}">${ctx.esc(c.title)} · ${gradeLabel(c.grade)}</button>`).join('')}</div></section>` : ''}`;
}
export function cardDetail(ctx, c) {
  const pending = ctx.state.recovery.find((x) => x.id === c.id),
    ready = pending?.ready;
  return `<p class="eyebrow">나의 지식 카드</p><h2>${ctx.esc(c.title)}</h2>${collectible(ctx, c, { missing: !c.owned })}<p class="small muted">${c.owned ? (c.assisted ? '힌트와 함께 얻은 나의 카드예요.' : '정답으로 얻은 나의 카드예요.') : '정답을 맞히면 이 카드를 모을 수 있어요.'}</p>${c.explanation ? `<p>${ctx.esc(c.explanation)}</p>${formatSource(ctx, c.source)}` : '<p class="small muted">문제를 마치면 정답과 해설을 볼 수 있어요.</p>'}${pending ? `<p data-countdown="${pending.retryAt}">${retryStatus({ retryAt: pending.retryAt, now: ctx.state.serverTime, lives: ctx.state.lives.available, active: Boolean(ctx.state.activeEncounter) }).text}</p><button class="button primary wide" data-action="recover" data-card="${c.id}" data-ready-at="${pending.retryAt}" ${!ready || !ctx.state.lives.available || ctx.state.activeEncounter ? 'disabled' : ''}>같은 카드 다시 도전</button>` : !c.owned ? `<button class="button secondary wide" data-action="map-region" data-region="${c.regionId}">이 섬의 물음표로 →</button>` : ''}`;
}
