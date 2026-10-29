import * as adventure from './adventure-ui.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
const detail = document.querySelector('#detail-content');
const notice = document.querySelector('#notice');
let state, session, view = 'home', selectedAvatar = 'male', selectedInterest = 'harbor', selectedDifficulty = 'recommended', gradeFilter = 'all', preview = null, filter = 'all', busy = false, noticeTimer;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  home: '<path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-7h6v7"/>',
  islands: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/>',
  cards: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6m-6 4 2 2 4-3"/>',
  wardrobe: '<path d="m8 3-5 4 3 5 2-1v10h8V11l2 1 3-5-5-4c0 4-8 4-8 0Z"/>',
  arrow: '<path d="M4 12h15m-5-5 5 5-5 5"/>',
  boat: '<path d="M3 16h18l-4 5H7zm9-14v12H5L12 2Zm2 2 5 10h-5"/>',
  star: '<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  check: '<path d="m5 12 4 4L19 6"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.star}</svg>`;
const date = ms => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ms);
const region = id => state.regions.find(r => r.id === id);
const context = () => ({ state, session, esc, icon, character, date, heading, filter, gradeFilter, selectedDifficulty, selectedAvatar, selectedInterest });
function character({ avatar = state?.player.avatar ?? selectedAvatar, outfit = state?.player.outfit ?? 'base', accessory = state?.player.accessory, size = '', decorative = true } = {}) {
  return `<span class="character ${size}"><img src="/assets/${avatar}-${outfit === 'ocean-cape' ? 'ocean' : 'base'}.webp" alt="${decorative ? '' : `${avatar === 'male' ? '남성형' : '여성형'} 바람길 탐험가${outfit === 'ocean-cape' ? ', 바다빛 망토 착용' : ''}`}" draggable="false">${accessory === 'star-badge' ? '<img class="badge" src="/assets/star-badge.svg" alt="별빛 배지 착용">' : ''}</span>`;
}
function toast(message, error = false) {
  clearTimeout(noticeTimer); notice.textContent = message; notice.classList.toggle('error', error); notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, error ? 9000 : 4000);
}
async function api(path, body) {
  const response = await fetch(`/api${path}`, { method: body === undefined ? 'GET' : 'POST', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  let data;
  try { data = await response.json(); } catch { throw new Error('응답을 읽을 수 없어요. 연결을 확인하고 다시 시도해주세요.'); }
  if (!response.ok) throw new Error(data.error?.message ?? '요청을 처리하지 못했어요.');
  return data;
}
async function refresh() { state = await api('/state'); }
function go(next, focus = true) {
  clearTimeout(noticeTimer); notice.hidden = true;
  view = next; preview = null;
  history.replaceState(null, '', next === 'lesson' && session ? `#lesson/${session.id}` : `#${next}`);
  render(focus);
}
function nav() {
  return `<nav class="nav" aria-label="주 메뉴">${[['home', '내 마을'], ['islands', '항해 지도'], ['cards', '카드 도감'], ['wardrobe', '꾸미기']].map(([id, name]) => `<button data-action="nav" data-view="${id}" class="nav-item ${view === id ? 'active' : ''}" ${view === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${name}</span></button>`).join('')}</nav>`;
}
function heading(kicker, title, subtitle = '') { return `<div class="page-heading"><p class="eyebrow">${kicker}</p><h1 tabindex="-1">${title}</h1>${subtitle ? `<p class="muted">${subtitle}</p>` : ''}</div>`; }
function shell(content) {
  return `<div class="shell"><aside class="sidebar"><a class="brand" href="#home" data-action="nav" data-view="home">VEREUM<span>✦</span></a><p class="brand-tag">작은 발견이 쌓이는 곳</p>${nav()}<div class="sidebar-note"><span class="prototype-pill">LOCAL PROTOTYPE</span><p>하루의 작은 배움이<br>다음 모험의 힘으로.</p><button class="text-button" data-action="about">내 기록 안내</button></div></aside><div class="workspace"><header class="topbar"><span class="mobile-brand">VEREUM<span>✦</span></span><span class="top-caption">나를 키우는 작은 모험</span><button class="token-wallet" data-action="token-info" aria-label="재도전 토큰 ${state.tokens.available}개"><span aria-hidden="true">↻</span><strong>${state.tokens.available}</strong><span class="token-caption">토큰</span></button><div class="wallet" aria-label="보유 포인트"><span class="point-icon">P</span><strong>${state.player.points.toLocaleString()}</strong><span>포인트</span></div><button class="profile" data-action="nav" data-view="wardrobe" aria-label="내 탐험가 꾸미기">${character({ size: 'tiny' })}<span>Lv.${state.player.level}</span></button></header><main id="main">${content}</main><footer class="footer">VEREUM · 내 속도로 발견하는 즐거움 <button class="text-button" data-action="about">이 기기의 게스트 기록</button></footer></div></div>`;
}
function onboarding() { return adventure.onboarding(context()); }
function home() { return adventure.home(context()); }
function islands() { return adventure.islands(context()); }
function lesson() { return adventure.lesson(context()); }
function result() { return adventure.result(context()); }
function cards() { return adventure.cards(context()); }

function wardrobe() {
  const p = state.player;
  const outfit = preview?.slot === 'outfit' ? preview.id : p.outfit;
  const accessory = preview?.slot === 'accessory' ? preview.id : p.accessory;
  return `${heading('MAKE IT YOUR OWN', '배움으로, 나다운 탐험가.', '학습으로 모은 포인트를 옷과 소품으로 바꿔보세요. 능력과 학습 보상은 같아요.')}<div class="wardrobe-layout"><section class="dressing-room"><div class="section-top"><span class="label">${preview ? '미리 보는 모습' : '지금의 탐험가'}</span><span class="tag">Lv.${p.level}</span></div><div class="dressing-stage">${character({ outfit, accessory, size: 'dressed', decorative: false })}<span class="stage-shadow"></span></div><h2>바람길 탐험가</h2><p class="muted small">${outfit === 'ocean-cape' ? '바다빛 망토' : '기본 탐험복'}${accessory ? ' · 별빛 배지' : ''}</p>${preview ? '<button class="text-button" data-action="cancel-preview">미리보기 닫기</button>' : '<p class="equipped-note">착용 중인 모습은 마을에도 함께 보여요.</p>'}<div class="avatar-switch" role="group" aria-label="탐험가 외형 변경">${['male', 'female'].map(a => `<button data-action="change-avatar" data-avatar="${a}" class="${a === p.avatar ? 'selected' : ''}" aria-pressed="${a === p.avatar}">${a === 'male' ? '남성형' : '여성형'} ${a === p.avatar ? '✓' : ''}</button>`).join('')}</div><p class="small muted">외형 변경은 무료 · 카드와 소유품은 그대로</p></section><section class="shop"><div class="section-top"><h2>작은 탐험 상점</h2><span class="wallet"><span class="point-icon">P</span><strong>${p.points}</strong></span></div><p class="muted small">미리 입어보고 골라요. 가진 물건은 언제든 무료로 바꿀 수 있어요.</p>${state.catalog.map(item => `<article class="shop-item"><button class="item-preview" data-action="preview" data-item="${item.id}" aria-label="${item.name} 미리보기"><img src="${item.slot === 'outfit' ? `/assets/${p.avatar}-ocean.webp` : item.image}" alt="${item.name}"></button><div class="item-info"><span class="eyebrow">${item.slot === 'outfit' ? 'OUTFIT' : 'ACCESSORY'}</span><h3>${item.name}</h3><p>${item.description}</p><div class="item-actions"><button class="text-button" data-action="preview" data-item="${item.id}">미리보기</button>${item.equipped ? '<span class="owned-label">✓ 착용 중</span>' : item.owned ? `<button class="button secondary small-button" data-action="equip" data-item="${item.id}" data-slot="${item.slot}">착용하기</button>` : `<button class="button primary small-button" data-action="purchase" data-item="${item.id}" ${p.points < item.price ? 'disabled' : ''}>${item.price}P로 구입</button>`}</div>${!item.owned && p.points < item.price ? `<p class="shortfall">${item.price - p.points}P 더 모으면 구입할 수 있어요.</p>` : ''}</div></article>`).join('')}<div class="default-items"><h3>기본 아이템</h3><div><button class="button secondary small-button" data-action="reset-outfit" ${p.outfit === 'base' ? 'disabled' : ''}>기본 탐험복 ${p.outfit === 'base' ? '착용 중' : '입기'}</button><button class="button secondary small-button" data-action="reset-accessory" ${!p.accessory ? 'disabled' : ''}>소품 빼기</button></div><p class="small muted">아이템을 바꿔도 구입한 물건은 사라지지 않아요.</p></div><div class="points-guide"><h3>포인트는 이렇게 모아요</h3><p><span>새 개념 학습·해설 완료</span><strong>20P</strong></p><p><span>첫 난도 통과 보너스</span><strong>+5P</strong></p><p><span>예정 복습 완료</span><strong>10P</strong></p><p><span>예정 복습 성공 보너스</span><strong>+5P</strong></p><small>같은 문제 반복 연습에는 추가 보상이 없어요.</small></div></section></div>`;
}
function render(focus = false) {
  app.innerHTML = state.player.avatar ? shell(({ home, islands, cards, wardrobe, lesson }[view] ?? home)()) : onboarding();
  document.title = `VEREUM · ${!state.player.avatar ? '모험의 시작' : ({ home: '내 마을', islands: '항해 지도', cards: '카드 도감', wardrobe: '탐험가 꾸미기', lesson: '오늘의 탐험' }[view] ?? '작은 발견')}`;
  if (focus) { window.scrollTo({ top: 0, behavior: 'instant' }); const heading = app.querySelector('h1') ?? app.querySelector('h2'); heading?.setAttribute('tabindex', '-1'); heading?.focus({ preventScroll: true }); }
}
async function run(fn) {
  if (busy) return;
  busy = true; app.setAttribute('aria-busy', 'true');
  const buttons = [...app.querySelectorAll('button:not(:disabled)')]; buttons.forEach(b => { b.disabled = true; });
  try { await fn(); }
  catch (error) {
    toast(error instanceof TypeError ? '연결이 끊겼어요. 서버가 켜져 있는지 확인한 뒤 다시 시도해주세요.' : error.message, true);
    // A response can be lost after a successful write. Reconcile from server before retrying.
    try { await refresh(); if (view === 'lesson' && session) session = await api(`/sessions/${session.id}`); render(); } catch { /* retain current screen and explicit error */ }
  } finally { busy = false; app.removeAttribute('aria-busy'); buttons.forEach(b => { if (b.isConnected) b.disabled = false; }); }
}
async function start(regionId, practice = false, voyage = false, options = {}) {
  const wasActive = Boolean(state.activeSession);
  session = await api('/sessions', { regionId, practice, ...options }); await refresh();
  if (voyage && !wasActive) await travel('새로운 발견을 향해', region(session.regionId).name);
  go('lesson');
}
async function sendAnswer(answer) {
  session = await api('/sessions/' + session.id + '/answer', { step: session.step, answer });
  render();
  const heading = document.querySelector('.feedback h2');
  heading?.setAttribute('tabindex', '-1'); heading?.focus({ preventScroll: true });
}

async function travel(title, destination) {
  const overlay = document.createElement('div'); overlay.className = 'voyage'; overlay.setAttribute('role', 'status');
  overlay.innerHTML = `${icon('boat')}<p class="eyebrow">BON VOYAGE</p><h2>${title}</h2><p>${esc(destination)}</p>`;
  document.body.append(overlay);
  await new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 650)); overlay.remove();
}
function showDetail(html) { detail.innerHTML = html; if (!dialog.open) dialog.showModal(); detail.querySelector('h2')?.setAttribute('tabindex', '-1'); detail.querySelector('h2')?.focus(); }
document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]'); if (!el || el.disabled || busy) return;
  event.preventDefault();
  const action = el.dataset.action;
  if (action === 'nav') return go(el.dataset.view);
  if (action === 'choose-avatar') { selectedAvatar = el.dataset.avatar; return render(); }
  if (action === 'choose-interest') { selectedInterest = el.dataset.region; return render(); }
  if (action === 'filter') { filter = el.dataset.filter; return render(); }
  if (action === 'grade-filter') { gradeFilter = el.dataset.filter; return render(); }
  if (action === 'difficulty') { selectedDifficulty = el.dataset.difficulty; return render(); }
  if (action === 'collection-region') { filter = el.dataset.region; gradeFilter = 'missing'; return go('cards'); }
  if (action === 'preview') { preview = state.catalog.find(i => i.id === el.dataset.item); return render(); }
  if (action === 'cancel-preview') { preview = null; return render(); }
  if (action === 'about') return showDetail('<p class="eyebrow">YOUR ADVENTURE JOURNAL</p><h2>이 기기의 게스트 기록</h2><p>학습·카드·포인트·소유품은 이 컴퓨터의 VEREUM 서버에 저장돼요. 같은 주소와 브라우저로 다시 들어오면 이어갈 수 있어요.</p><p>쿠키를 지우거나 다른 브라우저·기기를 쓰면 기존 기록에 접근할 수 없어요. 아직 계정 연결과 복원 기능은 없어요.</p><p>현재 9개 개념·54개 난도별 문항을 제공하는 로컬 프로토타입이에요. 카드 난도는 편집자의 잠정 분류이며 실제 지식 등급 인증은 아니에요. 구독·실제 결제는 포함하지 않았어요.</p><a class="button secondary" href="/api/export" download>내 기록 JSON 내보내기</a>');
  if (action === 'token-info') return showDetail('<p class="eyebrow">ANOTHER CHANCE TO DISCOVER</p><h2>재도전 토큰</h2><p>매일 한국 시간 0시에 무료 토큰 3개를 받으며, 남은 당일 토큰은 누적되지 않아요.</p><p>같은 날 추가로 도전하면 토큰 1개를 써요. 답을 제출하기 전 취소하면 예약한 토큰은 돌려드려요.</p><p>개념·난도별 추가 도전은 하루 최대 2번이에요. 토큰이 없어도 내일 무료로 회복 도전을 할 수 있어요. 실제 토큰 구입 기능은 아직 없어요.</p>');
  if (['begin','start','target','practice','resume','discovery','review','retry'].includes(action) && dialog.open) dialog.close();
  return run(async () => {
    if (action === 'begin') {
      state = await api('/avatar', { variant: selectedAvatar, regionId: selectedInterest });
      session = await api('/discovery', {}); await refresh(); go('lesson');
    } else if (action === 'discovery') {
      session = await api('/discovery', {}); await refresh(); go('lesson');
    } else if (action === 'start' || action === 'practice' || action === 'target') {
      const difficulty = el.dataset.difficulty === 'recommended' ? undefined : el.dataset.difficulty;
      await start(el.dataset.region, action === 'practice', el.dataset.voyage === 'true', { conceptId: action === 'target' ? el.dataset.card : undefined, difficulty, source: el.dataset.source });
    } else if (action === 'review') {
      session = await api('/reviews', {}); await refresh(); go('lesson');
    } else if (action === 'retry') {
      session = await api('/retries', { conceptId: el.dataset.card, difficulty: el.dataset.difficulty }); await refresh(); go('lesson');
    } else if (action === 'cancel-retry') {
      state = await api('/sessions/' + session.id + '/cancel', {}); go('home'); toast('예약한 토큰을 돌려드렸어요.');
    } else if (action === 'preference') {
      state = await api('/preference', { regionId: el.dataset.region }); render(); toast('관심 분야를 바꿨어요. 오늘의 랜덤 발견은 그대로예요.');
    } else if (action === 'resume') {
      await refresh(); session = state.activeSession;
      if (!session) throw new Error('진행 중인 모험이 없어요. 오늘의 발견을 시작해주세요.');
      go('lesson');
    } else if (action === 'answer') await sendAnswer(Number(el.dataset.choice));
    else if (action === 'ack') {
      session = await api('/sessions/' + session.id + '/ack', { step: session.step }); await refresh(); render(true);
    } else if (action === 'return') {
      await travel('작은 발견을 안고', '바람길 마을로 돌아가요'); go('home');
    } else if (action === 'card' || action === 'read-note') {
      const c = await api('/cards/' + el.dataset.card + (action === 'read-note' ? '/read' : ''), action === 'read-note' ? {} : undefined);
      if (action === 'read-note') { await refresh(); render(); }
      showDetail(adventure.cardDetail(context(), c, el.dataset.source ?? 'map'));
    } else if (action === 'change-avatar') {
      state = await api('/avatar', { variant: el.dataset.avatar }); render(); toast('탐험가의 모습을 바꿨어요.');
    } else if (action === 'purchase') {
      state = await api('/purchases', { itemId: el.dataset.item }); preview = state.catalog.find(i => i.id === el.dataset.item); render(); toast('내 소유품에 추가했어요. 착용하기를 눌러 입어보세요.');
    } else if (action === 'equip' || action === 'reset-outfit' || action === 'reset-accessory') {
      const slot = action === 'equip' ? el.dataset.slot : action === 'reset-outfit' ? 'outfit' : 'accessory';
      const itemId = action === 'equip' ? el.dataset.item : slot === 'outfit' ? 'base' : null;
      state = await api('/equipment', { slot, itemId }); preview = null; render(); toast('꾸미기를 저장했어요. 다음 모험도 이 모습으로!');
    } else if (action === 'reload') {
      await refresh(); session = state.activeSession; go(session ? 'lesson' : 'home');
    }
  });
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'short-answer-form') return;
  event.preventDefault();
  if (busy) return;
  const answer = document.querySelector('#short-answer').value;
  run(() => sendAnswer(answer));
});

window.addEventListener('online', () => toast('다시 연결됐어요. 멈췄던 곳에서 이어가세요.'));
window.addEventListener('offline', () => toast('연결이 끊겼어요. 저장이 확인될 때까지 현재 화면에서 기다려주세요.', true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state && !busy) run(async () => { await refresh(); if (view === 'lesson' && session) session = await api(`/sessions/${session.id}`); render(); });
});
try {
  await refresh();
  const hash = location.hash.slice(1);
  if (/^lesson\/[a-f0-9-]+$/.test(hash)) { session = await api(`/sessions/${hash.split('/')[1]}`); view = 'lesson'; }
  else if (['home', 'islands', 'cards', 'wardrobe'].includes(hash)) view = hash;
  else if (state.activeSession) { session = state.activeSession; view = 'lesson'; }
  render();
} catch (error) {
  app.innerHTML = `<main class="boot"><span class="brand">VEREUM<span>✦</span></span><h1>모험 기록을 불러오지 못했어요.</h1><p>VEREUM 서버가 켜져 있는지 확인해주세요.</p><button class="button primary" id="retry-boot">다시 연결하기</button></main>`;
  document.querySelector('#retry-boot').addEventListener('click', () => location.reload());
  toast(error.message, true);
}
