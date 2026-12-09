// Pure renderers for the edition UI. Input is plain data from /api/edition/* and /api/explore/*;
// output is an HTML string with no inline styles or scripts (server CSP: style-src 'self').
import { CATEGORIES, TIERS, escapeHtml as esc, cardBack, cardFront, emptySlot, cardNumber } from './edition-card.js';

export const REGION_ORDER = ['harbor', 'civic', 'science', 'history'];
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

export const dateLabel = (day) => {
  const d = new Date(`${day}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${WEEKDAY[d.getUTCDay()]}요일`;
};
export const dayOfMonth = (day) => Number(day.slice(8));
export const greeting = (hour) => (hour < 11 ? '좋은 아침이에요' : hour < 18 ? '안녕하세요' : '좋은 저녁이에요');
export const splitPrompt = (prompt) => {
  const parts = String(prompt).match(/[^.?!]+[.?!]?/g)?.map((p) => p.trim()).filter(Boolean) ?? [String(prompt)];
  return { situation: parts.slice(0, -1).join(' '), ask: parts.at(-1) };
};

const tag = (regionId, difficulty) =>
  `<span class="tag" data-region="${regionId}"><i></i>${CATEGORIES[regionId]} ${TIERS[difficulty].name}</span>`;
const bar = (value, max) => `<progress value="${value}" max="${max}" aria-label="${value}/${max}">${value}/${max}</progress>`;

export const nav = (on) =>
  `<nav class="tabbar" aria-label="주요 화면">${[['today', '오늘'], ['shelf', '모음'], ['me', '나']]
    .map(([k, t]) => `<button type="button" data-action="go" data-to="${k}" ${k === on ? 'aria-current="page"' : ''}>${t}</button>`)
    .join('')}</nav>`;

export const weekStrip = (week) =>
  `<div class="strip" role="group" aria-label="이번 주">${week
    .map((d, i) => `<div class="${d.done ? 'on' : ''} ${d.today ? 'now' : ''} ${d.sunday ? 'sun' : ''}" aria-label="${DAYS[i]}요일${d.sunday ? ' 주간판' : d.done ? ' 완료' : d.today ? ' 오늘' : ''}"><i></i>${DAYS[i]}</div>`)
    .join('')}</div>`;

const boxes = (cards) => `<div class="boxes">${cards.map((on) => `<i class="${on ? 'on' : ''}"></i>`).join('')}</div>`;

// ---- today -------------------------------------------------------------------------------

export function today(home, { hour = 12, recallOpen = false } = {}) {
  const { daily, rounds, sectors, shelf, week, weekly, nearSet, recall } = home;
  const resume = rounds.active && !rounds.active.finished;
  let top;
  if (daily.state === 'none')
    top = `<div class="top"><h1 class="headline">준비된 이야기를 모두 만났어요.</h1><p class="lede">새 이야기를 기다려 주세요.</p></div>`;
  else if (daily.state === 'done') {
    const c = daily.card;
    top = `<div class="top" data-region="${daily.regionId}"><span class="tag" data-region="${daily.regionId}"><i></i>오늘의 한 장</span>
      <div class="folded">${c ? cardFront(c, { attrs: `data-action="open-card" data-id="${esc(c.id)}" aria-label="${esc(c.title)} 카드 읽기"` }) : ''}<div><b>${c ? esc(c.title) : '오늘의 이야기'}</b><span class="muted">${c ? '카드를 모았어요. 눌러서 다시 읽기' : '해설을 읽었어요'}</span></div></div>
      ${resume ? `<button type="button" class="primary" data-action="resume-round">이어 풀기 ${rounds.active.position + 1}/${rounds.active.total}</button>` : ''}</div>`;
  } else
    top = `<div class="top" data-region="${daily.regionId}">${tag(daily.regionId, daily.difficulty)}
      ${cardBack({ regionId: daily.regionId, difficulty: daily.difficulty }, 'hero')}
      <h1 class="headline">${esc(daily.headline)}</h1>
      <button type="button" class="primary" data-action="start-daily">${daily.state === 'open' ? '이어서 맞혀 보기' : '맞혀 보기'}</button></div>`;

  const recent = shelf.recent
    .map((c) => cardFront(c, { attrs: `data-action="open-card" data-id="${esc(c.id)}" aria-label="${esc(c.title)} 카드 읽기"` }))
    .join('');
  const shelfRail = `<section class="sec2"><header><h2>내 모음</h2><button type="button" data-action="go" data-to="shelf">${shelf.owned}/${shelf.total} 전체 보기</button></header>
    <div class="rail">${recent}<button type="button" class="more-tile" data-action="go" data-to="shelf">전체<br>보기</button></div></section>`;

  const note = daily.state !== 'done' ? '오늘의 한 장을 풀면 열려요' : rounds.used >= rounds.max ? '내일 다시 열려요' : '누르면 3문제';
  const tileNote = daily.state !== 'done' ? '오늘의 한 장을 풀면 열려요' : rounds.active ? '진행 중인 판을 먼저 마쳐요' : '내일 다시 열려요';
  const tiles = REGION_ORDER.map((r) => sectors.find((s) => s.regionId === r))
    .filter(Boolean)
    .map(
      (s) => `<button type="button" class="sector" data-region="${s.regionId}" data-action="start-round" data-region-id="${s.regionId}" ${s.available ? '' : 'disabled'}><img src="/assets/edition/${s.regionId}.webp" alt=""><b>${esc(s.name)}</b><small>${s.owned}/${s.total}장</small><span>${s.peek ? `“${esc(s.peek)}”` : s.exhausted ? '모두 만났어요' : tileNote}</span>${bar(s.owned, s.total)}</button>`,
    )
    .join('');
  const stories = `<section class="sec2"><header><h2>다른 이야기</h2><span class="muted">${note}</span></header><div class="rail">${tiles}</div>
    ${rounds.open ? '<button type="button" class="ghost any" data-action="start-round" data-region-id="">아무 분야나 3문제</button>' : ''}</section>`;

  const recallBlock = recall
    ? `<section class="sec"><header><h2>기억나요?</h2><span class="muted">7일 넘게 지난 말</span></header>
      <button type="button" class="recall" data-action="recall" aria-expanded="${recallOpen}"><b>${esc(recall.title)}</b><span>${recallOpen ? '접기' : '뜻 보기'}</span></button>
      ${recallOpen ? `<p class="lede">${esc(recall.meaning ?? '')}</p>` : ''}</section>`
    : '';
  const collect = nearSet
    ? `<section class="sec" data-region="${nearSet.regionId}"><header><h2>${nearSet.have >= 3 ? '거의 다 모았어요' : '모으는 중'}</h2><span class="muted">${CATEGORIES[nearSet.regionId]} ${nearSet.setNo}번 묶음</span></header>
      <div class="setbtn">${boxes(nearSet.cards)}<p>${nearSet.total - nearSet.have}장 남았어요</p></div></section>`
    : '';
  const weeklyBanner = `<section class="sec"><button type="button" class="weekly" data-action="go" data-to="week"><b>일요일 주간판</b><span>${weekly.status === 'published' ? `이번 주 ${weekly.count}개를 만났어요. 읽어 보기` : `${dayOfMonth(weekly.publishDay)}일에 발행돼요. 지금까지 ${weekly.count}개 담겼어요`}</span></button></section>`;

  return `<div class="scroll home"><div class="head"><span class="logo">VEREUM</span><small>${dateLabel(home.day)}</small></div>
    <p class="greet">${greeting(hour)}. 오늘의 이야기예요.</p>${weekStrip(week)}${top}${shelfRail}${stories}${recallBlock}${collect}${weeklyBanner}</div>${nav('today')}`;
}

export function start() {
  return `<div class="scroll start"><div class="head"><span class="logo">VEREUM</span></div>
    <h1 class="headline">하루에 한 장, 새로 알게 된 말을 카드로 모아요.</h1>
    <p class="lede">짧은 이야기를 읽고 맞혀 보세요. 틀려도 힌트가 있고, 벌은 없어요.</p>
    ${REGION_ORDER.map((r) => `<div class="sample" data-region="${r}">${cardBack({ regionId: r, difficulty: 'bronze' })}<span>${CATEGORIES[r]}</span></div>`).join('')}
    </div><div class="dock"><button type="button" class="primary" data-action="begin">첫 카드 풀어 보기</button></div>`;
}

// ---- quiz --------------------------------------------------------------------------------

const dots = (round, e) =>
  round
    ? `<span class="dots" aria-label="${round.total}문제 중 ${Math.min(round.position + 1, round.total)}번째">${Array.from({ length: round.total }, (_, i) => `<i class="${i <= round.position ? 'on' : ''}"></i>`).join('')}</span>`
    : `<span class="muted">${e.mode === 'edition-daily' || e.mode === 'daily' ? '오늘의 한 장' : '문제'}</span>`;

export function quiz(e, round) {
  const { situation, ask } = splitPrompt(e.prompt);
  const region = e.card.regionId;
  return `<div class="scroll quiz" data-region="${region}"><div class="head"><button type="button" class="icon" data-action="leave" aria-label="나가기">✕</button>${dots(round, e)}${tag(region, e.card.difficulty)}</div>
    ${situation ? `<section class="story"><small>이런 일이 있었어요</small><p class="situation">${esc(situation)}</p></section>` : ''}
    <h1 class="ask">${esc(ask)}</h1>
    <div class="choices" role="group" aria-label="보기">${e.choices.map((c, i) => `<button type="button" data-action="pick" data-choice="${i}" ${e.answers.includes(i) ? 'disabled' : ''}><i>${'ABCD'[i]}</i><span>${esc(c)}</span></button>`).join('')}</div>
    ${e.phase === 'hint' ? `<div class="hint" role="status"><b>아깝네요. 한 번 더 골라 보세요.</b>${esc(e.hint ?? '')}<button type="button" class="textbtn" data-action="reveal">정답 해설만 보기</button></div>` : ''}</div>`;
}

// ---- result ------------------------------------------------------------------------------

export function result(e, { round, setCards, peek, last } = {}) {
  const won = e.phase === 'won';
  const c = e.card;
  const title = won ? (e.answers.length > 1 ? '힌트로 알아냈어요' : '한 번에 알아봤어요') : '이번엔 알아만 두세요';
  const l = e.learning ?? {};
  const button = round ? (last ? '이번 판 마무리' : '다음 문제') : peek?.canMore ? '3문제 더 풀기' : '오늘로';
  return `<div class="scroll result" data-region="${c.regionId}"><div class="head"><button type="button" class="icon" data-action="leave" aria-label="나가기">✕</button>${dots(round, e)}${tag(c.regionId, c.difficulty)}</div>
    <h1>${title}</h1>
    ${won ? `<div class="stage2">${cardFront(c, { extra: 'hero flip' })}${e.reward?.card ? '<span class="badge">새 카드</span>' : ''}</div>` : `<p class="lede center">정답은 ‘${esc(c.title)}’</p>`}
    <div class="panel"><h2><i></i>${esc(c.title)}</h2><p class="meaning">${esc(l.oneLine ?? e.summary ?? '')}</p></div>
    ${l.example ? `<div class="panel"><h2><i></i>이럴 때 써요</h2><p>${esc(l.example)}</p></div>` : ''}
    ${l.limit ? `<div class="panel"><h2><i></i>이 말이 안 통할 때</h2><p>${esc(l.limit)}</p></div>` : ''}
    ${won && setCards ? `<div class="progress"><header><b>${CATEGORIES[c.regionId]} ${setCards.setNo}번 묶음</b><span>${setCards.have}/${setCards.cards.length}장</span></header>${boxes(setCards.cards)}</div>` : ''}
    ${peek?.line ? `<div class="peek" data-region="${peek.regionId}"><small><i></i>다음 이야기, ${CATEGORIES[peek.regionId]}</small><span>“${esc(peek.line)}”</span></div>` : ''}
    ${e.source?.url ? `<p class="muted src">출처 ${esc(e.source.label ?? e.source.title ?? '')}</p>` : ''}</div>
    <div class="dock"><button type="button" class="primary" data-action="after-result">${button}</button></div>`;
}

export function roundEnd(round, cards, peek) {
  const n = round.results.filter((r) => r?.phase === 'won').length;
  return `<div class="scroll"><div class="head"><span class="logo">VEREUM</span></div>
    <h1 class="headline">${n ? `${n}장을 모았어요` : '새로 알게 된 말이 있어요'}</h1>
    <div class="three">${round.results.map((r) => {
      const card = cards.find((c) => c.id === r?.cardId);
      return card && r.phase === 'won' ? cardFront(card, { attrs: `data-action="open-card" data-id="${esc(card.id)}" aria-label="${esc(card.title)} 카드 읽기"` }) : '<div class="eslot">해설만<br>봤어요</div>';
    }).join('')}</div>
    ${peek ? `<div class="peek" data-region="${peek.regionId}"><small><i></i>다음 판 첫 이야기, ${CATEGORIES[peek.regionId]}</small><span>“${esc(peek.line)}”</span></div>` : '<p class="lede">오늘은 여기까지예요. 내일 새 이야기가 와요.</p>'}
    </div><div class="dock">${peek ? '<button type="button" class="primary" data-action="start-round" data-region-id="">3문제 더</button>' : ''}<button type="button" class="ghost" data-action="go" data-to="today">오늘은 여기까지</button></div>`;
}

// ---- shelf / detail ----------------------------------------------------------------------

const setsOf = (cards, regionId) => cards.filter((c) => c.regionId === regionId).sort((a, b) => a.number - b.number);

export function setProgress(cards, setSize, cardId) {
  const target = cards.find((c) => c.id === cardId);
  if (!target) return null;
  const list = setsOf(cards, target.regionId);
  const start = Math.floor(list.indexOf(target) / setSize) * setSize;
  const group = list.slice(start, start + setSize);
  return { setNo: start / setSize + 1, cards: group.map((c) => c.owned), have: group.filter((c) => c.owned).length, members: group };
}

export function shelf(shelfData, filter = 'all') {
  const cards = shelfData.cards;
  const owned = cards.filter((c) => c.owned);
  const tiers = Object.entries(TIERS)
    .map(([k, t]) => {
      const all = cards.filter((c) => c.difficulty === k);
      return `<span data-tier="${k}"><i></i>${t.name}<b>${all.filter((c) => c.owned).length}/${all.length}</b></span>`;
    })
    .join('');
  const shown = filter === 'all' ? REGION_ORDER : [filter];
  const sections = shown
    .map((r) => {
      const all = setsOf(cards, r);
      const mine = all.filter((c) => c.owned);
      const empty = all.filter((c) => !c.owned).slice(0, filter === 'all' ? 3 - (mine.length % 3) || 3 : 9);
      return `<section class="set" data-region="${r}"><header><h2>${CATEGORIES[r]}</h2><span class="muted">${mine.length}/${all.length}</span></header>${bar(mine.length, all.length)}
        <div class="grid">${mine.map((c) => cardFront(c, { attrs: `data-action="open-card" data-id="${esc(c.id)}" aria-label="${esc(c.title)} 카드 읽기"` })).join('')}${empty.map(emptySlot).join('')}</div></section>`;
    })
    .join('');
  return `<div class="scroll"><div class="head"><span class="logo">VEREUM</span></div>
    <div class="summary"><strong>${owned.length}<small>/${cards.length}장</small></strong><span class="muted">알게 된 말</span>${bar(owned.length, cards.length)}</div>
    <div class="tiers">${tiers}</div>
    <div class="chips" role="group" aria-label="분야 걸러 보기">${[['all', '전체'], ...REGION_ORDER.map((r) => [r, CATEGORIES[r]])].map(([k, n]) => `<button type="button" data-action="filter" data-filter="${k}" aria-pressed="${k === filter}">${n}</button>`).join('')}</div>
    ${owned.length ? '' : '<p class="lede">아직 모은 카드가 없어요. 오늘의 한 장에서 첫 카드를 만나 보세요.</p>'}${sections}</div>${nav('shelf')}`;
}

export function detail(d, rail) {
  const l = d.learning ?? {};
  const j = d.journal ?? { note: '', revision: 0 };
  return `<div class="scroll result" data-region="${d.regionId}"><div class="head"><button type="button" class="icon" data-action="go" data-to="shelf" aria-label="뒤로">←</button>${tag(d.regionId, d.difficulty)}</div>
    <div class="stage2">${cardFront(d, { extra: 'hero' })}</div>
    <div class="panel"><h2><i></i>${esc(d.title)}</h2><p class="meaning">${esc(l.oneLine ?? d.summary ?? '')}</p></div>
    ${l.example ? `<div class="panel"><h2><i></i>이럴 때 써요</h2><p>${esc(l.example)}</p></div>` : ''}
    ${l.limit ? `<div class="panel"><h2><i></i>이 말이 안 통할 때</h2><p>${esc(l.limit)}</p></div>` : ''}
    ${rail ? `<section class="sec2"><header><h2>같은 묶음 ${rail.setNo}번</h2><span class="muted">${rail.have}/${rail.cards.length}장</span></header><div class="rail">${rail.members.map((c) => (c.owned ? cardFront(c, { attrs: `data-action="open-card" data-id="${esc(c.id)}" aria-label="${esc(c.title)} 카드 읽기"` }) : emptySlot(c))).join('')}</div></section>` : ''}
    <div class="panel"><h2><i></i>내 메모</h2><textarea data-memo data-revision="${j.revision}" maxlength="600" aria-label="내 메모" placeholder="어디서 써먹을지 한 줄">${esc(j.note)}</textarea><p class="muted memo-status" role="status"></p></div>
    ${d.source?.url ? `<p class="muted src">출처 ${esc(d.source.label ?? d.source.title ?? '')}</p>` : ''}</div>`;
}

// ---- week --------------------------------------------------------------------------------

export function week(w, { canPrev, canNext }) {
  const end = new Date(Date.parse(`${w.weekId}T00:00:00Z`) + 6 * 86_400_000);
  const range = `${dateLabel(w.weekId).replace(/ .요일/, '')}–${end.getUTCMonth() + 1}월 ${end.getUTCDate()}일`;
  const head = `<div class="head"><button type="button" class="icon" data-action="go" data-to="today" aria-label="뒤로">←</button><small>${w.status === 'published' ? '발행됨' : '미리 보기'}</small></div>
    <div class="cover"><small>VEREUM 주간판, ${range}</small><strong>${w.count}</strong><p>이번 주에 만난 말</p></div>
    <div class="weeknav"><button type="button" data-action="week-nav" data-dir="-1" ${canPrev ? '' : 'disabled'}>← 지난 호</button><button type="button" data-action="week-nav" data-dir="1" ${canNext ? '' : 'disabled'}>다음 호 →</button></div>`;
  if (w.status !== 'published')
    return `<div class="scroll">${head}<p class="lede">${dayOfMonth(w.publishDay)}일 일요일에 말과 뜻이 함께 발행돼요. 그때까지는 개수만 보여요.</p></div>${nav('today')}`;
  return `<div class="scroll">${head}${w.items.length ? '<p class="lede">말을 보고 뜻을 먼저 떠올린 뒤 눌러 보세요.</p>' : '<p class="lede">이 주에는 만난 말이 없어요.</p>'}
    ${w.items.map((x) => `<details class="article" data-region="${x.card.regionId}"><summary><i></i><div><b>${esc(x.card.title)}</b><em>${CATEGORIES[x.card.regionId]}${x.revealedOnly ? ', 해설만 봤어요' : x.hinted ? ', 힌트를 봤어요' : ''}</em></div><span>뜻 보기</span></summary><div class="body"><p>${esc(x.meaning ?? '')}</p>${x.example ? `<p>${esc(x.example)}</p>` : ''}</div></details>`).join('')}
    <button type="button" class="ghost" data-action="share" data-count="${w.count}">이번 주 기록 공유</button></div>${nav('today')}`;
}

// ---- me ----------------------------------------------------------------------------------

export function me(home, readingSize) {
  const sizes = [['standard', '기본'], ['large', '크게'], ['larger', '더 크게']];
  return `<div class="scroll"><div class="head"><span class="logo">VEREUM</span></div><h1 class="headline">나</h1>
    ${weekStrip(home.week)}
    <div class="stats"><div><b>${home.weekly.count}개</b>이번 주 만난 말</div><div><b>${home.shelf.owned}장</b>모은 카드</div></div>
    <h2 class="me-h">분야별</h2>
    <div class="bars">${REGION_ORDER.map((r) => {
      const s = home.sectors.find((x) => x.regionId === r);
      return `<div data-region="${r}"><b>${CATEGORIES[r]}</b>${bar(s.owned, s.total)}<span>${s.owned}/${s.total}</span></div>`;
    }).join('')}</div>
    <h2 class="me-h">읽기 크기</h2>
    <div class="seg" role="group" aria-label="읽기 크기">${sizes.map(([id, n]) => `<button type="button" data-action="reading-size" data-size="${id}" aria-pressed="${id === readingSize}">${n}</button>`).join('')}</div>
    <p class="sample-text">크기가 다른 세제 두 병을 100mL당 가격으로 비교해요.</p>
    <h2 class="me-h">기록</h2>
    <div class="list"><a href="/api/export" download>내 기록 내려받기</a><a href="/">기록 키와 복구는 기존 화면에서</a><a href="/licenses.html">서비스 정보·라이선스</a></div></div>${nav('me')}`;
}

export { cardNumber };
