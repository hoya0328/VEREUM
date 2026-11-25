import * as adventure from './adventure-ui.js';
import * as explorer from './exploration-ui.js';
import { retryStatus, parseRoute, koreaDay, encounterRevision } from './experience-state.js';
import { islandLayout, positionScene, walkExplorer } from './island-walk.js';
import { drawDailyCard } from './daily-draw.js';
import { discoverDaily } from './daily-discovery.js';
import { createApiClient } from './api-client.js';
import { islandWorlds, travelIsland } from './island-world.js';
import { renderWardrobe } from './wardrobe-ui.js';
import { mobileHome, preferences } from './mobile-home.js';
import { learningScreen } from './learning-screen.js';
const app = document.querySelector('#app'),
  dialog = document.querySelector('#detail'),
  detail = document.querySelector('#detail-content'),
  notice = document.querySelector('#notice');
let state,
  encounter,
  session,
  view = 'home',
  selectedAvatar = 'male',
  selectedInterest = 'harbor',
  selectedDifficulty = 'bronze',
  selectedIsland = 'harbor',
  gradeFilter = 'all',
  ownershipFilter = 'all',
  collectionScope = 'current',
  filter = 'all',
  collectionPage = 0,
  collectionSearch = '',
  collectionDraft = '',
  busy = false,
  noticeTimer,
  serverOffset = 0,
  restorePending = false,
  programmaticCloses = 0,
  nextDayCheckAt = 0;
let nextRecoveryCheckAt = 0;
let journey = null,
  dailyOpening = null,
  islandTravel = null;
const mapPositions = {};
const navigationObserver = new ResizeObserver(([entry]) => {
  document.documentElement.style.setProperty(
    '--navigation-height',
    `${entry.target.getBoundingClientRect().height}px`,
  );
});
const overlayObserver = new MutationObserver(() => {
  document.documentElement.classList.toggle(
    'sheet-open',
    [...document.querySelectorAll('dialog')].some((item) => item.open),
  );
});
for (const overlay of document.querySelectorAll('dialog'))
  overlayObserver.observe(overlay, { attributes: true, attributeFilter: ['open'] });
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const paths = {
  home: '<path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-7h6v7"/>',
  islands: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/>',
  cards: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6m-6 4 2 2 4-3"/>',
  wardrobe: '<path d="m8 3-5 4 3 5 2-1v10h8V11l2 1 3-5-5-4c0 4-8 4-8 0Z"/>',
  arrow: '<path d="M4 12h15m-5-5 5 5-5 5"/>',
  back: '<path d="M20 12H5m5-5-5 5 5 5"/>',
  boat: '<path d="M3 16h18l-4 5H7zm9-14v12H5L12 2Zm2 2 5 10h-5"/>',
  star: '<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  heart:
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
};

