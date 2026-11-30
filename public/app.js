import * as adventure from './adventure-ui.js';
import * as explorer from './exploration-ui.js';
import { retryStatus, parseRoute, koreaDay, encounterRevision } from './experience-state.js';
import { islandLayout, positionScene, walkExplorer } from './island-walk.js';
import { drawDailyCard } from './daily-draw.js';
import { discoverDaily } from './daily-discovery.js';
import { createApiClient } from './api-client.js';
import { islandWorlds, travelIsland } from './island-world.js';
import { personalSpace } from './personal-space.js';
import {
  recordSafetyPanel,
  recoveryConsent,
  recoveryKeyView,
  recoveryForm,
} from './record-recovery.js';
import { mobileHome, preferences } from './mobile-home.js';
import { learningScreen } from './learning-screen.js';
import { installHelp, promptInstall, registerOfflineNotice } from './app-install.js';
import { serviceInformation } from './service-information.js';
import { loadReadingSize, applyReadingSize, readingPreferences } from './reading-preferences.js';
import { createHomeContinuity, mapTrails } from './home-continuity.js';
import { createKnowledgeTools } from './knowledge-tools-controller.js';
import { createNotebookController } from './notebook-controller.js';
import { createQaTools } from './qa-tools-controller.js';
import { renderTrailHome, renderTrailLibrary, renderTrailDetail } from './knowledge-trails.js';
const homeContinuity = createHomeContinuity();
let notebookQuery = '';
let readingSize = loadReadingSize();
applyReadingSize(readingSize);
const noteDrafts = new Map();
const feedbackDrafts = new Map(),
  sentFeedback = new Set();
