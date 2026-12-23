// 화면 그리기 전담 파일이에요. 서버에서 받은 데이터를 넣으면 HTML 문자열만 돌려줘요(순수 함수).
// 인라인 style·script는 절대 쓰지 않아요(서버 보안 정책 style-src 'self'). 사용자 글은 항상 esc()로 감싸요.
import { CATEGORIES, TIERS, escapeHtml as esc, cardBack, cardFront, emptySlot, cardNumber, ownArt } from './edition-card.js';
import { accountPanel } from './account-screens.js';

export const REGION_ORDER = ['economics', 'finance', 'investment', 'civil-law', 'psychology', 'korean-history', 'world-history', 'world-geography', 'astronomy', 'biology'];
const DAYS = ['월', '화', '수', '목', '금', '토', '일']; // 한 주 막대는 월요일부터
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']; // Date.getUTCDay() 순서
const DAY = 86_400_000;

export const dateLabel = (day) => {
  const d = new Date(`${day}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${WEEKDAY[d.getUTCDay()]}요일`;
};
export const dayOfMonth = (day) => Number(day.slice(8));
export const greeting = (hour) => (hour < 11 ? '좋은 아침이에요' : hour < 18 ? '안녕하세요' : '좋은 저녁이에요');

// 문제 글을 "상황"과 "마지막 질문 한 문장"으로 나눠요.
export const splitPrompt = (prompt) => {
  const parts = String(prompt).match(/[^.?!]+[.?!]?/g)?.map((p) => p.trim()).filter(Boolean) ?? [String(prompt)];
  return { situation: parts.slice(0, -1).join(' '), ask: parts.at(-1) };
};

// ---- 자주 쓰는 조각 -----------------------------------------------------------------------

const tag = (regionId, difficulty) => `<span class="tag" data-region="${regionId}"><i></i>${CATEGORIES[regionId]} ${TIERS[difficulty].name}</span>`;
const bar = (value, max) => `<progress value="${value}" max="${max}" aria-label="${value}/${max}">${value}/${max}</progress>`;
// 모은 칸은 그 카드 그림을, 빈 칸은 VEREUM 표시만 보여줘요(아직 안 모은 카드 이름은 숨겨요).
const boxes = (cards) => `<div class="boxes">${cards.map((card) => (card ? `<i class="on">${card.id && ownArt(card) ? `<img src="${ownArt(card)}" alt="${esc(card.title ?? '')}">` : ''}</i>` : '<i></i>')).join('')}</div>`;
const logoHead = '<div class="head"><span class="logo">VEREUM</span></div>';

// 누르면 카드 상세로 가는 카드 앞면
const openCard = (c, extra = {}) => cardFront(c, { ...extra, attrs: `data-action="open-card" data-id="${esc(c.id)}" ${extra.data ?? ''} aria-label="${esc(c.title)} 카드 읽기"` });

// 뜻/이럴 때 써요/안 통할 때 세 칸. 결과 화면과 카드 상세가 똑같이 써요.
const learnPanels = (c, l) => `<div class="panel"><h2><i></i>${esc(c.title)}</h2><p class="meaning">${esc(l.oneLine ?? c.summary ?? '')}</p></div>
    ${l.example ? `<div class="panel"><h2><i></i>이럴 때 써요</h2><p>${esc(l.example)}</p></div>` : ''}
    ${l.limit ? `<div class="panel"><h2><i></i>이 말이 안 통할 때</h2><p>${esc(l.limit)}</p></div>` : ''}`;

const sourceLine = (e) => (e.source?.url ? `<p class="muted src">출처 ${esc(e.source.label ?? e.source.title ?? '')}</p>` : '');

// 다음 이야기 맛보기(첫 문장만 보여줘요. 제목·정답은 안 나와요)
const peekBox = (peek, label) => `<div class="peek" data-region="${peek.regionId}"><small><i></i>${label}, ${CATEGORIES[peek.regionId]}</small><span>“${esc(peek.line)}”</span></div>`;

// 보기 버튼 묶음(테마, 읽기 크기 등)
const seg = (label, action, dataName, options, current, extra = '') =>
  `<div class="seg${extra}" role="group" aria-label="${label}">${options.map(([id, name]) => `<button type="button" data-action="${action}" data-${dataName}="${id}" aria-pressed="${id === current}">${name}</button>`).join('')}</div>`;

const ICONS = {
  today: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>',
  shelf: '<rect x="8" y="4" width="11" height="15" rx="2.5"/><path d="M5 7v11a2.5 2.5 0 0 0 2.5 2.5H15"/>',
  me: '<circle cx="12" cy="8.5" r="3.8"/><path d="M5 20c.8-3.8 3.6-5.6 7-5.6s6.2 1.8 7 5.6"/>',
};

export const nav = (on) =>
  `<nav class="tabbar" aria-label="주요 화면">${[['today', '오늘'], ['shelf', '모음'], ['me', '나']]
    .map(([k, t]) => `<button type="button" data-action="go" data-to="${k}" ${k === on ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>${t}</button>`)
    .join('')}</nav>`;

export const weekStrip = (week) =>
  `<div class="strip" role="group" aria-label="이번 주">${week
    .map((d, i) => `<div class="${d.done ? 'on' : ''} ${d.today ? 'now' : ''} ${d.sunday ? 'sun' : ''}" aria-label="${DAYS[i]}요일${d.sunday ? ' 주간판' : d.done ? ' 완료' : d.today ? ' 오늘' : ''}"><i></i>${DAYS[i]}</div>`)
    .join('')}</div>`;

// ---- 오늘 ---------------------------------------------------------------------------------

// 연속 기록 문구. 큰 기준부터 찾아서 가장 알맞은 칭찬을 골라요.
const MILESTONES = [[30, '한 달을 채웠어요'], [14, '2주를 채웠어요'], [7, '일주일을 채웠어요'], [3, '꾸준히 이어 가고 있어요']];
// 범주 도감 목표. 서버 EDITION_RULES.milestones와 같은 값이에요.
const GOALS = [10, 50, 100, 300];
const nextGoal = (n) => GOALS.find((g) => g > n) ?? 300;
const nextDay = (t) => (t ? `<p class="next-day" data-region="${t.regionId}"><i></i>내일은 <b>${CATEGORIES[t.regionId]}</b> 카드가 와요</p>` : '');
// 시작 수준(서버 TIER_ORDER와 같은 순서)
const LEVELS = [['bronze', '처음이에요'], ['silver', '들어 봤어요'], ['gold', '잘 알아요']];
const levelChoice = (action, current) => seg('이 분야들을 얼마나 알아요?', action, 'tier', LEVELS, current);
const favoriteChips = (action, selected) =>
  `<div class="chips wrap" role="group" aria-label="관심 분야">${REGION_ORDER.map((r) => `<button type="button" data-action="${action}" data-category="${r}" aria-pressed="${selected.includes(r)}">${CATEGORIES[r]}</button>`).join('')}</div>`;

export function streakLine(streak) {
  if (!streak || streak.current < 1) return streak?.best > 1 ? `지난 최고 기록은 ${streak.best}일이에요. 오늘 다시 시작해요.` : '';
  const m = MILESTONES.find(([n]) => streak.current >= n);
  const rest = streak.restUsed ? '. 이번 주 쉬는 날을 썼어요' : '';
  return `${streak.current}일째. ${m ? m[1] : streak.todayDone ? '오늘도 한 장 더했어요' : '오늘 한 장이면 이어져요'}${rest}`;
}

// 맨 위 큰 영역: 오늘의 한 장 상태(없음/완료/진행)에 따라 달라져요.
function todayTop(home, resume) {
  const { daily, rounds, shelf } = home;
  if (daily.state === 'none')
    return shelf.owned >= shelf.total
      ? `<div class="top"><span class="tag"><i></i>모음 완성</span><h1 class="headline">${shelf.total}장을 모두 모았어요.</h1><p class="lede">새 이야기가 더해지면 이곳에 먼저 나타나요. 그때까지는 모은 카드를 다시 읽고, 기억나는지 떠올려 보세요.</p><button type="button" class="primary" data-action="go" data-to="shelf">내 모음 다시 읽기</button></div>`
      : `<div class="top"><h1 class="headline">지금 준비된 이야기를 모두 만났어요.</h1><p class="lede">아직 풀지 못한 카드가 ${shelf.total - shelf.owned}장 남았어요. 새 이야기가 더해지면 이곳에 나타나요.</p><button type="button" class="primary" data-action="go" data-to="shelf">내 모음 보기</button></div>`;
  if (daily.state === 'done') {
    const c = daily.card;
    return `<div class="top" data-region="${daily.regionId}"><span class="tag" data-region="${daily.regionId}"><i></i>오늘의 한 장</span>
      <div class="folded">${c ? openCard(c) : ''}<div><b>${esc(c?.title ?? daily.title ?? '오늘의 이야기')}</b><span class="muted">${esc(daily.meaning ?? (c ? '카드를 모았어요.' : '해설을 읽었어요.'))}</span></div></div>
      ${!resume ? `<p class="tomorrow">${rounds.open ? '더 풀 수 있어요. 아래에서 분야를 골라 보세요.' : '오늘 몫을 다 만났어요. 내일 새 이야기가 열려요.'}</p>` : ''}
      ${nextDay(home.tomorrow)}
      ${resume ? `<button type="button" class="primary" data-action="resume-round">이어 풀기 ${rounds.active.position + 1}/${rounds.active.total}</button>` : ''}</div>`;
  }
  return `<div class="top" data-region="${daily.regionId}">${tag(daily.regionId, daily.difficulty)}
      ${cardBack({ regionId: daily.regionId, difficulty: daily.difficulty }, 'hero')}
      <h1 class="headline">${esc(daily.headline)}</h1>
      <button type="button" class="primary" data-action="start-daily">${daily.state === 'open' ? '이어서 맞혀 보기' : '맞혀 보기'}</button></div>`;
}

export function today(home, { hour = 12, recallOpen = false, welcome = false } = {}) {
  const { daily, rounds, sectors, shelf, week, weekly, nearSet, recall, streak } = home;
  const streakText = streakLine(streak);
  const resume = rounds.active && !rounds.active.finished;

  const shelfRail = `<section class="sec2"><header><h2>내 모음</h2><button type="button" data-action="go" data-to="shelf">${shelf.owned}/${shelf.total} 전체 보기</button></header>
    <div class="rail">${shelf.recent.map((c) => openCard(c)).join('')}<button type="button" class="more-tile" data-action="go" data-to="shelf">전체<br>보기</button></div></section>`;

  // 분야 타일 아래 안내 문구: 오늘의 한 장을 먼저 풀어야 열려요.
  const headerNote = daily.state !== 'done' ? '오늘의 한 장을 풀면 열려요' : rounds.used >= rounds.max ? '내일 다시 열려요' : '누르면 3문제';
  const tileNote = daily.state !== 'done' ? '오늘의 한 장을 풀면 열려요' : rounds.active ? '진행 중인 3문제를 먼저 마쳐요' : '내일 다시 열려요';
  const tiles = REGION_ORDER.map((r) => sectors.find((s) => s.regionId === r))
    .filter(Boolean)
    .map((s) => `<button type="button" class="sector" data-region="${s.regionId}" data-action="start-round" data-region-id="${s.regionId}" ${s.available ? '' : 'disabled'}><img src="/assets/edition/${s.regionId}.webp" alt=""><b>${esc(s.name)}</b><small>${s.owned}/${s.total}장</small><span>${s.peek ? `“${esc(s.peek)}”` : s.exhausted ? '모두 만났어요' : tileNote}</span>${bar(s.owned, s.total)}</button>`)
    .join('');
  // 오늘의 한 장을 풀기 전에는 분야 타일 대신 한 줄만: 첫 화면에서 할 일은 하나예요.
  const stories = daily.state === 'done' || daily.state === 'none'
    ? `<section class="sec2"><header><h2>다른 이야기</h2><span class="muted">${headerNote}</span></header><div class="rail">${tiles}</div>
    ${rounds.open ? '<button type="button" class="ghost any" data-action="start-round" data-region-id="">아무 분야나 3문제</button>' : ''}
    ${home.missed && rounds.used < rounds.max && !rounds.active ? `<button type="button" class="ghost any missed" data-action="missed-round">놓친 카드 ${home.missed}장 다시 풀기<small>한 번에 3장까지, 맞히면 이번엔 카드를 얻어요</small></button>` : ''}</section>`
    : '<p class="locked-note">오늘의 한 장을 풀면 분야별 3문제가 열려요.</p>';

  const recallRow = recall
    ? `<div class="mem-row"><small class="muted">${recall.due ?? '기억나요?'}</small><button type="button" class="recall" data-action="recall" aria-expanded="${recallOpen}"><b>${esc(recall.title)}</b><span>${recallOpen ? '접기' : '뜻 보기'}</span></button>
      ${recallOpen ? `<p class="lede">${esc(recall.meaning ?? '')}</p><button type="button" class="textbtn" data-action="recall-next">다른 말도 떠올려 보기</button>` : ''}</div>`
    : '';
  const collect = nearSet
    ? `<section class="sec" data-region="${nearSet.regionId}"><header><h2>${nearSet.have >= 3 ? '거의 다 모았어요' : '모으는 중'}</h2><span class="muted">${CATEGORIES[nearSet.regionId]} ${nearSet.setNo}번 묶음</span></header>
      <div class="setbtn">${boxes(nearSet.cards)}<p>${nearSet.total - nearSet.have}장 남았어요</p></div></section>`
    : '';
  // 복습은 카드가 3장 이상 모였을 때부터 보여줘요. '기억나요?'와 복습은 한 묶음(떠올려 보기)으로 모아요.
  const reviewRow = shelf.owned >= 3 ? `<button type="button" class="reviewbtn" data-action="review-start"><b>복습하기</b><span>모은 카드의 상황을 보고 말을 떠올려 봐요. 점수는 없어요.</span></button>` : '';
  const memoryBlock = recallRow || reviewRow ? `<section class="sec"><header><h2>떠올려 보기</h2></header>${recallRow}${reviewRow}</section>` : '';
  const weeklyBanner = `<section class="sec"><button type="button" class="weekly" data-action="go" data-to="week"><b>일요일 주간판</b><span>${weekly.status === 'published' ? `이번 주 ${weekly.count}개를 만났어요. 읽어 보기` : `${dayOfMonth(weekly.publishDay)}일에 발행돼요. 지금까지 ${weekly.count}개 담겼어요`}</span></button></section>`;
  // 옛 화면에서 온 사람에게 한 번만 보여주는 안내
  const welcomeBox = welcome ? '<aside class="welcome" role="note"><b>새 화면이에요</b><span>목숨과 기다리는 시간 없이 하루 한 장으로 이어져요. 이전에 모은 카드와 기록은 그대로예요.</span><button type="button" class="textbtn" data-action="dismiss-welcome">알겠어요</button></aside>' : '';
  // 첫 문제 화면에는 큰 제목이 이미 있어서, 그 외 화면에만 읽기 전용 제목을 달아요.
  const srTitle = daily.state === 'new' || daily.state === 'open' ? '' : '<h1 class="sr">오늘의 한 장</h1>';

  return `<div class="scroll home"><div class="head"><span class="logo">VEREUM</span><small>${dateLabel(home.day)}</small></div>${srTitle}
    ${welcomeBox}<div class="cols"><div class="col-a"><p class="greet">${greeting(hour)}. 오늘의 이야기예요.</p>${streakText ? `<p class="streak" role="status"><i></i>${esc(streakText)}</p>` : ''}${streak?.mend ? `<button type="button" class="mend" data-action="mend-start"><b>어제 기록이 끊겼어요</b><span>카드 ${streak.mend.cards}장을 복습하면 ${streak.mend.restores}일 기록을 되살려요. 한 달에 한 번이에요.</span></button>` : ''}${weekStrip(week)}${todayTop(home, resume)}</div><div class="col-b">${stories}${collect}${memoryBlock}${shelfRail}${weeklyBanner}</div></div></div>${nav('today')}`;
}

// ---- 처음 온 사람: 시작 화면 → 튜토리얼 3장 → 첫 문제 ---------------------------------------

// 튜토리얼 그림에 쓰는 진짜 카드(그림이 있는 카드만)
const SAMPLE = {
  economics: { id: 'v1-harbor-10afd2506bb9', number: 993, regionId: 'economics', difficulty: 'bronze', title: '희소성' },
  finance: { id: 'v1-harbor-04128a2678b4', number: 1328, regionId: 'finance', difficulty: 'gold', title: '바젤협약' },
  psychology: { id: 'v1-harbor-54c743b785fe', number: 2212, regionId: 'psychology', difficulty: 'silver', title: '강화' },
};

export function start() {
  return `<div class="scroll splash"><div class="fan" aria-hidden="true">${['finance', 'economics', 'psychology'].map((r) => cardFront(SAMPLE[r])).join('')}</div>
    <span class="logo big">VEREUM</span>
    <h1 class="headline">하루에 한 장,<br>새로 알게 된 말을 카드로 모아요.</h1>
    <p class="lede">경제학, 금융, 투자, 민법, 심리학, 한국사, 세계사, 세계지리, 천문학, 생명과학. 1분짜리 이야기 하나면 오늘의 카드가 생겨요.</p></div>
    <div class="dock"><button type="button" class="primary" data-action="intro" data-step="1">시작하기</button>
    <button type="button" class="ghost" data-action="go" data-to="login">이미 계정이 있어요</button>
    <p class="fine">가입 없이 시작하고, 나중에 가입해도 카드가 이어져요.</p></div>`;
}

const INTRO = [
  {
    title: '짧은 이야기를 읽어요',
    text: '매일 일상 속 한 장면이 도착해요. 읽는 데 1분이면 충분해요.',
    demo: `<div class="demo" data-region="economics"><span class="tag" data-region="economics"><i></i>경제학 브론즈</span>
      <section class="story"><small>이런 일이 있었어요</small><p class="situation">용돈은 한정돼 있는데 사고 싶은 건 끝이 없어서, 무엇을 살지 늘 골라야 해요.</p></section>
      <p class="ask">경제학이 출발하는 이 기본 조건은?</p></div>`,
  },
  {
    title: '문제를 풀고 정답을 맞혀요',
    text: '틀려도 괜찮아요. 힌트를 보고 한 번 더 고를 수 있고, 벌점은 없어요.',
    demo: `<div class="demo" data-region="economics"><div class="choices">${['희소성', '인플레이션', '분업', '예산'].map((c, i) => `<div class="${i === 0 ? 'right' : i === 2 ? 'wrong' : ''}"><i>${'ABCD'[i]}</i><span>${c}</span></div>`).join('')}</div>
      <div class="hint"><b>아깝네요. 한 번 더 골라 보세요.</b>원하는 만큼 다 가질 수 없다는 사실이에요.</div></div>`,
  },
  {
    title: '정답을 알게 된 지식은 카드로 변해요',
    text: '맞힌 문제는 내 지식 카드가 되어 컬렉션에 쌓여요. 하루 한 장, 더 하고 싶으면 3문제씩 두 번까지 풀 수 있어요.',
    demo: `<div class="demo stage2" data-region="economics">${cardBack({ regionId: 'psychology', difficulty: 'silver' }, 'behind l')}${cardBack({ regionId: 'finance', difficulty: 'gold' }, 'behind r')}${cardFront(SAMPLE.economics, { extra: 'hero' })}<span class="badge">새 카드</span></div>`,
  },
];

export function intro(step, favorites = [], level = 'bronze') {
  const page = INTRO[step - 1];
  const last = step === INTRO.length;
  return `<div class="scroll intro"><div class="head"><button type="button" class="icon" data-action="intro" data-step="${step - 1}" aria-label="이전">‹</button>
    <span class="dots" aria-label="${INTRO.length}장 중 ${step}번째">${INTRO.map((_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('')}</span>
    ${last ? '<span class="icon-gap"></span>' : '<button type="button" class="textbtn skip" data-action="begin">건너뛰기</button>'}</div>
    <div aria-hidden="true">${page.demo}</div>
    <p class="step-no">${step} / ${INTRO.length}</p><h1>${page.title}</h1><p class="lede">${page.text}</p>
    ${last ? `<h2 class="me-h">관심 있는 분야를 골라 주세요</h2><p class="muted">고른 분야에서 오늘의 한 장이 나와요. 안 골라도 되고, 나중에 ‘나’에서 바꿀 수 있어요.</p>${favoriteChips('intro-fav', favorites)}<h2 class="me-h">얼마나 알고 있나요?</h2><p class="muted">고른 수준의 문제부터 나와요. 브론즈·실버·골드 순서로 어려워져요.</p>${levelChoice('intro-level', level)}` : ''}</div>
    <div class="dock">${last ? '<button type="button" class="primary" data-action="begin">첫 카드 풀어 보기</button>' : `<button type="button" class="primary" data-action="intro" data-step="${step + 1}">다음</button>`}</div>`;
}

// ---- 문제 ---------------------------------------------------------------------------------

// 위쪽 진행 표시: 판(3문제) 안이면 점, 아니면 글자 하나.
const dots = (round, e) =>
  round
    ? `<span class="dots" aria-label="${round.total}문제 중 ${Math.min(round.position + 1, round.total)}번째">${Array.from({ length: round.total }, (_, i) => `<i class="${i <= round.position ? 'on' : ''}"></i>`).join('')}</span>`
    : `<span class="muted">${e.mode === 'edition-daily' || e.mode === 'daily' ? '오늘의 한 장' : '문제'}</span>`;

const leaveHead = (round, e, c) => `<div class="head"><button type="button" class="icon" data-action="leave" aria-label="나가기">✕</button>${dots(round, e)}${tag(c.regionId, c.difficulty)}</div>`;

export function quiz(e, round) {
  const { situation, ask } = splitPrompt(e.prompt);
  return `<div class="scroll quiz" data-region="${e.card.regionId}">${leaveHead(round, e, e.card)}
    <div class="prize">${cardBack({ regionId: e.card.regionId, difficulty: e.card.difficulty })}<span>맞히면 이 카드를 모아요</span></div>
    ${situation ? `<section class="story"><small>이런 일이 있었어요</small><p class="situation">${esc(situation)}</p></section>` : ''}
    <h1 class="ask">${esc(ask)}</h1>
    <div class="choices" role="group" aria-label="보기">${e.choices.map((c, i) => `<button type="button" data-action="pick" data-choice="${i}" ${e.answers.includes(i) ? 'disabled' : ''}><i>${'ABCD'[i]}</i><span>${esc(c)}</span></button>`).join('')}</div>
    ${e.phase === 'hint' ? `<div class="hint" role="status"><b>아깝네요. 한 번 더 골라 보세요.</b>${esc(e.hint ?? '')}<button type="button" class="textbtn" data-action="reveal">정답 해설만 보기</button></div>` : ''}</div>`;
}

// ---- 결과 ---------------------------------------------------------------------------------

export function result(e, { round, setCards, peek, last, first = false } = {}) {
  const won = e.phase === 'won';
  const c = e.card;
  const newCard = won && e.reward?.card; // 이번에 처음 얻은 카드
  const title = won ? (e.answers.length > 1 ? '힌트로 알아냈어요' : '한 번에 알아봤어요') : '이번엔 알아만 두세요';
  const next = first ? (newCard ? '이 카드 보관하기' : '다음') : round ? (last ? '3문제 마치기' : '다음 문제') : peek?.canMore ? '다른 이야기 3문제 더' : '오늘 화면으로';
  return `<div class="scroll result" data-region="${c.regionId}">${leaveHead(round, e, c)}
    <h1>${title}</h1>
    ${e.solvedRate != null ? `<p class="solved">처음 고른 답으로 맞힌 사람 <b>${e.solvedRate}%</b></p>` : ''}
    ${won ? `<div class="stage2${newCard ? ' new' : ''}" data-tier="${c.difficulty}">${cardFront(c, { extra: 'hero flip' })}${newCard ? `<span class="badge">새 카드</span><span class="burst" aria-hidden="true">${'<i></i>'.repeat(12)}</span><span class="stow" aria-hidden="true"></span><span class="stowed" role="status">내 모음에 담았어요 <b>+1</b></span>` : ''}</div>` : `<p class="lede center">정답은 ‘${esc(c.title)}’. 이 말은 나중에 다시 만날 수 있어요.</p>`}
    ${learnPanels(c, { ...(e.learning ?? {}), oneLine: e.learning?.oneLine ?? e.summary })}
    ${won ? `<details class="memo-box"><summary>이 말을 어디서 쓸지 한 줄 남기기</summary><textarea data-memo data-card="${esc(c.id)}" data-revision="0" maxlength="600" aria-label="내 메모" placeholder="예: 마트에서 단위가격부터 본다"></textarea><p class="muted memo-status" role="status"></p></details>` : ''}
    ${newCard && e.reward?.milestone ? `<div class="complete milestone" role="status"><b>${CATEGORIES[e.reward.milestone.category]} ${e.reward.milestone.count}장을 모았어요</b><span>${e.reward.milestone.count >= 300 ? '이 분야 도감을 모두 채웠어요.' : `다음 목표는 ${nextGoal(e.reward.milestone.count)}장이에요.`}</span></div>` : ''}
    ${newCard && setCards && setCards.have === setCards.cards.length ? `<div class="complete" role="status"><b>${CATEGORIES[c.regionId]} ${setCards.setNo}번 묶음을 모두 모았어요</b><span>${setCards.cards.length}장이 한 묶음으로 이어졌어요.</span></div>` : ''}
    ${won && setCards ? `<div class="progress"><header><b>${CATEGORIES[c.regionId]} ${setCards.setNo}번 묶음</b><span>${setCards.have}/${setCards.cards.length}장</span></header>${boxes(setCards.members ? setCards.members.map((m) => m.owned && m) : setCards.cards)}</div>` : ''}
    ${round ? '' : nextDay(e.tomorrow)}
    ${peek?.line ? peekBox(peek, '다음 이야기') : ''}
    ${sourceLine(e)}</div>
    <div class="dock"><button type="button" class="primary" data-action="after-result">${next}</button>${!round && peek?.canMore ? '<button type="button" class="ghost" data-action="go" data-to="today">오늘은 여기까지</button>' : ''}${newCard ? `<button type="button" class="textbtn center" data-action="share-card" data-title="${esc(c.title)}">이 카드 공유하기</button>` : ''}</div>`;
}

// 3문제를 마친 뒤: 얻은 카드는 카드로, 해설만 본 건 빈 칸으로 보여줘요.
export function roundEnd(round, cards, peek) {
  const n = round.results.filter((r) => r?.phase === 'won').length;
  return `<div class="scroll">${logoHead}
    <h1 class="headline">${n ? `${n}장을 모았어요` : '새로 알게 된 말이 있어요'}</h1>
    <div class="three">${round.results.map((r) => {
      const card = cards.find((c) => c.id === r?.cardId);
      return card && r.phase === 'won' ? openCard(card) : '<div class="eslot">해설만<br>봤어요</div>';
    }).join('')}</div>
    ${peek ? peekBox(peek, '다음 3문제 첫 이야기') : '<p class="lede">오늘은 여기까지예요. 내일 새 이야기가 와요.</p>'}
    </div><div class="dock">${peek ? '<button type="button" class="primary" data-action="start-round" data-region-id="">3문제 더</button>' : ''}<button type="button" class="ghost" data-action="go" data-to="today">오늘은 여기까지</button></div>`;
}

// ---- 모음 / 카드 상세 ---------------------------------------------------------------------

const setsOf = (cards, regionId) => cards.filter((c) => c.regionId === regionId).sort((a, b) => a.order - b.order);

// 카드가 속한 묶음(보통 6장)에서 몇 장을 모았는지 계산해요.
export function setProgress(cards, setSize, cardId) {
  const target = cards.find((c) => c.id === cardId);
  if (!target) return null;
  const list = setsOf(cards, target.regionId);
  const start = Math.floor(list.indexOf(target) / setSize) * setSize;
  const group = list.slice(start, start + setSize);
  return { setNo: start / setSize + 1, cards: group.map((c) => c.owned), have: group.filter((c) => c.owned).length, members: group };
}

export function shelf(shelfData, filter = 'all') {
  const { cards } = shelfData;
  const owned = cards.filter((c) => c.owned);
  const size = shelfData.setSize || 6;
  const tiers = Object.entries(TIERS)
    .map(([k, t]) => {
      const all = cards.filter((c) => c.difficulty === k);
      return `<span data-tier="${k}"><i></i>${t.name}<b>${all.filter((c) => c.owned).length}/${all.length}</b></span>`;
    })
    .join('');
  const sections = (filter === 'all' ? REGION_ORDER : [filter])
    .map((r) => {
      const all = setsOf(cards, r);
      const mine = all.filter((c) => c.owned);
      let full = 0; // 다 모은 묶음 수
      for (let i = 0; i + size <= all.length; i += size) if (all.slice(i, i + size).every((c) => c.owned)) full++;
      // 빈 칸은 "다음 줄을 채울 만큼"만 보여줘요(전체 보기는 한 줄 3칸 기준).
      const empty = all.filter((c) => !c.owned).slice(0, filter === 'all' ? 3 - (mine.length % 3) || 3 : 9);
      return `<section class="set" data-region="${r}"><header><h2>${CATEGORIES[r]}</h2><span class="muted">${full ? `묶음 ${full}개 완성 · ` : ''}${mine.length}/${all.length}</span></header>${bar(mine.length, all.length)}
        <div class="grid">${mine.map((c) => openCard(c, { data: `data-title="${esc(c.title)}" data-meaning="${esc(c.meaning ?? '')}"` })).join('')}${empty.map(emptySlot).join('')}</div></section>`;
    })
    .join('');
  const chips = [['all', '전체'], ...REGION_ORDER.map((r) => [r, CATEGORIES[r]])];
  return `<div class="scroll">${logoHead}<h1 class="sr">내 모음</h1>
    <div class="summary"><strong>${owned.length}<small>/${cards.length}장</small></strong><span class="muted">알게 된 말</span>${bar(owned.length, cards.length)}</div>
    <div class="tiers">${tiers}</div>
    <div class="chips" role="group" aria-label="분야 걸러 보기">${chips.map(([k, n]) => `<button type="button" data-action="filter" data-filter="${k}" aria-pressed="${k === filter}">${n}</button>`).join('')}</div>
    ${owned.length > 6 ? '<input type="search" class="find" data-find placeholder="이름이나 뜻으로 찾기" aria-label="모은 카드에서 이름이나 뜻으로 찾기" autocomplete="off">' : ''}<p class="muted find-empty" data-find-empty hidden role="status">찾는 카드가 없어요.</p>
    ${owned.length ? '' : '<p class="lede">아직 모은 카드가 없어요. 오늘의 한 장에서 첫 카드를 만나 보세요.</p>'}${sections}</div>${nav('shelf')}`;
}

export function detail(d, rail, partners = []) {
  const j = d.journal ?? { note: '', revision: 0 };
  return `<div class="scroll result" data-region="${d.regionId}"><div class="head"><button type="button" class="icon" data-action="go" data-to="shelf" aria-label="뒤로">←</button>${tag(d.regionId, d.difficulty)}</div>
    <div class="stage2">${cardFront(d, { extra: 'hero' })}</div>
    ${learnPanels(d, d.learning ?? {})}
    ${partners.length ? `<section class="pair"><header><h2>함께 알아두면 좋은 말</h2><span class="muted">내가 모은 카드 중에서</span></header>${partners.map((c) => `<button type="button" class="pair-card" data-region="${c.regionId}" data-action="open-card" data-id="${esc(c.id)}" aria-label="${esc(c.title)} 카드 읽기">${cardFront(c, { extra: 'mini' })}<span><b>${esc(c.title)}</b>${esc(c.summary)}</span></button>`).join('')}</section>` : ''}
    ${rail ? `<section class="sec2"><header><h2>같은 묶음 ${rail.setNo}번</h2><span class="muted">${rail.have}/${rail.cards.length}장</span></header><div class="rail">${rail.members.map((c) => (c.owned ? openCard(c) : emptySlot(c))).join('')}</div></section>` : ''}
    <button type="button" class="ghost share-card" data-action="share-card" data-title="${esc(d.title)}">이 카드 공유하기</button>
    <div class="panel"><h2><i></i>내 메모</h2><textarea data-memo data-card="${esc(d.id)}" data-revision="${j.revision}" maxlength="600" aria-label="내 메모" placeholder="어디서 써먹을지 한 줄">${esc(j.note)}</textarea><p class="muted memo-status" role="status"></p></div>
    ${sourceLine(d)}</div>`;
}

// ---- 복습: 가진 카드로 스스로 확인해요(점수·서버 기록 없음) ---------------------------------

// 상황 글에 카드 이름이 들어 있으면 ○○로 가려요. "단위 가격"처럼 띄어 쓴 것도 같이 가려요.
export function maskTitle(text, title) {
  const want = [...title].filter((ch) => ch.trim());
  if (!want.length) return text;
  const chars = [...text];
  let out = '';
  for (let i = 0; i < chars.length; ) {
    let j = i, k = 0;
    while (j < chars.length && k < want.length) {
      if (chars[j] === want[k]) k++;
      else if (chars[j].trim() || k === 0) break; // 글자가 다르면 중단, 공백이면 건너뛰어요
      j++;
    }
    if (k === want.length) {
      out += '○○';
      i = j;
    } else out += chars[i++];
  }
  return out;
}

// 정답 전에는 상황 글만 보여줘요(예시 문장이 없는 카드는 단서가 비어요).
export function review({ card, step, total, revealed }) {
  const l = card.learning ?? {};
  return `<div class="scroll result review" data-region="${card.regionId}"><div class="head"><button type="button" class="icon" data-action="review-end" aria-label="복습 마치기">✕</button><span class="muted">${step}/${total}</span>${tag(card.regionId, card.difficulty)}</div>
    <h1>이 말은 무엇일까요?</h1>
    <section class="story"><small>이럴 때 써요</small><p class="situation">${esc(maskTitle(l.example ?? '', card.title))}</p></section>
    ${revealed ? `<div class="stage2">${cardFront(card, { extra: 'hero' })}</div><div class="panel"><h2><i></i>${esc(card.title)}</h2><p class="meaning">${esc(l.oneLine ?? '')}</p></div>` : ''}
    </div><div class="dock">${revealed
      ? '<button type="button" class="primary" data-action="review-know">알고 있었어요</button><button type="button" class="ghost" data-action="review-again">다시 볼래요</button>'
      : '<button type="button" class="primary" data-action="review-reveal">정답 보기</button>'}</div>`;
}

// 카드 공유 문구. 한 번에 맞혔고 맞힌 사람 비율이 있으면 자랑거리로 덧붙여요.
export function shareCardText(card, e = null) {
  const base = `VEREUM에서 ‘${card.title}’ 카드를 모았어요.`;
  return e?.firstCorrect && e.solvedRate != null ? `${base} 처음 고른 답으로 맞힌 사람은 ${e.solvedRate}%예요.` : base;
}

export function reviewEnd({ total, again, mended = null, mendFailed = false }) {
  return `<div class="scroll">${logoHead}
    <h1 class="headline">${total}장을 다시 읽었어요</h1>
    ${mended ? `<p class="streak" role="status"><i></i>연속 기록을 되살렸어요. ${mended}일째예요.</p>` : ''}
    ${mendFailed ? '<p class="lede" role="status">기록은 되살리지 못했어요. 이미 되살렸거나 날짜가 바뀌었어요.</p>' : ''}
    <p class="lede">${again ? `다시 볼 말이 ${again}개 남았어요. 다음 복습에서 먼저 나와요.` : '모두 기억하고 있었어요.'}</p>
    </div><div class="dock"><button type="button" class="primary" data-action="go" data-to="today">오늘 화면으로</button><button type="button" class="ghost" data-action="review-start">한 번 더 복습하기</button></div>`;
}

// ---- 주간판 -------------------------------------------------------------------------------

export function week(w, { canPrev, canNext }) {
  const end = new Date(Date.parse(`${w.weekId}T00:00:00Z`) + 6 * DAY);
  const range = `${dateLabel(w.weekId).replace(/ .요일/, '')}–${end.getUTCMonth() + 1}월 ${end.getUTCDate()}일`;
  const head = `<div class="head"><button type="button" class="icon" data-action="go" data-to="today" aria-label="뒤로">←</button><small>${w.status === 'published' ? '발행됨' : '미리 보기'}</small></div>
    <div class="cover"><small>VEREUM 주간판, ${range}</small><strong>${w.count}</strong><p>이번 주에 만난 말</p></div>
    <div class="weeknav"><button type="button" data-action="week-nav" data-dir="-1" ${canPrev ? '' : 'disabled'}>← 지난 호</button><button type="button" data-action="week-nav" data-dir="1" ${canNext ? '' : 'disabled'}>다음 호 →</button></div>`;
  // 발행 전에는 개수만 보여줘요(말과 뜻은 일요일에 공개).
  if (w.status !== 'published')
    return `<div class="scroll">${head}<p class="lede">${dayOfMonth(w.publishDay)}일 일요일에 말과 뜻이 함께 발행돼요. 그때까지는 개수만 보여요.</p></div>${nav('today')}`;
  const note = (x) => (x.revealedOnly ? ', 해설만 봤어요' : x.hinted ? ', 힌트를 봤어요' : '');
  return `<div class="scroll">${head}<p class="lede">${w.items.length ? '말을 보고 뜻을 먼저 떠올린 뒤 눌러 보세요.' : '이 주에는 만난 말이 없어요.'}</p>
    ${w.items.map((x) => `<details class="article" data-region="${x.card.regionId}"><summary><i></i><div><b>${esc(x.card.title)}</b><em>${CATEGORIES[x.card.regionId]}${note(x)}</em></div><span>뜻 보기</span></summary><div class="body"><p>${esc(x.meaning ?? '')}</p>${x.example ? `<p>${esc(x.example)}</p>` : ''}</div></details>`).join('')}
    <button type="button" class="ghost" data-action="share" data-count="${w.count}" data-range="${esc(range)}">이번 주 기록 공유</button></div>${nav('today')}`;
}

// ---- 나 -----------------------------------------------------------------------------------

const FAQ = [
  ['하루에 몇 문제까지 풀 수 있어요?', '오늘의 한 장 하나와, 3문제씩 두 번까지예요. 다음 날 새로 열려요.'],
  ['틀리면 어떻게 되나요?', '힌트를 보고 한 번 더 고를 수 있어요. 그래도 어려우면 해설만 읽어도 돼요. 벌이나 기다리는 시간은 없고, 놓친 카드는 나중에 다시 만날 수 있어요.'],
  ['기록은 어디에 저장돼요?', '가입하면 계정에 저장돼서 폰을 바꿔도 이어져요. 가입하지 않으면 이 기기에만 이어져서, 브라우저 데이터를 지우면 되찾기 어려워요.'],
  ['하루 빠지면 연속 기록이 끊기나요?', '한 주(월요일~일요일)에 하루는 빠져도 이어져요. 쉬는 날은 날수에 더하지 않아요. 이틀 연달아 빠지면 다시 1일부터 시작하고, 벌칙은 없어요.'],
  ['다른 기기에서 이어 하려면요?', '회원가입한 뒤 다른 기기에서 같은 이메일로 로그인해 주세요. 모은 카드와 연속 기록이 그대로 보여요.'],
];

export function me(home, readingSize, theme = 'system', { sfx = false, standalone = false, canInstall = false, account = null } = {}) {
  const stat = (value, label) => `<div><b>${value}</b>${label}</div>`;
  const bars = REGION_ORDER.map((r) => {
    const s = home.sectors.find((x) => x.regionId === r);
    const reached = GOALS.filter((g) => s.owned >= g);
    return `<div data-region="${r}"><b>${CATEGORIES[r]}</b>${bar(s.owned, s.total)}<span>${s.owned}/${s.total}</span><small class="goals" aria-label="${reached.length ? `${reached.at(-1)}장 목표 달성` : '아직 달성한 목표 없음'}">${GOALS.map((g) => `<i class="${s.owned >= g ? 'on' : ''}">${g}</i>`).join('')}</small></div>`;
  }).join('');
  const install = standalone
    ? ''
    : `<h2 class="me-h">홈 화면에 두기</h2>
    <div class="panel install"><p>앱처럼 바로 열고 싶다면 홈 화면에 추가해 보세요.</p>${canInstall ? '<button type="button" class="primary" data-action="install">홈 화면에 추가하기</button>' : '<p class="muted">iPhone Safari는 공유 메뉴의 ‘홈 화면에 추가’, Android Chrome은 메뉴의 ‘앱 설치’를 눌러 주세요.</p>'}</div>`;
  return `<div class="scroll">${logoHead}<h1 class="headline">나</h1>
    ${weekStrip(home.week)}
    <div class="stats">${stat(`${home.weekly.count}개`, '이번 주 만난 말')}${stat(`${home.shelf.owned}장`, '모은 카드')}${stat(`${home.streak?.current ?? 0}일`, '이어 온 날')}${stat(`${home.streak?.best ?? 0}일`, '가장 길게 이은 날')}</div>
    <h2 class="me-h">계정</h2>
    ${accountPanel(account)}
    <h2 class="me-h">분야별</h2>
    <div class="bars">${bars}</div>
    <h2 class="me-h">관심 분야</h2>
    <p class="muted">‘아무 분야나 3문제’는 바로, 오늘의 한 장은 다음 날부터 고른 분야에서 나와요. 아무것도 고르지 않으면 모든 분야에서 나와요.</p>
    ${favoriteChips('favorite', home.favorites ?? [])}
    <h2 class="me-h">시작 수준</h2>
    <p class="muted">오늘의 한 장이 이 수준부터 나와요. 바꾸면 다음 날부터 적용돼요.</p>
    ${levelChoice('level', home.level ?? 'bronze')}
    <h2 class="me-h">읽기 크기</h2>
    ${seg('읽기 크기', 'reading-size', 'size', [['standard', '기본'], ['large', '크게'], ['larger', '더 크게']], readingSize)}
    <p class="sample-text">크기가 다른 세제 두 병을 100mL당 가격으로 비교해요.</p>
    <h2 class="me-h">화면 모드</h2>
    ${seg('화면 모드', 'theme', 'theme-id', [['system', '기기 설정'], ['dark', '어둡게'], ['light', '밝게']], theme)}
    <h2 class="me-h">효과음</h2>
    <div class="seg two" role="group" aria-label="효과음"><button type="button" data-action="sfx" data-on="0" aria-pressed="${!sfx}">끄기</button><button type="button" data-action="sfx" data-on="1" aria-pressed="${sfx}">켜기</button></div>
    ${install}
    <h2 class="me-h">자주 묻는 것</h2>
    <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
    <h2 class="me-h">기록</h2>
    <div class="list"><a href="/api/export" download>내 기록 내려받기</a><a href="/?ui=legacy">기록 키와 복구는 기존 화면에서</a><a href="/licenses.html">서비스 정보·라이선스</a></div></div>${nav('me')}`;
}

export { cardNumber };