const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.star}</svg>`;
const date = (ms) =>
  new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms);
const context = () => ({
  state,
  encounter,
  session,
  esc,
  icon,
  character,
  date,
  heading,
  filter,
  gradeFilter,
  ownershipFilter,
  collectionScope,
  collectionPage,
  collectionSearch,
  collectionDraft,
  selectedAvatar,
  selectedInterest,
  selectedDifficulty,
  selectedIsland,
});
const legacyContext = () => ({ ...context(), state: state.legacyState });
function character({
  avatar = state?.player.avatar ?? selectedAvatar,
  outfit = state?.player.outfit ?? 'base',
  accessory = state?.player.accessory,
  size = '',
  decorative = true,
} = {}) {
  return `<span class="character ${size}"><img src="/assets/${avatar}-${outfit === 'ocean-cape' ? 'ocean' : 'base'}.webp" alt="${decorative ? '' : `${avatar === 'male' ? '남성형' : '여성형'} 바람길 탐험가${outfit === 'ocean-cape' ? ', 바다빛 망토 착용' : ''}`}" draggable="false">${accessory === 'star-badge' ? '<img class="badge" src="/assets/star-badge.svg" alt="별빛 배지 착용">' : ''}</span>`;
}

function toast(message, error = false) {
  clearTimeout(noticeTimer);
  if (dialog.open) {
    requestMessage(message, error, 'feedback');
    return;
  }
  notice.textContent = message;
  notice.classList.toggle('error', error);
  notice.hidden = false;
  noticeTimer = setTimeout(() => (notice.hidden = true), error ? 9000 : 4000);
}
function clearRequestStatus(includeFeedback = false) {
  for (const area of document.querySelectorAll('[data-request-status]'))
    if (includeFeedback || area.dataset.kind !== 'feedback') area.hidden = true;
}
function requestMessage(message, error = false, kind = 'busy') {
  clearRequestStatus(true);
  const area = document.querySelector(dialog.open ? '#detail-status' : '#connection-status');
  area.textContent = message;
  area.classList.toggle('error', error);
  area.dataset.kind = kind;
  area.hidden = false;
}
const api = createApiClient();
async function refresh() {
  state = await api('/explore/state');
  serverOffset = state.serverTime - Date.now();
}
function nav() {
  return `<nav class="nav" aria-label="주 메뉴">${[
    ['home', '마을'],
    ['islands', '섬 탐험'],
    ['cards', '카드 도감'],
    ['wardrobe', '내 탐험가'],
  ]
    .map(
      ([id, name]) =>
        `<button data-action="nav" data-view="${id}" class="nav-item ${view === id ? 'active' : ''}" ${view === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${name}</span></button>`,
    )
    .join('')}</nav>`;
}
function heading(kicker, title, subtitle = '') {
  return `<div class="page-heading"><p class="eyebrow">${kicker}</p><h1 tabindex="-1">${title}</h1>${subtitle ? `<p class="muted">${subtitle}</p>` : ''}</div>`;
}
function shell(content) {
  const regionId = view === 'encounter' ? encounter?.card.regionId : selectedIsland;
  const learning = ['encounter', 'lesson'].includes(view);
  const region = state.regions.find((item) => item.id === regionId);
  const daily = encounter?.mode.startsWith('daily');
  const header = learning
    ? `<button class="app-back" data-action="learning-back" aria-label="${daily ? '마을로' : '지도로'}">${icon('back')}</button><div class="app-location"><strong>${daily ? '오늘의 발견' : esc(region?.short ?? '이전 탐험')}</strong><span>${encounter?.archived ? '보관한 발견' : esc(region?.domain ?? '')}</span></div>`
    : '<a class="mobile-brand" href="#home" data-action="nav" data-view="home">VEREUM<span>✦</span></a>';
  return `<div class="mobile-app app-view-${view} ${['islands', 'encounter'].includes(view) ? `world-${regionId}` : ''}"><header class="topbar app-topbar">${header}<button class="token-wallet" data-action="token-info" aria-label="남은 라이프 ${state.lives.available}개">${icon('heart')}<strong>${state.lives.available}</strong></button>${learning ? '' : `<div class="wallet" aria-label="보유 포인트"><span class="point-icon">P</span><strong>${state.player.points.toLocaleString()}</strong></div><button class="profile" data-action="nav" data-view="wardrobe" aria-label="내 탐험가 꾸미기">${character({ size: 'tiny' })}</button>`}</header><main id="main">${content}</main>${learning ? '' : `<aside class="sidebar app-tabbar">${nav()}</aside>`}</div>`;
}

function wardrobe() {
  return renderWardrobe(context());
}

function legacyView() {
  if (!session)
    return `${heading('이전 탐험', '이전 탐험을 불러오는 중이에요.')}<button class="button secondary" data-action="reload">다시 연결</button>`;
  if (session.status !== 'active')
    return `${heading('이전 탐험', '이전 탐험을 마쳤어요.', '카드·포인트·소유품은 이전 기록과 함께 보관했어요.')}<button class="button primary" data-action="nav" data-view="home">새로운 발견으로 가기 →</button>`;
  return `<p class="legacy-label">업데이트 전 문제와 답을 그대로 이어가요. 이 탐험은 이전 보상 규칙을 사용해요.</p>${adventure.lesson(legacyContext())}`;
}
function cancelWalk() {
  if (journey) {
    journey.abort();
    journey = null;
  }
}
function render(focus = false) {
  const filtersOpen = app.querySelector('.collection-filters')?.open;
  const searchInput = document.activeElement?.matches('[data-collection-search] input')
    ? document.activeElement
    : null;
  const searchSelection = searchInput
    ? [searchInput.selectionStart, searchInput.selectionEnd]
    : null;
  const active = document.activeElement?.closest('[data-action]');
  const focusData = active
    ? Object.fromEntries(
        [
          'action',
          'filter',
          'difficulty',
          'avatar',
          'item',
          'card',
          'page',
          'view',
          'region',
          'node',
        ]
          .filter((k) => active.dataset[k] !== undefined)
          .map((k) => [k, active.dataset[k]]),
      )
    : null;
  cancelWalk();
  const views = {
    home: () => mobileHome(context(), explorer.recovery),
    islands: () => explorer.islands(context()),
    cards: () => explorer.cards(context()),
    encounter: () => learningScreen(context(), explorer.collectible),
    lesson: legacyView,
    wardrobe,
  };
  app.innerHTML = state.player.avatar
    ? shell((views[view] ?? views.home)())
    : `<div class="mobile-app app-view-onboarding">${explorer.onboarding(context())}</div>`;
  if (focus) app.firstElementChild?.classList.add('screen-enter');
  navigationObserver.disconnect();
  const navigation = app.querySelector('.sidebar');
  if (navigation) navigationObserver.observe(navigation);
  else document.documentElement.style.setProperty('--navigation-height', '0px');
  if (view === 'cards' && !focus && filtersOpen)
    app.querySelector('.collection-filters').open = true;
  if (view === 'islands') positionScene(app, selectedIsland, mapPositions[selectedIsland]);
  document.title = `VEREUM · ${!state.player.avatar ? '모험의 시작' : ({ home: '내 마을', islands: '물음표 탐험', cards: '카드 도감', encounter: '오늘의 발견', lesson: '이전 탐험', wardrobe: '탐험가 꾸미기' }[view] ?? '작은 발견')}`;
  if (focus) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const h = app.querySelector('h1') ?? app.querySelector('h2');
    h?.setAttribute('tabindex', '-1');
    h?.focus({ preventScroll: true });
  } else if (focusData) {
    const selector = Object.entries(focusData)
      .map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`)
      .join('');
    const target = app.querySelector(selector);
    if (target && !target.disabled) target.focus({ preventScroll: true });
  } else if (searchSelection && view === 'cards') {
    const input = app.querySelector('[data-collection-search] input');
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(...searchSelection);
  }
  updateCountdowns();
}
function navigationState() {
  return {
    vereum: true,
    view,
    selectedIsland,
    mapPoint: mapPositions[selectedIsland]?.point ?? null,
    mapNode: mapPositions[selectedIsland]?.node ?? null,
    filter,
    gradeFilter,
    ownershipFilter,
    collectionScope,
    collectionPage,
    collectionSearch,
    scrollY: window.scrollY,
  };
}
function routeUrl() {
  if (view === 'encounter' && encounter) return '#encounter/' + encounter.id;
  if (view === 'lesson' && session) return '#lesson/' + session.id;
  return '#' + view;
}
function rememberCurrent() {
  if (!history.state?.vereum) return;
  const node = document.activeElement?.closest('[data-action]');
  const focus = node
    ? Object.fromEntries(
        ['action', 'card', 'item', 'view', 'filter', 'difficulty', 'node', 'region']
          .filter((key) => node.dataset[key] !== undefined)
          .map((key) => [key, node.dataset[key]]),
      )
    : (history.state.focus ?? null);
  history.replaceState({ ...history.state, scrollY: window.scrollY, focus }, '');
}
function rememberFilters() {
  if (history.state?.vereum)
    history.replaceState(
      {
        ...history.state,
        filter,
        gradeFilter,
        ownershipFilter,
        collectionScope,
        collectionPage,
        collectionSearch,
      },
      '',
    );
}
function closeDetail() {
  if (dialog.open) {
    programmaticCloses++;
    dialog.close();
  }
}
async function visitIsland(regionId) {
  if (restorePending || !state.regions.some((r) => r.id === regionId)) return;
  if (view === 'islands' && selectedIsland === regionId) return;
  islandTravel?.abort();
  cancelWalk();
  closeDetail();
  const controller = new AbortController();
  islandTravel = controller;
  const region = state.regions.find((r) => r.id === regionId);
  const arrived = await travelIsland({
    dialog: document.querySelector('#island-transit'),
    region,
    esc,
    signal: controller.signal,
  });
  if (islandTravel !== controller) return;
  islandTravel = null;
  if (!arrived || restorePending) return;
  selectedIsland = regionId;
  go('islands', true, true);
}
function go(next, focus = true, arrived = false) {
  if (next === 'islands' && view !== 'islands' && !arrived) return visitIsland(selectedIsland);
  islandTravel?.abort();
  islandTravel = null;
  if (restorePending) return;
  const previous = history.state,
    replace = Boolean(previous?.modal);
  cancelWalk();
  rememberCurrent();
  closeDetail();
  clearTimeout(noticeTimer);
  notice.hidden = true;
  view = next;
  const entry = navigationState();
  const same =
    previous?.vereum &&
    !replace &&
    previous.view === view &&
    previous.selectedIsland === selectedIsland &&
    location.hash === routeUrl();
  history[replace || same ? 'replaceState' : 'pushState'](entry, '', routeUrl());
  render(focus);
}
async function loadRoute(entry) {
  const route = parseRoute(location.hash);
  const nextEncounter =
    route.view === 'encounter' ? await api('/explore/encounters/' + route.id) : null;
  const nextSession = route.view === 'lesson' ? await api('/sessions/' + route.id) : null;
  view = route.view;
  encounter = nextEncounter;
  session = nextSession;
  selectedIsland =
    nextEncounter?.card.regionId ??
    (state.regions.some((r) => r.id === entry?.selectedIsland)
      ? entry.selectedIsland
      : state.player.preferredRegion);
  const layout = islandLayout(selectedIsland);
  if (typeof entry?.mapPoint === 'string' && Object.hasOwn(layout.points, entry.mapPoint))
    mapPositions[selectedIsland] = {
      ...mapPositions[selectedIsland],
      point: entry.mapPoint,
      node:
        Number.isInteger(entry.mapNode) && entry.mapNode >= 0 && entry.mapNode < 6
          ? entry.mapNode
          : null,
    };
  filter = ['all', ...state.regions.map((r) => r.id)].includes(entry?.filter)
    ? entry.filter
    : 'all';
  ownershipFilter = ['all', 'owned', 'missing'].includes(entry?.ownershipFilter)
    ? entry.ownershipFilter
    : ['owned', 'missing'].includes(entry?.gradeFilter)
      ? entry.gradeFilter
      : 'all';
  collectionScope = entry?.collectionScope === 'archive' ? 'archive' : 'current';
  gradeFilter = ['all', ...state.difficulties.map((d) => d.id)].includes(entry?.gradeFilter)
    ? entry.gradeFilter
    : 'all';
  collectionPage =
    Number.isSafeInteger(entry?.collectionPage) && entry.collectionPage >= 0
      ? entry.collectionPage
      : 0;
  collectionSearch =
    typeof entry?.collectionSearch === 'string' ? entry.collectionSearch.slice(0, 80) : '';
  collectionDraft = collectionSearch;
}
function displayDetail(html) {
  dialog.classList.toggle('question-sheet', history.state?.modal?.kind === 'question');
  detail.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('form button').textContent = detail.querySelector('.avatar-confirmation')
    ? '다시 고르기'
    : '닫기';
  const h = detail.querySelector('h1') ?? detail.querySelector('h2');
  h?.setAttribute('tabindex', '-1');
  h?.focus({ preventScroll: true });
  if (h) {
    h.id = 'detail-title';
    dialog.setAttribute('aria-labelledby', 'detail-title');
  } else dialog.removeAttribute('aria-labelledby');
  updateCountdowns();
}
const detailInfo = {
  about:
    '<p class="eyebrow">모험 기록</p><h2>이 기기의 게스트 기록</h2><p>같은 주소·브라우저로 접속하면 연결된 서버에 저장된 기록을 이어가요. 쿠키를 지우면 접근할 수 없어 계정 연결과 복구는 후속 과제예요.</p><p>새 문제은행에서도 이전에 모은 카드와 보유품을 그대로 보관해요. 난도는 편집자의 초기 분류이며 지식 수준 인증이 아니에요.</p><p>내보내기는 열람·보관용이며 로그인이나 기록 복구 수단은 아니에요.</p><a class="button secondary" href="/api/export" download>내 기록 JSON 내보내기</a>',
  'token-info':
    '<p class="eyebrow">하루의 탐험</p><h2>하루의 작은 용기, 라이프3</h2><p>정답이면 그대로, 첫 오답에는1개를 써요. 힌트 후 한 번은 추가 차감 없이 답할 수 있어요. 같은 카드는 그날 최대1개만 소모해요.</p><p>미획득 카드의 다음 도전은 마친 뒤10분 후 열려요. 그동안 다른 문제를 풀어도 좋아요. 라이프0이면 진행 중 힌트와 해설까지만 마치고 내일 다시 시작해요.</p><p>한국 시간0시에3개로 충전돼요. 추가 라이프·무제한 이용권의 실제 결제는 아직 없어요.</p>',
};
function currentNavigationEntry() {
  const entry = history.state;
  if (!entry?.modal || !Object.hasOwn(entry.modal, 'html')) return entry;
  const modal = { ...entry.modal };
  delete modal.html;
  const clean = { ...entry, modal };
  history.replaceState(clean, '');
  return clean;
}
function showDetail(html, meta) {
  if (restorePending) return;
  const replace = Boolean(history.state?.modal);
  if (!replace) rememberCurrent();
  history[replace ? 'replaceState' : 'pushState'](
    { ...navigationState(), modal: meta },
    '',
    routeUrl(),
  );
  displayDetail(html);
}
async function restoreModal(modal) {
  let html = Object.hasOwn(detailInfo, modal.kind) ? detailInfo[modal.kind] : null;
  if (modal.kind === 'card')
    html = explorer.cardDetail(context(), await api('/explore/cards/' + modal.cardId));
  if (modal.kind === 'preview') html = outfitPreview(modal.itemId);
  if (modal.kind === 'preferences') html = preferences(context());
  if (
    modal.kind === 'avatar' &&
    ['male', 'female'].includes(modal.avatar) &&
    state.difficulties.some(({ id }) => id === modal.difficulty)
  )
    html = avatarConfirmation(modal.avatar, modal.difficulty);
  if (modal.kind === 'question') {
    encounter = await api('/explore/encounters/' + modal.encounterId);
    selectedIsland = encounter.card.regionId;
    if (restorePending) return;
    const value = Number(modal.node),
      node = Number.isInteger(value) && value >= 0 && value < 6 ? value : 0;
    mapPositions[selectedIsland] = {
      point: islandLayout(selectedIsland).nodes[node],
      node,
      targetNode: node,
      encounterId: encounter.id,
    };
    view = 'encounter';
    history.replaceState(navigationState(), '', routeUrl());
    render(true);
    return;
  }
  if (restorePending) return;
  if (html) displayDetail(html);
  else {
    // A legacy detail read updates recall scheduling. Open it only on an explicit click.
    const entry = { ...history.state };
    delete entry.modal;
    history.replaceState(entry, '');
  }
}
async function restoreHistory() {
  cancelWalk();
  restorePending = false;
  const entry = currentNavigationEntry();
  closeDetail();
  await refresh();
  await loadRoute(entry);
  if (restorePending) return;
  render(!entry?.focus);
  if (entry?.modal) await restoreModal(entry.modal);
  else {
    if (entry?.focus) {
      const selector = Object.entries(entry.focus)
        .map(([key, value]) => `[data-${key}="${CSS.escape(value)}"]`)
        .join('');
      if (selector) document.querySelector(selector)?.focus({ preventScroll: true });
    }
    window.scrollTo({ top: entry?.scrollY ?? 0, behavior: 'instant' });
  }
}
async function reconcile() {
  await refresh();
  if ((view === 'encounter' || history.state?.modal?.kind === 'question') && encounter)
    encounter = await api('/explore/encounters/' + encounter.id);
  if (view === 'lesson' && session) session = await api('/sessions/' + session.id);
}
async function run(fn) {
  if (busy) return;
  const position = detailPosition();
  const previous = encounterRevision(encounter);
  let failed = false;
  busy = true;
  app.setAttribute('aria-busy', 'true');
  clearTimeout(noticeTimer);
  notice.hidden = true;
  clearRequestStatus(true);
  const waiting = setTimeout(() => {
    if (
      !document.querySelector('#daily-draw').open &&
      !document.querySelector('#island-transit').open
    )
      requestMessage('서버에 모험 기록을 확인하고 있어요…');
  }, 800);
  const buttons = [
    ...document.querySelectorAll('#app button:not(:disabled),#detail button:not(:disabled)'),
  ];
  buttons.forEach((b) => (b.disabled = true));
  try {
    await fn();
  } catch (error) {
    failed = true;
    clearTimeout(waiting);
    const message =
      error instanceof TypeError ? '다시 연결한 뒤 현재 발견을 이어주세요.' : error.message;
    requestMessage(message + ' 저장된 기록을 확인하고 있어요…', true, 'feedback');
    try {
      await reconcile();
      if (history.state?.modal?.kind === 'question' && encounterRevision(encounter) !== previous)
        updateQuestion();
      else render();
      refreshPreview();
      if (history.state?.modal && !dialog.open) history.back();
    } catch {
      /* Keep the current screen until the server is reachable. */
    }
    toast(message, true);
  } finally {
    clearTimeout(waiting);
    clearRequestStatus();
    busy = false;
    app.removeAttribute('aria-busy');
    buttons.forEach((b) => {
      if (b.isConnected) b.disabled = false;
    });
    updateCountdowns();
    if (journey || state?.activeEncounter)
      app.querySelectorAll('[data-action="node"]').forEach((b) => (b.disabled = true));
    if (failed && encounterRevision(encounter) === previous) restoreDetailPosition(position);
    if (restorePending) void run(restoreHistory);
  }
}
function outfitPreview(itemId) {
  const item = state.catalog.find((i) => i.id === itemId);
  if (!item) return '<h2>소유품을 찾을 수 없어요.</h2>';
  const p = state.player,
    outfit = item.slot === 'outfit' ? item.id : p.outfit,
    accessory = item.slot === 'accessory' ? item.id : p.accessory;
  return `<section class="outfit-preview"><p class="eyebrow">미리 입어보기</p><h2>${esc(item.name)} 미리보기</h2><div class="preview-character">${character({ outfit, accessory, size: 'dressed', decorative: false })}</div><p>${esc(item.description)}</p><p class="small muted">확정한 탐험가에게 입어본 모습이에요.</p>${item.equipped ? '<p class="owned-label">✓ 지금 착용하고 있어요.</p>' : item.owned ? `<button class="button primary wide" data-action="equip" data-item="${item.id}" data-slot="${item.slot}">착용하기</button>` : `<button class="button primary wide" data-action="purchase" data-item="${item.id}" ${p.points < item.price ? 'disabled' : ''}>${item.price}P로 구입</button>${p.points < item.price ? `<p class="small muted">${item.price - p.points}P 더 모으면 구입할 수 있어요.</p>` : ''}`}</section>`;
}
function refreshPreview() {
  const modal = history.state?.modal;
  if (dialog.open && modal?.kind === 'preview')
    showDetail(outfitPreview(modal.itemId), { kind: 'preview', itemId: modal.itemId });
}
function detailPosition() {
  if (!dialog.open) return null;
  const active = dialog.contains(document.activeElement) ? document.activeElement : null;
  return {
    modal: JSON.stringify(history.state?.modal),
    scroll: dialog.scrollTop,
    focus: active?.dataset.action ? Object.entries(active.dataset) : null,
    closeButton: active?.matches('#detail > form button') ?? false,
  };
}
function restoreControl(root, focus) {
  const selector = focus?.map(([key, value]) => `[data-${key}="${CSS.escape(value)}"]`).join('');
  const target = selector ? root.querySelector(selector) : null;
  if (target && !target.disabled) target.focus({ preventScroll: true });
}
function restoreDetailPosition(position) {
  if (!position || !dialog.open || position.modal !== JSON.stringify(history.state?.modal)) return;
  restoreControl(detail, position.focus);
  if (position.closeButton) dialog.querySelector('form button')?.focus({ preventScroll: true });
  dialog.scrollTop = position.scroll;
}
function avatarConfirmation(avatar, difficulty) {
  if (state.player.avatar)
    return '<h2>이미 탐험가를 확정했어요.</h2><p>옷과 소품은 꾸미기에서 바꿀 수 있어요.</p><button class="button primary" data-action="nav" data-view="home">내 마을로</button>';
  return `<section class="avatar-confirmation"><p class="eyebrow">모험의 시작</p><h2>이 탐험가와 시작할까요?</h2><div class="preview-character">${character({ avatar, outfit: 'base', accessory: null, size: 'selection', decorative: false })}</div><p><strong>${avatar === 'male' ? '남성형' : '여성형'} 바람길 탐험가</strong></p><p>시작하면 탐험가 외형을 바꿀 수 없어요.<br>옷과 소품은 모험하며 바꿀 수 있어요.</p><button class="button primary wide" data-action="confirm-begin" data-avatar="${avatar}" data-difficulty="${difficulty}">이 탐험가로 확정하고 시작</button></section>`;
}
function updateCountdowns() {
  if (!state) return;
  const now = Date.now() + serverOffset;
  const status = (retryAt) =>
    retryStatus({
      retryAt: Number(retryAt),
      now,
      lives: state.lives.available,
      active: Boolean(state.activeEncounter),
    });
  document.querySelectorAll('[data-countdown]').forEach((el) => {
    el.textContent = status(el.dataset.countdown).text;
  });
  document.querySelectorAll('[data-ready-at]').forEach((button) => {
    const info = status(button.dataset.readyAt);
    button.disabled = info.disabled || busy;
    button.textContent = info.label;
  });
}
setInterval(() => {
  updateCountdowns();
  const now = Date.now() + serverOffset;
  if (
    state &&
    !document.hidden &&
    !busy &&
    koreaDay(now) !== state.lives.day &&
    now >= nextDayCheckAt
  ) {
    nextDayCheckAt = now + 60000;
    void run(async () => {
      await reconcile();
      render();
    });
  } else if (
    state &&
    view === 'home' &&
    !document.hidden &&
    !busy &&
    now >= nextRecoveryCheckAt &&
    state.recovery.some((card) => !card.archived && !card.ready && card.retryAt <= now)
  ) {
    nextRecoveryCheckAt = now + 60000;
    void run(async () => {
      await reconcile();
      render();
    });
  }
}, 1000);