let readerCard = null;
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
  profileTab = 'records',
  gradeFilter = 'all',
  ownershipFilter = 'all',
  collectionScope = 'current',
  filter = 'all',
  collectionPage = 0,
  collectionSort = 'recent',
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
function sizeDialogViewport() {
  const viewport = window.visualViewport;
  const height = viewport?.height ?? innerHeight,
    top = viewport?.offsetTop ?? 0;
  const style = document.documentElement.style;
  style.setProperty('--visual-height', `${height}px`);
  style.setProperty('--visual-top', `${top}px`);
  style.setProperty('--keyboard-inset', `${Math.max(0, innerHeight - height - top)}px`);
}
window.visualViewport?.addEventListener('resize', sizeDialogViewport);
window.visualViewport?.addEventListener('scroll', sizeDialogViewport);
window.addEventListener('resize', sizeDialogViewport);
sizeDialogViewport();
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
const iconFiles = {
  home: 'house',
  islands: 'compass',
  cards: 'book-open',
  wardrobe: 'shirt',
  arrow: 'arrow-right',
  back: 'arrow-left',
  boat: 'sailboat',
  star: 'sparkles',
  check: 'check',
  heart: 'heart',
  settings: 'settings-2',
  down: 'chevron-down',
  close: 'x',
  bookmark: 'bookmark',
  notebook: 'notebook-pen',
  calendar: 'calendar-days',
  key: 'key-round',
  shield: 'shield-check',
  download: 'download',
  message: 'message-square',
};
const icon = (name) =>
  `<img class="icon" src="/assets/icons/${iconFiles[name] ?? 'sparkles'}.svg" width="22" height="22" alt="" aria-hidden="true" draggable="false">`;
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
  collectionSort,
  selectedAvatar,
  selectedInterest,
  selectedDifficulty,
  selectedIsland,
  noteDrafts,
  feedbackDrafts,
  sentFeedback,
  profileTab,
  readingSize,
  continuity: homeContinuity.snapshot(state),
  renderTrailHome: () => renderTrailHome(context()),
  renderMapTrails: () => mapTrails(context()),
});
const legacyContext = () => ({ ...context(), state: state.legacyState });
function character({
  avatar = state?.player.avatar ?? selectedAvatar,
  outfit = state?.player.outfit ?? 'base',
  accessory = state?.player.accessory,
  size = '',
  decorative = true,
} = {}) {
  return `<span class="character ${size}"><img src="/assets/${avatar}-${outfit === 'ocean-cape' ? 'ocean' : 'base'}.webp" alt="${decorative ? '' : `${avatar === 'male' ? '남성형' : '여성형'} 바람길 탐험가${outfit === 'ocean-cape' ? ', 바다빛 망토 착용' : ''}`}" draggable="false">${accessory === 'star-badge' ? '<img class="badge" src="/assets/illustrated/star-badge.webp" alt="별빛 배지 착용">' : ''}</span>`;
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
const api = createApiClient({ getRecordScope: () => state?.recordScope });
const knowledgeTools = createKnowledgeTools({
  api,
  context,
  show: showKnowledgeDetail,
  current: (kind, cardId) =>
    dialog.open && history.state?.modal?.kind === kind && history.state?.modal?.cardId === cardId,
  notify: toast,
});
const notebook = createNotebookController({
  api,
  context,
  show: showKnowledgeDetail,
  current: () => dialog.open && ['notebook', 'notebook-edit'].includes(history.state?.modal?.kind),
  notify: toast,
});
const qaTools = createQaTools({
  api,
  context,
  show: showKnowledgeDetail,
  current: (kind) => dialog.open && history.state?.modal?.kind === kind,
  notify: toast,
  applyDifficulty: async (difficulty) => {
    selectedDifficulty = difficulty;
    if (state.player.avatar) {
      await api('/explore/settings', { difficulty });
      await refresh();
    }
    closeDetail();
    history.replaceState(navigationState(), '', routeUrl());
    render();
    toast(
      state.player.avatar && state.daily
        ? '오늘 카드는 그대로예요. 다음 날부터 선택한 난도를 적용해요.'
        : '선택한 난도로 시작할 수 있어요.',
    );
  },
});
async function refresh() {
  const next = await api('/explore/state');
  if (state?.recordScope && state.recordScope !== next.recordScope) {
    cancelWalk();
    islandTravel?.abort();
    dailyOpening?.abort();
    closeDetail();
    detail.replaceChildren();
    noteDrafts.clear();
    notebookQuery = '';
    feedbackDrafts.clear();
    sentFeedback.clear();
    readerCard = encounter = session = null;
    for (const key of Object.keys(mapPositions)) delete mapPositions[key];
    state = next;
    serverOffset = next.serverTime - Date.now();
    view = 'home';
    profileTab = 'records';
    collectionSearch = collectionDraft = '';
    filter = gradeFilter = ownershipFilter = 'all';
    collectionScope = 'current';
    collectionPage = 0;
    collectionSort = 'recent';
    selectedIsland = next.player.preferredRegion;
    history.replaceState(navigationState(), '', '/#home');
    const error = new Error('연결된 기록이 바뀌었어요. 현재 기록으로 돌아왔어요.');
    error.code = 'RECORD_CHANGED';
    throw error;
  }
  state = next;
  serverOffset = state.serverTime - Date.now();
}
function nav() {
  return `<nav class="nav" aria-label="주 메뉴">${[
    ['home', '오늘'],
    ['islands', '탐험'],
    ['cards', '도감'],
    ['wardrobe', '내 공간'],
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
    ? `<button class="app-back" data-action="learning-back" aria-label="${daily ? '오늘로' : '지도로'}">${icon('back')}</button><div class="app-location"><strong>${daily ? '오늘의 카드' : esc(region?.short ?? '이전 탐험')}</strong><span>${encounter?.archived ? '보관한 발견' : esc(region?.domain ?? '')}</span></div>`
    : '<a class="mobile-brand" href="#home" data-action="nav" data-view="home">VEREUM</a>';
  return `<div class="mobile-app app-view-${view} ${['islands', 'encounter'].includes(view) ? `world-${regionId}` : ''}"><header class="topbar app-topbar">${header}<button class="token-wallet" data-action="token-info" aria-label="남은 라이프 ${state.lives.available}개">${icon('heart')}<strong>${state.lives.available}</strong></button>${learning || view !== 'wardrobe' || profileTab !== 'wardrobe' ? '' : `<div class="wallet" aria-label="보유 포인트"><span class="point-icon">P</span><strong>${state.player.points.toLocaleString()}</strong></div>`}</header><div class="offline-banner" data-network-banner role="status" ${navigator.onLine ? 'hidden' : ''}><span>연결이 끊겼어요. 저장한 기록은 그대로예요.</span><button data-action="reload">다시 확인</button></div><main id="main">${content}</main>${learning ? '' : `<aside class="sidebar app-tabbar">${nav()}</aside>`}</div>`;
}

function wardrobe() {
  return personalSpace(context());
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
          'tab',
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

  navigationObserver.disconnect();
  const navigation = app.querySelector('.sidebar');
  if (navigation) navigationObserver.observe(navigation);
  else document.documentElement.style.setProperty('--navigation-height', '0px');
  if (view === 'cards' && !focus && filtersOpen)
    app.querySelector('.collection-filters').open = true;
  if (view === 'islands') positionScene(app, selectedIsland, mapPositions[selectedIsland]);
  document.title = `VEREUM · ${!state.player.avatar ? '모험의 시작' : ({ home: '오늘의 카드', islands: '물음표 탐험', cards: '카드 도감', encounter: '퀴즈', lesson: '이전 탐험', wardrobe: '내 공간' }[view] ?? '작은 발견')}`;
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
    recordScope: state?.recordScope,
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
    collectionSort,
    profileTab,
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
        collectionSort,
      },
      '',
    );
}
function forgetRecoverySecret() {
  for (const input of detail.querySelectorAll('[data-recovery-value],#record-recovery-key')) {
    input.value = '';
    input.textContent = '';
  }
}
function closeDetail() {
  knowledgeTools.dispose();
  notebook.dispose();
  qaTools.dispose();
  forgetRecoverySecret();
  clearRequestStatus(true);
  if (dialog.open) {
    programmaticCloses++;
    dialog.close();
    detail.replaceChildren();
  }
}
async function visitIsland(regionId) {
  if (restorePending || !state.regions.some((r) => r.id === regionId)) return;
  if (view === 'islands' && selectedIsland === regionId) {
    closeDetail();
    return;
  }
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
  if (entry?.recordScope && entry.recordScope !== state.recordScope) {
    entry = null;
    view = 'home';
    history.replaceState(navigationState(), '', '/#home');
  }
  const route = parseRoute(location.hash);
  let nextEncounter = null,
    nextSession = null;
  try {
    if (route.view === 'encounter') nextEncounter = await api('/explore/encounters/' + route.id);
    if (route.view === 'lesson') nextSession = await api('/sessions/' + route.id);
  } catch (error) {
    if (error.status !== 404) throw error;
    view = 'home';
    encounter = session = null;
    history.replaceState(navigationState(), '', '/#home');
    toast(
      '이 화면의 기록을 열 수 없어 오늘로 돌아왔어요. 복구키가 있다면 기록을 가져올 수 있어요.',
    );
    return;
  }
  view = route.view;
  profileTab = entry?.profileTab === 'wardrobe' ? 'wardrobe' : 'records';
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
  ownershipFilter = ['all', 'owned', 'missing', 'saved', 'noted'].includes(entry?.ownershipFilter)
    ? entry.ownershipFilter
    : ['owned', 'missing'].includes(entry?.gradeFilter)
      ? entry.gradeFilter
      : 'all';
  collectionScope = entry?.collectionScope === 'archive' ? 'archive' : 'current';
  collectionSort = entry?.collectionSort === 'name' ? 'name' : 'recent';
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
  dialog.classList.toggle(
    'reader-sheet',
    [
      'card',
      'compare-picker',
      'card-comparison',
      'postcard',
      'trails',
      'trail',
      'notebook',
      'notebook-edit',
      'difficulty-taster',
      'curation',
      'trail-postcard',
      'definition-copy',
    ].includes(history.state?.modal?.kind),
  );
  detail.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector(':scope > form button').textContent = detail.querySelector(
    '.avatar-confirmation',
  )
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
  'token-info':
    '<h2>라이프 안내</h2><ul class="rules-list"><li>매일 한국 시간 0시에 3개로 충전돼요.</li><li>정답이면 줄지 않아요. 오답은 같은 카드에서 하루 최대 1개만 차감돼요.</li><li>힌트를 받은 뒤 한 번 더 답할 수 있어요. 추가 라이프는 쓰지 않아요.</li><li>카드를 못 모았으면 문제를 마친 뒤 10분 후 재도전할 수 있어요.</li><li>라이프가 없어도 열린 힌트와 해설은 마칠 수 있어요. 새 문제는 충전 뒤 풀 수 있어요.</li></ul><p class="small muted">추가 라이프와 이용권 결제는 아직 제공하지 않아요.</p>',
};
function currentNavigationEntry() {
  const entry = history.state;
  if (entry?.recordScope && state?.recordScope && entry.recordScope !== state.recordScope) {
    view = 'home';
    const clean = navigationState();
    history.replaceState(clean, '', '/#home');
    return clean;
  }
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
function showKnowledgeDetail(html, meta) {
  if (restorePending) return;
  const previous = history.state?.modal?.kind;
  if (previous === 'notebook-edit' && meta.kind === 'notebook') {
    // Return to the existing list entry instead of adding an identical list
    // behind the saved one; one close should still leave the notebook.
    history.back();
    return;
  }
  const nested =
    (previous === 'card' && ['compare-picker', 'postcard', 'definition-copy'].includes(meta.kind)) ||
    (previous === 'compare-picker' && meta.kind === 'card-comparison') ||
    (previous === 'trails' && meta.kind === 'trail') ||
    (previous === 'notebook' && ['card', 'notebook-edit'].includes(meta.kind)) ||
    (previous === 'trail' && meta.kind === 'trail-postcard');
  if (!nested) return showDetail(html, meta);
  history.pushState({ ...navigationState(), modal: meta }, '', routeUrl());
  displayDetail(html);
}
async function restoreModal(modal) {
  let html = Object.hasOwn(detailInfo, modal.kind) ? detailInfo[modal.kind] : null;
  if (modal.kind === 'about' || modal.kind === 'recovery-key') html = recordSafetyPanel(context());
  if (modal.kind === 'recovery-consent') html = recoveryConsent(context());
  if (modal.kind === 'recovery-restore') html = recoveryForm(context());
  if (modal.kind === 'service-info') html = serviceInformation(context());
  if (modal.kind === 'install-help') html = installHelp();
  if (['compare-picker', 'card-comparison', 'postcard'].includes(modal.kind)) {
    await knowledgeTools.open(modal);
    return;
  }
  if (modal.kind === 'notebook') {
    await notebook.open(notebookQuery);
    return;
  }
  if (modal.kind === 'notebook-edit') {
    await notebook.edit(modal.cardId, notebookQuery);
    return;
  }
  if (['difficulty-taster', 'curation', 'trail-postcard', 'definition-copy'].includes(modal.kind)) {
    await qaTools.open(modal);
    return;
  }
  if (modal.kind === 'trails') html = renderTrailLibrary(context());
  if (modal.kind === 'trail') html = renderTrailDetail(context(), modal.trailId);
  if (modal.kind === 'card') {
    readerCard = await readCardForCurrentRecord(modal.cardId);
    html = explorer.cardDetail(context(), readerCard);
  }
  if (modal.kind === 'preview') html = outfitPreview(modal.itemId);
  if (modal.kind === 'preferences') html = preferences(context());
  if (modal.kind === 'reading-settings')
    html = `<section class="reading-settings"><h2>읽기 편한 글자 크기</h2>${readingPreferences(context(), { expanded: true })}</section>`;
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
    if (error.code === 'RECORD_CHANGED') {
      closeDetail();
      try {
        await refresh();
      } catch {
        // refresh clears private state when it observes the new record. A network
        // failure must not reopen the stale private reader while reconnecting.
      }
      render(true);
      toast(error.message);
      return;
    }
    const message =
      error instanceof TypeError ? '다시 연결한 뒤 풀던 문제를 이어주세요.' : error.message;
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
function syncNoteDraft(cardId, journal) {
  const draft = noteDrafts.get(cardId);
  if (!draft) return;
  if (draft.text === journal.note) noteDrafts.delete(cardId);
  else if (draft.baseRevision === journal.revision) return;
  else if (draft.baseNote === journal.note) draft.baseRevision = journal.revision;
  else draft.conflict = true;
}
async function readCardForCurrentRecord(cardId) {
  const scope = state.recordScope;
  const next = await api('/explore/cards/' + encodeURIComponent(cardId));
  if (state.recordScope !== scope || next.recordScope !== scope) {
    await refresh();
    throw new Error('연결된 기록이 바뀌었어요. 현재 도감에서 다시 열어주세요.');
  }
  return next;
}
async function verifyJournalRecord(journal, scope) {
  if (state.recordScope !== scope || journal.recordScope !== scope) {
    await refresh();
    throw new Error('연결된 기록이 바뀌었어요. 현재 기록에서 메모를 다시 확인해주세요.');
  }
}
async function showCard(cardId) {
  knowledgeTools.dispose();
  qaTools.dispose();
  const next = await readCardForCurrentRecord(cardId);
  if (next.journal) syncNoteDraft(cardId, next.journal);
  readerCard = next;
  notebook.dispose();
  showKnowledgeDetail(explorer.cardDetail(context(), next), { kind: 'card', cardId });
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
    editable:
      active?.id && active.matches('input,textarea,select')
        ? { id: active.id, start: active.selectionStart, end: active.selectionEnd }
        : null,
    noteSubmit: Boolean(active?.matches('[data-card-note] button[type=submit]')),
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
  if (position.closeButton)
    dialog.querySelector(':scope > form button')?.focus({ preventScroll: true });
  if (position.noteSubmit)
    detail.querySelector('[data-card-note] button[type=submit]')?.focus({ preventScroll: true });
  if (position.editable) {
    const input = detail.querySelector('#' + CSS.escape(position.editable.id));
    if (input) {
      input.focus({ preventScroll: true });
      if (typeof input.setSelectionRange === 'function' && position.editable.start !== null)
        input.setSelectionRange(position.editable.start, position.editable.end);
    }
  }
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
  root.querySelector('[data-walk-status]').textContent = '고른 물음표로 이동 중…';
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
        toast('이동을 마치지 못했어요. 문제 이어풀기로 같은 문제를 열어주세요.', true);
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
  if (action === 'dismiss-backup-reminder' || action === 'dismiss-rediscovery') {
    if (action === 'dismiss-backup-reminder') homeContinuity.dismissBackup(state);
    else homeContinuity.dismissRediscovery(state);
    const scroll = window.scrollY;
    render();
    window.scrollTo({ top: scroll, behavior: 'instant' });
    return;
  }
  if (action === 'reading-settings')
    return showDetail(
      `<section class="reading-settings"><h2>읽기 편한 글자 크기</h2>${readingPreferences(context(), { expanded: true })}</section>`,
      { kind: 'reading-settings' },
    );
  if (action === 'qa-definition-copy')
    return void run(() => qaTools.copyDefinition(el.dataset.card));
  if (action === 'qa-taster-open')
    return void run(() => qaTools.open({ kind: 'difficulty-taster' }));
  if (action === 'qa-curation-open') return void run(() => qaTools.open({ kind: 'curation' }));
  if (action === 'qa-trail-postcard')
    return void run(() => qaTools.open({ kind: 'trail-postcard', trailId: el.dataset.trail }));
  if (action.startsWith('qa-')) return void run(() => qaTools.action(action, el.dataset));
  if (action === 'notebook-edit')
    return void run(() => notebook.edit(el.dataset.card, notebookQuery));
  if (action === 'notebook-cancel-edit') return void run(() => notebook.cancelEdit());
  if (action === 'notebook-discard-edit') return void run(() => notebook.discardEdit());
  if (action === 'notebook-accept-latest') return void run(() => notebook.acceptLatest());
  if (action === 'collection-sort') {
    collectionSort = el.dataset.sort === 'name' ? 'name' : 'recent';
    collectionPage = 0;
    rememberFilters();
    render();
    app.querySelector('[data-action=collection-sort]')?.focus({ preventScroll: true });
    return;
  }
  if (action === 'notebook-open') {
    notebookQuery = '';
    return void run(async () => {
      await refresh();
      await notebook.open();
    });
  }
  if (action === 'notebook-download') {
    try {
      if (!notebook.download()) toast('노트를 다시 열고 저장해주세요.', true);
    } catch (error) {
      toast(error.message, true);
    }
    return;
  }
  if (action === 'reading-size') {
    readingSize = el.dataset.size;
    const stored = applyReadingSize(readingSize);
    for (const button of detail.querySelectorAll('[data-action=reading-size]'))
      button.setAttribute('aria-pressed', String(button.dataset.size === readingSize));
    if (!stored) toast('글자 크기를 적용했어요. 이 브라우저에서는 설정을 보관할 수 없어요.');
    return;
  }
  if (action === 'trails-open')
    return showDetail(renderTrailLibrary(context()), { kind: 'trails' });
  if (action === 'trail-open')
    return showKnowledgeDetail(renderTrailDetail(context(), el.dataset.trail), {
      kind: 'trail',
      trailId: el.dataset.trail,
    });
  if (action === 'trail-select') {
    const trailId = history.state?.modal?.trailId;
    if (!state.trails?.some((trail) => trail.id === trailId)) return;
    return void run(async () => {
      state = await api('/explore/trails/preference', { trailId: el.dataset.trail || null });
      serverOffset = state.serverTime - Date.now();
      render();
      showKnowledgeDetail(renderTrailDetail(context(), trailId), { kind: 'trail', trailId });
      toast(
        state.trailPreference
          ? '홈에서 이 여정을 먼저 보여드려요.'
          : '나의 여정 선택을 해제했어요.',
      );
    });
  }
  if (action === 'trail-map') {
    const trail = state.trails?.find(
      (item) =>
        item.next?.regionId === el.dataset.region &&
        item.next?.difficulty === el.dataset.difficulty,
    );
    if (!trail) return toast('이 여정의 다음 탐험을 다시 확인해주세요.', true);
    return void run(async () => {
      await visitIsland(el.dataset.region);
      const node = app.querySelector(
        `[data-action=node][data-difficulty="${el.dataset.difficulty}"]`,
      );
      node?.focus({ preventScroll: true });
      node?.scrollIntoView({ block: 'center', behavior: 'instant' });
      toast('추천 난도의 물음표를 골라보세요. 문제는 무작위로 만나요.');
    });
  }
  if (['card-compare', 'compare-with', 'card-postcard'].includes(action)) {
    return void run(async () => {
      await refresh();
      await knowledgeTools.open({
        kind:
          action === 'card-postcard'
            ? 'postcard'
            : action === 'compare-with'
              ? 'card-comparison'
              : 'compare-picker',
        cardId: el.dataset.card,
        otherId: el.dataset.other,
      });
    });
  }
  if (action === 'postcard-generate') return void knowledgeTools.generate();
  if (action === 'postcard-download') {
    try {
      if (!knowledgeTools.download()) {
        const cardId = history.state?.modal?.cardId;
        void run(async () => {
          await refresh();
          await knowledgeTools.open({ kind: 'postcard', cardId });
          toast('이미지를 다시 만들어 저장해주세요.');
        });
      }
    } catch {
      toast('이미지를 저장하지 못했어요. 다시 시도해주세요.', true);
    }
    return;
  }
  if (action === 'postcard-share') return void knowledgeTools.share();
  if (action === 'install-help') return showDetail(installHelp(), { kind: 'install-help' });
  if (action === 'install-app') {
    void promptInstall()
      .then((accepted) => {
        if (accepted) toast('브라우저의 설치 안내를 확인해주세요.');
        showDetail(installHelp(), { kind: 'install-help' });
      })
      .catch(() => toast('브라우저 메뉴의 홈 화면 추가를 이용해주세요.', true));
    return;
  }
  if (action === 'about') return showDetail(recordSafetyPanel(context()), { kind: 'about' });
  if (action === 'service-info')
    return showDetail(serviceInformation(context()), { kind: 'service-info' });
  if (action === 'recovery-issue')
    return showDetail(recoveryConsent(context()), { kind: 'recovery-consent' });
  if (action === 'restore-records')
    return showDetail(recoveryForm(context()), { kind: 'recovery-restore' });
  if (action === 'discard-note') {
    noteDrafts.delete(el.dataset.card);
    const position = detailPosition();
    showDetail(explorer.cardDetail(context(), readerCard), {
      kind: 'card',
      cardId: el.dataset.card,
    });
    restoreDetailPosition(position);
    detail.querySelector('#card-note-input')?.focus({ preventScroll: true });
    return;
  }
  if (action === 'discard-feedback') {
    feedbackDrafts.delete(el.dataset.card);
    const form = el.closest('[data-content-feedback]');
    form.reset();
    form.elements.message.value = '';
    form.elements.message.defaultValue = '';
    form.elements.reason.value = 'unclear';
    form.dataset.request = crypto.randomUUID();
    const disclosure = form.closest('details');
    disclosure.open = false;
    disclosure.querySelector('summary').focus({ preventScroll: true });
    return;
  }
  if (action === 'recovery-kept') {
    forgetRecoverySecret();
    return dialog.close();
  }
  if (action === 'show-recovery-key') {
    const input = detail.querySelector('#record-recovery-key');
    if (!input) return;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    el.setAttribute('aria-pressed', String(visible));
    el.textContent = visible ? '숨기기' : '보기';
    return;
  }
  if (action === 'copy-recovery') {
    const input = detail.querySelector('[data-recovery-value]');
    if (!input) return;
    const fallback = () => {
      input.focus();
      input.select();
      toast('키를 선택했어요. 직접 복사해 안전한 곳에 보관해주세요.');
    };
    if (!navigator.clipboard?.writeText) return fallback();
    void navigator.clipboard
      .writeText(input.value)
      .then(() => toast('복사했어요. 안전한 곳에 보관해주세요.'))
      .catch(fallback);
    return;
  }
  if (action === 'learning-back')
    return go(
      view === 'lesson' || encounter?.mode.startsWith('daily') ? 'home' : 'islands',
      true,
      true,
    );
  if (action === 'preferences') return showDetail(preferences(context()), { kind: 'preferences' });
  if (action === 'note-reviewed') {
    const draft = noteDrafts.get(el.dataset.card);
    if (draft) {
      draft.baseRevision = Number(el.dataset.revision);
      draft.baseNote = readerCard?.journal?.note ?? '';
      draft.conflict = false;
    }
    if (readerCard)
      showDetail(explorer.cardDetail(context(), readerCard), {
        kind: 'card',
        cardId: readerCard.id,
      });
    return;
  }
  if (action === 'node' && journey) return;
  if (action === 'nav') return go(el.dataset.view);
  if (action === 'profile-tab') {
    profileTab = el.dataset.tab === 'wardrobe' ? 'wardrobe' : 'records';
    history.replaceState(navigationState(), '', routeUrl());
    return render();
  }
  if (action === 'profile-records') {
    profileTab = 'records';
    return go('wardrobe');
  }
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
    if (action === 'confirm-recovery-issue') {
      const result = await api('/records/key', { confirm: true });
      await refresh();
      render();
      showDetail(recoveryKeyView(context(), result), { kind: 'recovery-key' });
    } else if (action === 'confirm-begin') {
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
        throw new Error('풀던 문제가 없어요. 오늘의 카드나 물음표를 골라주세요.');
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
      toast('문제를 재도전할 카드에 보관했어요.');
    } else if (action === 'explore-card') await showCard(el.dataset.card);
    else if (action === 'save-card') {
      const cardId = el.dataset.card,
        position = detailPosition(),
        scope = state.recordScope;
      const current =
        readerCard?.id === cardId ? readerCard : await readCardForCurrentRecord(cardId);
      const journal = await api('/explore/cards/' + cardId + '/journal', {
        saved: !current.journal.saved,
        expectedRecordScope: scope,
      });
      await verifyJournalRecord(journal, scope);
      syncNoteDraft(cardId, journal);
      readerCard = { ...current, journal };
      await refresh();
      render();
      showDetail(explorer.cardDetail(context(), readerCard), { kind: 'card', cardId });
      restoreDetailPosition(position);
      toast(
        journal.saved
          ? '저장한 카드에 추가했어요.'
          : '따로 저장한 목록에서 뺐어요. 도감에는 그대로 있어요.',
      );
    } else if (action === 'legacy-card') {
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
  const notebookEdit = event.target.closest('[data-notebook-note]');
  if (notebookEdit) {
    event.preventDefault();
    if (busy || restorePending) return;
    return void run(async () => {
      await notebook.save();
      await refresh();
      render();
    });
  }
  const noteSearch = event.target.closest('[data-notebook-search]');
  if (noteSearch) {
    event.preventDefault();
    if (busy || restorePending) return;
    notebookQuery = String(new FormData(noteSearch).get('query') ?? '')
      .trim()
      .slice(0, 120);
    return void run(async () => {
      await refresh();
      await notebook.open(notebookQuery);
    });
  }
  const compare = event.target.closest('[data-compare-search]');
  if (compare) {
    event.preventDefault();
    if (busy || restorePending) return;
    const modal = history.state?.modal;
    const query = String(new FormData(compare).get('query') ?? '')
      .trim()
      .slice(0, 80);
    return void run(async () => {
      await refresh();
      await knowledgeTools.open({ kind: 'compare-picker', cardId: modal?.cardId, query });
    });
  }
  const feedback = event.target.closest('[data-content-feedback]');
  if (feedback) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(feedback),
      cardId = feedback.dataset.card;
    const body = {
      reason: String(values.get('reason')),
      message: String(values.get('message') ?? ''),
      requestId: feedback.dataset.request,
    };
    if ([...body.message].length > 600) return toast('의견은 600자까지 남길 수 있어요.', true);
    feedbackDrafts.set(cardId, body);
    const position = detailPosition();
    run(async () => {
      await api('/explore/cards/' + cardId + '/feedback', body);
      feedbackDrafts.delete(cardId);
      sentFeedback.add(cardId);
      if (dialog.open && history.state?.modal?.kind === 'card' && readerCard?.id === cardId)
        showDetail(explorer.cardDetail(context(), readerCard), { kind: 'card', cardId });
      else {
        const scroll = window.scrollY;
        render();
        window.scrollTo({ top: scroll, behavior: 'instant' });
      }
      restoreDetailPosition(position);
      toast('의견을 남겼어요. 콘텐츠 검토에 참고할게요.');
    });
    return;
  }
  const recovery = event.target.closest('[data-record-recovery]');
  if (recovery) {
    event.preventDefault();
    if (busy) return;
    if (noteDrafts.size || feedbackDrafts.size)
      return toast('작성 중인 내용을 먼저 저장하거나 의견을 남긴 뒤 기록을 가져와주세요.', true);
    const data = new FormData(recovery);
    run(async () => {
      const requestedAt = state.serverTime;
      try {
        await api('/records/recover', {
          key: String(data.get('key') ?? ''),
          confirm: data.get('confirm') === 'on',
        });
      } catch (error) {
        await refresh();
        if (!state.recordSafety.lastRecoveredAt || state.recordSafety.lastRecoveredAt < requestedAt)
          throw error;
      }
      location.replace('/#home');
    });
    return;
  }
  const noteForm = event.target.closest('[data-card-note]');
  if (noteForm) {
    event.preventDefault();
    if (busy) return;
    const cardId = noteForm.dataset.card;
    const text = noteForm.querySelector('textarea').value;
    if ([...text].length > 600) return toast('메모는 600자까지 저장할 수 있어요.', true);
    const baseRevision = Number(noteForm.dataset.revision);
    const position = detailPosition();
    const scope = state.recordScope;
    run(async () => {
      try {
        const journal = await api('/explore/cards/' + cardId + '/journal', {
          note: text,
          revision: baseRevision,
          expectedRecordScope: scope,
        });
        await verifyJournalRecord(journal, scope);
        const draft = noteDrafts.get(cardId);
        if (draft?.text === text) noteDrafts.delete(cardId);
        else if (draft) {
          draft.baseRevision = journal.revision;
          draft.baseNote = journal.note;
        }
        readerCard = { ...readerCard, journal };
        const currentPosition = detailPosition();
        showDetail(explorer.cardDetail(context(), readerCard), { kind: 'card', cardId });
        restoreDetailPosition(currentPosition?.editable ? currentPosition : position);
        toast('메모를 저장했어요.');
      } catch (error) {
        if (error.code === 'JOURNAL_CHANGED') {
          const draft = noteDrafts.get(cardId) ?? {
            text,
            baseRevision,
            baseNote: readerCard?.journal?.note ?? '',
          };
          draft.conflict = true;
          noteDrafts.set(cardId, draft);
          readerCard = await readCardForCurrentRecord(cardId);
          showDetail(explorer.cardDetail(context(), readerCard), { kind: 'card', cardId });
          toast(error.message, true);
        } else throw error;
      }
    });
    return;
  }
  if (event.target.id !== 'short-answer-form') return;
  event.preventDefault();
  if (!busy) run(() => answerLegacy(document.querySelector('#short-answer').value));
});
function syncNetworkBanner() {
  const banner = document.querySelector('[data-network-banner]');
  if (banner) banner.hidden = navigator.onLine;
}
window.addEventListener('offline', () => {
  syncNetworkBanner();
  toast('연결이 끊겼어요. 다시 연결한 뒤 풀던 문제를 이어주세요.', true);
});
window.addEventListener('online', () => {
  syncNetworkBanner();
  if (state && !busy)
    void run(async () => {
      await reconcile();
      render();
      toast('다시 연결했어요. 기록을 확인했어요.');
    });
});
document.addEventListener('input', (event) => {
  if (event.target.matches('[data-notebook-note-input]')) {
    const result = notebook.input(event.target.value);
    const form = event.target.closest('[data-notebook-note]');
    const counter = form?.querySelector('[data-notebook-note-count]');
    const status = form?.querySelector('[data-notebook-note-status]');
    if (counter) counter.textContent = `${result.count}/600자`;
    if (status)
      status.textContent = result.dirty
        ? '작성 중이에요. 아직 저장하지 않았어요.'
        : '저장된 메모와 같아요.';
    return;
  }
  const feedback = event.target.closest('[data-content-feedback]');
  if (feedback) {
    const values = new FormData(feedback);
    feedbackDrafts.set(feedback.dataset.card, {
      reason: String(values.get('reason')),
      message: String(values.get('message') ?? ''),
      requestId: feedback.dataset.request,
    });
    return;
  }
  if (!event.target.matches('[data-note-input]')) return;
  const form = event.target.closest('[data-card-note]'),
    cardId = form.dataset.card;
  const text = event.target.value,
    baseRevision = Number(form.dataset.revision);
  if (text === (readerCard?.journal?.note ?? '')) noteDrafts.delete(cardId);
  else
    noteDrafts.set(cardId, {
      baseNote: readerCard?.journal?.note ?? '',
      ...noteDrafts.get(cardId),
      text,
      baseRevision,
    });
  form.querySelector('[data-note-count]').textContent = `${[...text].length}/600자`;
  form.querySelector('[data-note-status]').textContent = noteDrafts.has(cardId)
    ? '작성 중인 내용이에요. 아직 저장하지 않았어요.'
    : '저장된 메모와 같아요.';
  form.querySelector('[data-action=discard-note]').hidden = !noteDrafts.has(cardId);
});
window.addEventListener('beforeunload', (event) => {
  if (!noteDrafts.size && !feedbackDrafts.size) return;
  event.preventDefault();
  event.returnValue = '';
});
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
      if (dialog.open && modal?.kind === 'card') await showCard(modal.cardId);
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
dialog.addEventListener('cancel', forgetRecoverySecret);
dialog.addEventListener('submit', (event) => {
  if (event.target === dialog.querySelector(':scope > form[method=dialog]')) forgetRecoverySecret();
});
dialog.addEventListener('close', () => {
  const programmatic = programmaticCloses > 0;
  if (programmatic) {
    programmaticCloses--;
    return;
  }
  // Programmatic closes are cleaned synchronously in closeDetail, before a
  // history restore starts its next private request. A queued event must not
  // invalidate that new request or clear an already reopened reader.
  if (dialog.open) return;
  knowledgeTools.dispose();
  notebook.dispose();
  qaTools.dispose();
  forgetRecoverySecret();
  clearRequestStatus(true);
  if (!dialog.open) detail.replaceChildren();
  if (history.state?.vereum && history.state.modal) {
    restorePending = true;
    history.back();
  }
});
try {
  await refresh();
  const entry = currentNavigationEntry();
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
    '<main class="boot"><span class="brand">VEREUM</span><h1>지금 연결할 수 없어요</h1><p>연결을 확인한 뒤 다시 시도해주세요. 저장된 기록은 바뀌지 않아요.</p><button class="button primary" id="retry-boot">다시 연결하기</button></main>';
  document.querySelector('#retry-boot').addEventListener('click', () => location.reload());
  toast(error.message, true);
}
void registerOfflineNotice();