async function opened(result) {
  encounter = result;
  selectedIsland = encounter.card.regionId;
  await refresh();
  go('encounter');
}
async function openDaily() {
  const controller = new AbortController();
  dailyOpening = controller;
  try {
    const discovery = await discoverDaily({
      state,
      signal: controller.signal,
      open: () => api('/explore/daily', {}),
      refresh: async (result) => {
        encounter = result;
        selectedIsland = result.card.regionId;
        await refresh();
      },
      draw: (result, signal) => {
        clearRequestStatus(true);
        render();
        return drawDailyCard({
          dialog: document.querySelector('#daily-draw'),
          encounter: result,
          region: state.regions.find((r) => r.id === result.card.regionId),
          esc,
          signal,
        });
      },
    });
    if (discovery) go(discovery.accepted ? 'encounter' : 'home');
  } finally {
    if (dailyOpening === controller) dailyOpening = null;
  }
}
function updateQuestion() {
  const modal = history.state?.modal;
  render(modal?.kind !== 'question' && encounter.phase !== 'hint');
  if (modal?.kind === 'question') go('encounter');
}
function startWalk(result, node) {
  encounter = result;
  const region = encounter.card.regionId;
  if (region !== selectedIsland || encounter.mode !== 'node') return go('encounter');
  const controller = new AbortController();
  journey = controller;
  const root = app.querySelector('.walking-map');
  mapPositions[region] = { ...mapPositions[region], targetNode: node, encounterId: encounter.id };
  root.querySelector('.island-playfield').scrollIntoView({ block: 'center', behavior: 'instant' });
  root.querySelector('[data-walk-status]').textContent = '뚜벅뚜벅, 새로운 발견을 만나러 가는 중…';
  void (async () => {
    try {
      const point = await walkExplorer(
        root,
        region,
        mapPositions[region].point ?? 'spawn',
        node,
        controller.signal,
      );
      if (!point || controller.signal.aborted || journey !== controller) return;
      mapPositions[region] = { point, node, targetNode: node, encounterId: encounter.id };
      journey = null;
      go('encounter');
    } catch (error) {
      if (error.name !== 'AbortError') {
        journey = null;
        render();
        toast('이동을 마치지 못했어요. 발견 이어가기로 같은 문제를 열어주세요.', true);
      }
    }
  })();
}
async function answerLegacy(answer) {
  session = await api('/sessions/' + session.id + '/answer', { step: session.step, answer });
  await refresh();
  render();
}
document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled || busy || restorePending) return;
  event.preventDefault();
  rememberCurrent();
  const action = el.dataset.action;
  if (action === 'learning-back')
    return go(
      view === 'lesson' || encounter?.mode.startsWith('daily') ? 'home' : 'islands',
      true,
      true,
    );
  if (action === 'preferences') return showDetail(preferences(context()), { kind: 'preferences' });
  if (action === 'node' && journey) return;
  if (action === 'nav') return go(el.dataset.view);
  if (action === 'choose-avatar') {
    selectedAvatar = el.dataset.avatar;
    return render();
  }
  if (action === 'initial-difficulty') {
    selectedDifficulty = el.dataset.difficulty;
    return render();
  }
  if (action === 'filter') {
    filter = el.dataset.filter;
    collectionPage = 0;
    rememberFilters();
    return render();
  }
  if (action === 'grade-filter') {
    gradeFilter = el.dataset.filter;
    collectionPage = 0;
    rememberFilters();
    return render();
  }
  if (action === 'ownership-filter' || action === 'collection-scope') {
    if (action === 'ownership-filter') ownershipFilter = el.dataset.filter;
    else collectionScope = el.dataset.filter;
    collectionPage = 0;
    rememberFilters();
    return render();
  }
  if (action === 'collection-page') {
    collectionPage = Math.max(0, Number(el.dataset.page) || 0);
    rememberFilters();
    render();
    app.querySelector('#collection-results')?.focus();
    return;
  }
  if (action === 'collection-clear') {
    collectionPage = 0;
    collectionSearch = '';
    collectionDraft = '';
    if (el.dataset.resetFilters === 'true') {
      filter = 'all';
      gradeFilter = 'all';
      ownershipFilter = 'all';
    }
    rememberFilters();
    return render();
  }
  if (action === 'map-region') {
    return visitIsland(el.dataset.region);
  }
  if (action === 'close-question') return dialog.close();
  if (action === 'preview')
    return showDetail(outfitPreview(el.dataset.item), { kind: 'preview', itemId: el.dataset.item });
  if (Object.hasOwn(detailInfo, action)) return showDetail(detailInfo[action], { kind: action });
  if (action === 'begin')
    return showDetail(avatarConfirmation(selectedAvatar, selectedDifficulty), {
      kind: 'avatar',
      avatar: selectedAvatar,
      difficulty: selectedDifficulty,
    });
  if (['daily', 'resume', 'recover', 'node', 'confirm-begin'].includes(action)) closeDetail();
  run(async () => {
    if (action === 'confirm-begin') {
      await api('/avatar', { variant: el.dataset.avatar, regionId: selectedInterest });
      await api('/explore/settings', { difficulty: el.dataset.difficulty });
      await openDaily();
    } else if (action === 'difficulty') {
      state = await api('/explore/settings', { difficulty: el.dataset.difficulty });
      serverOffset = state.serverTime - Date.now();
      render();
      if (dialog.open && history.state?.modal?.kind === 'preferences')
        showDetail(preferences(context()), { kind: 'preferences' });
      toast(
        state.daily
          ? '열린 오늘 카드는 그대로예요. 다음 날 카드 난도를 저장했어요.'
          : '오늘 카드의 난도를 골랐어요.',
      );
    } else if (action === 'daily') await openDaily();
    else if (action === 'node') {
      const result = await api('/explore/nodes', {
        regionId: el.dataset.region,
        difficulty: el.dataset.difficulty,
        nodeId: Number(el.dataset.node),
      });
      await refresh();
      startWalk(result, Number(el.dataset.node));
    } else if (action === 'recover')
      await opened(
        await api(
          '/explore/recovery',
          el.dataset.encounter
            ? { encounterId: el.dataset.encounter }
            : { cardId: el.dataset.card },
        ),
      );
    else if (action === 'resume') {
      await refresh();
      if (!state.activeEncounter)
        throw new Error('진행 중 발견이 없어요. 오늘의 카드나 물음표를 골라주세요.');
      const e = state.activeEncounter,
        pos = mapPositions[e.card.regionId];
      if (view === 'islands' && e.mode === 'node' && pos?.encounterId === e.id) {
        encounter = e;
        selectedIsland = e.card.regionId;
        pos.node = pos.targetNode;
        pos.point = islandLayout(selectedIsland).nodes[pos.node];
        render();
        go('encounter');
      } else await opened(e);
    } else if (action === 'explore-answer') {
      encounter = await api('/explore/encounters/' + encounter.id + '/answer', {
        sequence: encounter.sequence,
        choice: Number(el.dataset.choice),
      });
      await refresh();
      updateQuestion();
      if (encounter.phase === 'hint') {
        const heading = (dialog.open ? detail : app).querySelector('#feedback-heading');
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    } else if (action === 'reveal') {
      encounter = await api('/explore/encounters/' + encounter.id + '/reveal', {});
      await refresh();
      updateQuestion();
    } else if (action === 'finish') {
      await api('/explore/encounters/' + encounter.id + '/finish', {});
      await refresh();
      selectedIsland = encounter.card.regionId;
      if (mapPositions[selectedIsland]) mapPositions[selectedIsland].node = null;
      if (el.dataset.next === 'cards') {
        collectionScope = state.archiveCards.some((c) => c.id === encounter.card.id)
          ? 'archive'
          : 'current';
        ownershipFilter = 'owned';
        gradeFilter = 'all';
        filter = 'all';
        collectionSearch = encounter.card.title;
        collectionDraft = collectionSearch;
        collectionPage = 0;
      }
      if (history.state?.modal?.kind === 'question' && el.dataset.next === 'islands')
        history.back();
      else go(el.dataset.next, true, el.dataset.next === 'islands');
    } else if (action === 'leave') {
      await api('/explore/encounters/' + encounter.id + '/leave', {});
      await refresh();
      go('islands', true, true);
      toast('미완료 카드는 다시 만나볼 카드에 보관했어요.');
    } else if (action === 'explore-card')
      showDetail(explorer.cardDetail(context(), await api('/explore/cards/' + el.dataset.card)), {
        kind: 'card',
        cardId: el.dataset.card,
      });
    else if (action === 'legacy-card') {
      const c = await api('/cards/' + el.dataset.card + '/read', {});
      showDetail(
        `<p class="eyebrow">이전 도감</p><h2>${esc(c.title)}</h2>${adventure.badge(c.grade)}<p>${esc(c.explanation)}</p><a class="source" href="${esc(c.source.url)}" target="_blank" rel="noopener noreferrer">${esc(c.source.label)} ↗</a><p class="small muted">업데이트 전 도감과 획득 등급을 보존한 카드예요.</p>`,
        { kind: 'legacy-card' },
      );
    } else if (action === 'legacy-resume') {
      await refresh();
      session = state.legacyActive;
      if (!session) throw new Error('이전 탐험을 이미 마쳤어요.');
      go('lesson');
    } else if (action === 'answer') await answerLegacy(Number(el.dataset.choice));
    else if (action === 'ack') {
      session = await api('/sessions/' + session.id + '/ack', { step: session.step });
      await refresh();
      render(true);
    } else if (action === 'cancel-retry') {
      await api('/sessions/' + session.id + '/cancel', {});
      await refresh();
      go('home');
    } else if (action === 'purchase') {
      await api('/purchases', { itemId: el.dataset.item });
      await refresh();
      render();
      refreshPreview();
      toast('내 소유품에 추가했어요. 착용하기로 입어보세요.');
    } else if (['equip', 'reset-outfit', 'reset-accessory'].includes(action)) {
      const slot =
          action === 'equip' ? el.dataset.slot : action === 'reset-outfit' ? 'outfit' : 'accessory',
        itemId = action === 'equip' ? el.dataset.item : slot === 'outfit' ? 'base' : null;
      await api('/equipment', { slot, itemId });
      await refresh();
      render();
      refreshPreview();
      toast('꾸미기를 저장했어요.');
    } else if (action === 'reload') {
      await reconcile();
      render();
    }
  });
});
document.addEventListener('submit', (event) => {
  if (event.target.id !== 'short-answer-form') return;
  event.preventDefault();
  if (!busy) run(() => answerLegacy(document.querySelector('#short-answer').value));
});
window.addEventListener('offline', () =>
  toast('연결이 끊겼어요. 다시 연결한 뒤 현재 발견을 이어주세요.', true),
);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state && !busy) {
    const position = detailPosition();
    const active = document.activeElement;
    const appPosition =
      app.contains(active) && active?.dataset.action
        ? { view, focus: Object.entries(active.dataset), scroll: window.scrollY }
        : null;
    const previous = encounterRevision(encounter);
    void run(async () => {
      await reconcile();
      if (history.state?.modal?.kind === 'question' && encounterRevision(encounter) !== previous)
        updateQuestion();
      else render();
      refreshPreview();
      const modal = history.state?.modal;
      if (dialog.open && modal?.kind === 'card')
        showDetail(
          explorer.cardDetail(context(), await api('/explore/cards/' + modal.cardId)),
          modal,
        );
    }).then(() => {
      if (history.state?.modal?.kind !== 'question' || encounterRevision(encounter) === previous)
        restoreDetailPosition(position);
      if (
        !dialog.open &&
        !busy &&
        appPosition?.view === view &&
        encounterRevision(encounter) === previous
      ) {
        restoreControl(app, appPosition.focus);
        window.scrollTo({ top: appPosition.scroll, behavior: 'instant' });
      }
    });
  }
});
app.addEventListener('input', (event) => {
  if (event.target.matches('[data-collection-search] input'))
    collectionDraft = event.target.value.slice(0, 80);
});
app.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-collection-search]');
  if (!form) return;
  event.preventDefault();
  collectionSearch = String(new FormData(form).get('query') ?? '')
    .trim()
    .slice(0, 80);
  collectionDraft = collectionSearch;
  collectionPage = 0;
  rememberFilters();
  render();
  app.querySelector('#collection-results')?.focus();
});
window.addEventListener('popstate', () => {
  islandTravel?.abort();
  islandTravel = null;
  cancelWalk();
  dailyOpening?.abort();
  restorePending = true;
  if (!busy) void run(restoreHistory);
});
dialog.addEventListener('close', () => {
  clearRequestStatus(true);
  if (!dialog.open) detail.replaceChildren();
  if (programmaticCloses) {
    programmaticCloses--;
    return;
  }
  if (history.state?.vereum && history.state.modal) {
    restorePending = true;
    history.back();
  }
});
try {
  const entry = currentNavigationEntry();
  await refresh();
  selectedIsland = state.player.preferredRegion;
  await loadRoute(entry);
  history.replaceState(
    { ...navigationState(), ...(entry?.modal ? { modal: entry.modal } : {}) },
    '',
    routeUrl(),
  );
  render();
  if (entry?.modal) await restoreModal(entry.modal);
} catch (error) {
  app.innerHTML =
    '<main class="boot"><span class="brand">VEREUM ✦</span><h1>모험 기록을 불러오지 못했어요.</h1><p>VEREUM 서버가 켜져 있는지 확인해주세요.</p><button class="button primary" id="retry-boot">다시 연결하기</button></main>';
  document.querySelector('#retry-boot').addEventListener('click', () => location.reload());
  toast(error.message, true);
}
