// "오늘의 한 장" 화면 컨트롤러.
// 흐름: 서버에서 상태를 받아 → screens.js가 만든 HTML을 그리고 → 클릭은 아래 ACTIONS 표 하나로 처리해요.
// 정답·점수·구매는 전부 서버가 정해요. 이 파일은 보여주기만 하고, 브라우저에만 두는 건 취향(테마·소리)과 복습 표시뿐이에요.
import { store } from './store.js';
import { createApiClient } from '../api-client.js';
import { loadReadingSize, applyReadingSize } from '../reading-preferences.js';
import { frameSprite } from './edition-card.js';
import * as view from './screens.js';
import * as accountView from './account-screens.js';
import { checkNewPassword, passwordKey } from './password-key.js';
import { renderCardImage, renderWeekImage } from './share-image.js';
import { themeChoice, setTheme } from './theme.js';
import { chime, sfxOn, setSfx } from './sfx.js';
import { promptInstall, registerOfflineNotice } from '../app-install.js';

const root = document.getElementById('app');
const toastEl = document.getElementById('toast');
const DAY = 86_400_000;
const TERMINAL = ['won', 'lost', 'revealed']; // 문제가 끝난 상태들

// 지금 화면이 알고 있는 것들. 서버가 진짜 주인이라 새로 받으면 덮어써요.
const S = { home: null, screen: 'today', encounter: null, round: null, shelf: null, filter: 'all', detail: null, week: null, weekId: null, recallOpen: false, busy: false, introStep: 0, introFav: [], introLevel: 'bronze' };
const request = createApiClient({ getRecordScope: () => S.home?.recordScope });
// 카드에 범주(category)가 있으면 화면은 지역 대신 범주로 묶어요.
const regroup = (x) => {
  if (Array.isArray(x)) x.forEach(regroup);
  else if (x && typeof x === 'object') {
    if (typeof x.category === 'string') x.regionId = x.category;
    Object.values(x).forEach(regroup);
  }
  return x;
};
const api = async (...args) => regroup(await request(...args));
const toggled = (list, item) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

document.body.insertAdjacentHTML('afterbegin', frameSprite());
applyReadingSize(loadReadingSize());

// 아래쪽에 잠깐 뜨는 안내. 오류는 조금 더 오래 보여줘요.
let toastTimer;
function toast(message, error = false) {
  toastEl.textContent = message;
  toastEl.className = error ? 'toast error' : 'toast';
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), error ? 4000 : 2200);
}

// ---- 그리기 -------------------------------------------------------------------------------

const SHELF_SEEN = 'vereum-edition-shelf-seen';

// 화면을 통째로 갈아 끼워요. keep=true면 같은 화면 안의 작은 변화라서 스크롤과 키보드 위치를 지켜줘요.
function paint(html, { keep = false } = {}) {
  const top = keep ? root.querySelector('.scroll')?.scrollTop : 0;
  const hadHint = keep && root.querySelector('.hint');
  const focused = keep && root.contains(document.activeElement) ? document.activeElement : null;
  // 같은 종류 버튼이 여러 개(카드, 분야)면 "몇 번째인지"로 같은 버튼을 다시 찾아요.
  const action = focused?.dataset?.action;
  const sameKind = () => (action ? [...root.querySelectorAll('[data-action]')].filter((n) => n.dataset.action === action && n.dataset.filter === focused.dataset.filter && n.dataset.to === focused.dataset.to) : []);
  const slot = sameKind().indexOf(focused);
  root.innerHTML = html;
  if (keep) {
    const hint = root.querySelector('.hint');
    if (hint && !hadHint) {
      // 새 힌트가 떴으면 거기로 포커스를 옮겨서 스크린 리더가 읽게 해요.
      hint.tabIndex = -1;
      hint.focus({ preventScroll: true });
    } else if (slot >= 0) sameKind()[slot]?.focus({ preventScroll: true });
  }
  markNewCards();
  const body = root.querySelector('.scroll');
  if (!body) return;
  body.scrollTop = top ?? 0;
  if (keep) return;
  // 새 화면이면 제목으로 포커스를 옮겨요. 키보드·스크린 리더 사용자가 맨 위에서 시작하게요.
  body.classList.add('enter');
  const target = body.querySelector('h1') ?? body;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

// 모음을 마지막으로 연 뒤에 새 카드가 생겼으면 "모음" 탭에 점을 찍어요.
function markNewCards() {
  const tab = root.querySelector('.tabbar [data-to="shelf"]');
  if (!tab) return;
  if (S.screen === 'shelf') return store.set(SHELF_SEEN, String(S.home?.serverTime ?? Date.now()));
  if (!S.home?.shelf.recent.some((c) => c.acquiredAt > Number(store.get(SHELF_SEEN) ?? 0))) return;
  tab.insertAdjacentHTML('beforeend', '<i class="newdot" aria-hidden="true"></i>');
  tab.setAttribute('aria-label', '모음, 새 카드가 있어요');
}

// 한 번에 하나의 작업만 돌려요. 작업 중에 뒤로가기를 누르면 하나만 기억했다가 끝나고 실행해요.
async function guarded(task) {
  if (S.busy) return;
  S.busy = true;
  root.setAttribute('aria-busy', 'true');
  try {
    await task();
  } catch (error) {
    toast(error.message || '요청을 마치지 못했어요. 다시 시도해 주세요.', true);
  } finally {
    S.busy = false;
    root.removeAttribute('aria-busy');
    const next = S.queued;
    S.queued = null;
    if (next) guarded(next);
  }
}

const loadHome = async () => (S.home = await api('/edition/home'));
const loadShelf = async () => (S.shelf = await api('/edition/shelf'));
const weekShift = (weekId, days) => new Date(Date.parse(`${weekId}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

// ---- 화면들 -------------------------------------------------------------------------------

// 옛 화면에서 온 사람에게만 한 번 보여주는 안내를 포함해서 오늘 화면을 만들어요.
const todayView = () => view.today(S.home, { hour: new Date().getHours(), recallOpen: S.recallOpen, welcome: S.home.shelf.owned > 0 && !store.get('vereum-edition-seen') });

// 처음 온 사람의 순서: 설명 → 첫 문제 → 회원가입 권유 → 메인 화면. 앱을 껐다 켜도 권유 차례를 기억해요.
const JOIN = 'vereum-edition-join';

async function showToday({ keep = false, reuse = false } = {}) {
  if (!reuse) await loadHome();
  if (store.get(JOIN) && S.home.daily.state === 'done') return showForm('signup', accountView.firstSignup(S.home.shelf.recent[0]));
  S.screen = 'today';
  // 처음 온 사람은 설명 화면부터 보여줘요.
  if (!S.home.shelf.owned && S.home.daily.state === 'new' && !store.get('vereum-edition-seen')) return paint(view.start());
  paint(todayView(), { keep });
}

async function showShelf({ keep = false } = {}) {
  await loadShelf();
  S.screen = 'shelf';
  paint(view.shelf(S.shelf, S.filter), { keep });
}

async function showMe({ keep = false } = {}) {
  if (!S.home) await loadHome();
  const { account } = await api('/account');
  S.screen = 'me';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  paint(view.me(S.home, loadReadingSize(), themeChoice(), { sfx: sfxOn(), standalone, canInstall: S.canInstall, account }), { keep });
}

async function showWeek(weekId = S.home?.weekly.weekId) {
  if (!S.home) await loadHome();
  S.weekId = weekId ?? S.home.weekly.weekId;
  S.week = await api(`/edition/weeks/${S.weekId}`);
  S.screen = 'week';
  // 지난 호는 8주 전까지, 다음 호는 오늘 이전까지만 넘겨 볼 수 있어요.
  const oldest = weekShift(S.home.weekly.weekId, -8 * 7);
  paint(view.week(S.week, { canPrev: weekShift(S.weekId, -7) >= oldest, canNext: weekShift(S.weekId, 7) <= S.home.day }));
}

function showQuiz(e) {
  S.encounter = e;
  S.screen = 'quiz';
  // 힌트만 바뀐 거면 제자리에서 갱신해요.
  paint(view.quiz(e, S.round), { keep: e.phase === 'hint' && root.querySelector('.quiz') !== null });
}

async function showResult(e) {
  S.encounter = e;
  S.screen = 'result';
  let setCards = null, peek = null, last = false;
  // 답은 이미 서버에 저장됐어요. 덤으로 불러오는 정보가 실패해도 결과 화면은 꼭 보여줘요.
  try {
    if (e.phase === 'won') {
      await loadShelf();
      setCards = view.setProgress(S.shelf.cards, S.shelf.setSize, e.card.id);
    }
    if (S.round) {
      S.round = (await api(`/edition/rounds/${S.round.id}`)).round;
      ({ finished: last, peek } = S.round);
    } else {
      await loadHome();
      S.canMore = Boolean(S.home.rounds.open && S.home.rounds.randomPeek && !store.get(JOIN));
      peek = S.canMore ? { ...S.home.rounds.randomPeek, canMore: true } : { canMore: false };
    }
  } catch {
    toast('연결이 불안정해요. 결과만 먼저 보여드려요.');
  }
  paint(view.result(e, { round: S.round, setCards, peek, last, first: Boolean(!S.round && store.get(JOIN)) }));
}

async function showRoundEnd() {
  await Promise.all([loadShelf(), loadHome()]);
  S.screen = 'end';
  paint(view.roundEnd(S.round, S.shelf.cards.filter((c) => c.owned), S.home.rounds.open ? S.home.rounds.randomPeek : null));
  S.round = null;
}

async function openDetail(id) {
  if (!S.shelf) await loadShelf();
  const path = `/explore/cards/${encodeURIComponent(id)}`;
  S.detail = await api(path);
  S.screen = 'detail';
  // 짝이 되는 카드는 이미 가진 것만 서버가 내려줘요. 실패해도 상세는 그대로 보여줘요.
  const pair = await api(`${path}/connections`).catch(() => null);
  const partners = (pair?.related ?? []).map((r) => ({ ...r, ...S.shelf.cards.find((c) => c.id === r.id) })).filter((r) => r.number);
  paint(view.detail(S.detail, view.setProgress(S.shelf.cards, S.shelf.setSize, id), partners));
}

// ---- 문제 풀이 흐름 -----------------------------------------------------------------------

const present = (e) => (TERMINAL.includes(e.phase) ? showResult(e) : showQuiz(e));

async function startDaily() {
  S.round = null;
  await present((await api('/edition/daily', {})).encounter);
}

async function nextInRound() {
  const out = await api(`/edition/rounds/${S.round.id}/next`, {});
  S.round = out.round;
  return out.finished || !out.encounter ? showRoundEnd() : present(out.encounter);
}

async function startRound(regionId, { missed = false } = {}) {
  S.round = (await api('/edition/rounds', { regionId: regionId || null, ...(missed ? { missed: true } : {}) })).round;
  return nextInRound();
}

// 앱을 다시 열었을 때: 풀던 문제가 있으면 그 문제로, 진행 중인 판이 있으면 이어서, 아니면 오늘 화면으로.
async function resume() {
  await loadHome();
  const active = S.home.rounds.active && !S.home.rounds.active.finished ? S.home.rounds.active : null;
  if (S.home.current) {
    const e = await api(`/explore/encounters/${S.home.current.encounterId}`);
    S.round = e.mode === 'edition-round' ? active : null;
    return present(e);
  }
  S.round = active;
  return S.round ? nextInRound() : showToday();
}

async function pick(choice) {
  const e = S.encounter;
  const next = await api(`/explore/encounters/${e.id}/answer`, { sequence: e.sequence, choice });
  // 진동은 사용자가 화면을 한 번 만진 뒤에만 허용돼요.
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(next.phase === 'won' ? [18, 40, 18] : 12);
  if (next.phase === 'won') chime(next.reward?.card ? 'card' : 'ok');
  await present(next);
}

async function afterResult() {
  const e = S.encounter;
  if (!e.acknowledged) await api(`/explore/encounters/${e.id}/finish`, {}).catch(() => null);
  if (S.round) return nextInRound();
  await loadHome();
  return S.canMore && S.home.rounds.open ? startRound(null) : showToday();
}

// 메모는 입력을 멈추고 0.7초 뒤에 저장해요. revision은 서버와 충돌을 막는 번호예요.
let memoTimer;
function saveMemo(textarea) {
  clearTimeout(memoTimer);
  const status = root.querySelector('.memo-status');
  status.textContent = '저장하는 중…';
  memoTimer = setTimeout(async () => {
    const revision = Number(textarea.dataset.revision);
    try {
      const out = await api(`/explore/cards/${encodeURIComponent(textarea.dataset.card)}/journal`, { note: textarea.value, revision });
      textarea.dataset.revision = String(out.revision ?? revision + 1);
      status.textContent = '저장했어요';
    } catch (error) {
      status.textContent = error.message;
    }
  }, 700);
}

// ---- 복습: 가진 카드로 스스로 확인해요. 점수도 서버 기록도 없고 "다시 볼래요"만 이 브라우저에 남아요 ----

const AGAIN = 'vereum-edition-again';
function againSet() {
  try {
    return new Set(JSON.parse(store.get(AGAIN) ?? '[]'));
  } catch {
    return new Set();
  }
}

async function startReview({ mend = false } = {}) {
  await loadShelf();
  const mine = S.shelf.cards.filter((c) => c.owned).map((c) => c.id);
  if (!mine.length) return showToday();
  const again = againSet();
  mine.sort(() => Math.random() - 0.5);
  // "다시 볼래요"로 표시한 카드를 먼저, 그다음 나머지를 합쳐서 한 번에 8장까지.
  const size = mend ? S.home.streak.mend.cards : 8;
  const queue = [...mine.filter((id) => again.has(id)), ...mine.filter((id) => !again.has(id))].slice(0, size);
  S.review = { queue, i: 0, revealed: false, card: null, again: 0, mend };
  return showReview();
}

async function showReview() {
  const r = S.review;
  if (r.i >= r.queue.length) {
    S.screen = 'review-end';
    // 기록 되살리기는 복습을 끝까지 마쳤을 때만 서버에 알려요(서버가 한 달 1번을 지켜요).
    // 실패해도(이미 되살림·날짜 바뀜) 복습은 끝난 것으로 보여 줘요. 다시 시도하면 같은 오류만 반복돼요.
    let mended = null, mendFailed = false;
    if (r.mend) {
      r.mend = false;
      mended = await api('/edition/mend', {}).then((x) => x.streak.current, () => ((mendFailed = true), null));
      await loadHome();
    }
    return paint(view.reviewEnd({ total: r.queue.length, again: r.again, mended, mendFailed }));
  }
  if (!r.revealed) r.card = await api(`/explore/cards/${encodeURIComponent(r.queue[r.i])}`);
  S.screen = 'review';
  paint(view.review({ card: r.card, step: r.i + 1, total: r.queue.length, revealed: r.revealed }), { keep: r.revealed });
  if (!r.revealed) return;
  // "정답 보기" 버튼이 사라지니까, 정답 칸으로 포커스를 옮겨 줘요.
  const answer = root.querySelector('.review .panel');
  answer.tabIndex = -1;
  answer.focus({ preventScroll: true });
}

// "알고 있었어요"/"다시 볼래요"를 기록하고 다음 카드로 가요.
async function answerReview(again) {
  const r = S.review, set = againSet(), id = r.queue[r.i], before = { i: r.i, again: r.again };
  if (again) {
    set.add(id);
    r.again++;
  } else set.delete(id);
  store.set(AGAIN, JSON.stringify([...set].slice(-200)));
  r.i++;
  r.revealed = false;
  try {
    await showReview();
  } catch (error) {
    // 다음 카드를 못 받았으면 지금 카드에 남아 있게 되돌려요. 안 그러면 안 본 카드가 기록돼요.
    Object.assign(r, { i: before.i, again: before.again, revealed: true });
    throw error;
  }
}

// ---- 공유: 카드 이미지만 만들어요. 서버로 보내는 건 없고, 기기의 공유창이나 내려받기로만 나가요 ----

const shareFailed = (e) => (e?.name === 'AbortError' ? undefined : toast('공유하지 못했어요. 다시 시도해 주세요.', true)); // 사용자가 닫은 건 오류가 아니에요

async function shareImage(blob, name, text, { copyText = false, savedMessage }) {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'VEREUM', text, url: `${location.origin}/edition.html` }).catch(shareFailed);
  // 공유창이 없는 브라우저는 이미지를 내려받아요(필요하면 문구도 복사).
  if (copyText) await navigator.clipboard.writeText(text).catch(shareFailed);
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  toast(savedMessage);
}

// ---- 계정: 가입·로그인·관리. 비밀번호와 복구 코드는 이 브라우저에 저장하지 않아요 ------------

const showForm = (name, html) => ((S.screen = name), paint(html));
const ownedCards = async () => (S.home ?? (await loadHome())).shelf.owned;
async function showAccount() {
  const { account } = await api('/account');
  return account ? showForm('account', accountView.account(account)) : showMe();
}
// 기록의 주인이 바뀌면 들고 있던 상태를 버리고 처음부터 다시 불러와요.
const restart = () => location.replace('/edition.html');
const keepCode = ({ recoveryCode }) => {
  store.set('vereum-edition-seen', '1');
  store.remove(JOIN);
  S.recoveryCode = recoveryCode;
  return showForm('recovery-code', accountView.recoveryCode(recoveryCode));
};
const signedOut = () => (store.remove('vereum-edition-seen'), restart());
const FORMS = {
  async signup({ email, password, agree }) {
    checkNewPassword(email, password);
    return keepCode(await api('/account/signup', { email, key: await passwordKey(email, password), agree }));
  },
  async login({ email, password, leaveGuest }) {
    await api('/account/login', { email, key: await passwordKey(email, password), leaveGuest });
    store.set('vereum-edition-seen', '1');
    store.remove(JOIN);
    return restart();
  },
  async reset({ email, code, next, leaveGuest }) {
    checkNewPassword(email, next);
    return keepCode(await api('/account/reset', { email, code, nextKey: await passwordKey(email, next), leaveGuest }));
  },
  async password({ password, next }) {
    const { email } = (await api('/account')).account;
    checkNewPassword(email, next);
    return keepCode(await api('/account/password', { key: await passwordKey(email, password), nextKey: await passwordKey(email, next) }));
  },
  async delete({ password, confirm }) {
    const { email } = (await api('/account')).account;
    await api('/account/delete', { key: await passwordKey(email, password), confirm });
    return signedOut();
  },
};

root.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  const error = form.querySelector('.form-error');
  const show = (message) => {
    error.textContent = message;
    error.hidden = false;
  };
  const invalid = form.querySelector(':invalid');
  for (const input of form.elements) input.toggleAttribute?.('aria-invalid', false);
  if (invalid) {
    invalid.setAttribute('aria-invalid', 'true');
    invalid.focus();
    return show(invalid.type === 'checkbox' ? '내용을 확인하고 체크해 주세요.' : !invalid.value ? '비어 있는 칸을 채워 주세요.' : invalid.name === 'email' ? '이메일 주소를 확인해 주세요.' : '비밀번호는 8자 이상으로 정해 주세요.');
  }
  error.hidden = true;
  const values = Object.fromEntries([...form.elements].filter((x) => x.name).map((x) => [x.name, x.type === 'checkbox' ? x.checked : x.value]));
  guarded(async () => {
    try {
      await FORMS[form.dataset.form](values);
    } catch (reason) {
      show(reason.message);
      if (reason.code === 'GUEST_RECORDS') form.querySelector('.leave-guest').hidden = false;
    }
  });
});

// ---- 클릭 처리: data-action 이름 → 할 일. 작업 중이면 통째로 무시돼요 ----------------------

const ACTIONS = Object.assign(Object.create(null), {
  go(el) {
    const { to } = el.dataset;
    if (location.hash.slice(1) !== to) history.pushState({ to }, '', `#${to}`);
    return GO[to]();
  },
  // 시작 화면(0)과 튜토리얼(1~3). 서버 기록은 건드리지 않아요.
  intro: (el) => ((S.introStep = Number(el.dataset.step)), paint(S.introStep ? view.intro(S.introStep, S.introFav, S.introLevel) : view.start())),
  // 튜토리얼 마지막 장의 관심 분야는 시작할 때 한 번에 저장해요.
  'intro-fav'(el) {
    S.introFav = toggled(S.introFav, el.dataset.category);
    paint(view.intro(S.introStep, S.introFav, S.introLevel), { keep: true });
  },
  'intro-level'(el) {
    S.introLevel = el.dataset.tier;
    paint(view.intro(S.introStep, S.introFav, S.introLevel), { keep: true });
  },
  async begin() {
    store.set('vereum-edition-seen', '1');
    store.set(JOIN, '1');
    if (S.introFav.length) await api('/edition/favorites', { categories: S.introFav });
    if (S.introLevel !== 'bronze') await api('/edition/level', { tier: S.introLevel });
    return startDaily();
  },
  'skip-signup': () => (store.remove(JOIN), showToday()),
  'account-back': () => (!store.get(JOIN) && (store.get('vereum-edition-seen') || S.home?.shelf.owned) ? showMe() : showToday()),
  'account-done': restart,
  'show-password'(el) {
    const on = el.getAttribute('aria-pressed') !== 'true';
    el.setAttribute('aria-pressed', String(on));
    el.textContent = on ? '비밀번호 숨기기' : '비밀번호 보기';
    for (const input of el.form.querySelectorAll('[autocomplete$="password"]')) input.type = on ? 'text' : 'password';
  },
  'copy-code': () => navigator.clipboard.writeText(S.recoveryCode).then(() => toast('복구 코드를 복사했어요'), () => toast('복사하지 못했어요. 코드를 직접 적어 주세요.', true)),
  async logout() {
    await api('/account/logout', {});
    return signedOut();
  },
  'dismiss-welcome': () => (store.set('vereum-edition-seen', '1'), showToday({ keep: true, reuse: true })),
  'start-daily': startDaily,
  'start-round': (el) => startRound(el.dataset.regionId),
  'missed-round': () => startRound(null, { missed: true }),
  'resume-round': resume,
  pick: (el) => pick(Number(el.dataset.choice)),
  reveal: async () => present(await api(`/explore/encounters/${S.encounter.id}/reveal`, {})),
  'after-result': afterResult,
  leave: showToday, // 풀던 문제는 열린 채로 남아서 나중에 이어 풀 수 있어요
  'open-card': (el) => openDetail(el.dataset.id),
  filter(el) {
    S.filter = el.dataset.filter;
    return showShelf({ keep: true });
  },
  async recall() {
    S.recallOpen = !S.recallOpen;
    // 뜻을 펼친 순간만 서버에 "떠올렸다"고 알려요.
    if (S.recallOpen && S.home.recall) await api('/edition/recall', { cardId: S.home.recall.id });
    paint(todayView(), { keep: true });
  },
  async 'recall-next'() {
    S.recallOpen = false;
    await loadHome();
    paint(todayView(), { keep: true });
  },
  'reading-size': (el) => (applyReadingSize(el.dataset.size), showMe()),
  theme: (el) => (setTheme(el.dataset.themeId), showMe()),
  // 관심 분야: 누를 때마다 켜고 끄고, 서버가 저장한 값으로 다시 그려요.
  async level(el) {
    await api('/edition/level', { tier: el.dataset.tier });
    await loadHome();
    return showMe({ keep: true });
  },
  async favorite(el) {
    await api('/edition/favorites', { categories: toggled(S.home.favorites ?? [], el.dataset.category) });
    await loadHome();
    return showMe({ keep: true });
  },
  sfx(el) {
    setSfx(el.dataset.on === '1');
    chime('ok');
    return showMe();
  },
  async install() {
    await promptInstall();
    S.canInstall = false;
    return showMe();
  },
  'review-start': () => startReview(),
  'mend-start': () => startReview({ mend: true }),
  'review-end': showToday,
  'review-reveal'() {
    S.review.revealed = true;
    return showReview();
  },
  'review-know': () => answerReview(false),
  'review-again': () => answerReview(true),
  'week-nav': (el) => showWeek(weekShift(S.weekId, Number(el.dataset.dir) * 7)),
  // 내가 얻은 카드만: 이름·번호·등급이 이미지에 들어가요.
  async 'share-card'() {
    const d = S.screen === 'result' ? S.encounter.card : S.detail;
    return shareImage(await renderCardImage(d), `vereum-${d.number}.png`, view.shareCardText(d, S.screen === 'result' ? S.encounter : null), { savedMessage: '카드 이미지를 저장했어요' });
  },
  // 개수만: 공유 문구와 이미지에 말이나 정답이 드러나지 않아요.
  async share(el) {
    const { count, range } = el.dataset;
    return shareImage(await renderWeekImage({ count, range }), 'vereum-week.png', `VEREUM 주간판: 이번 주에 새로운 말 ${count}개를 만났어요.`, { copyText: true, savedMessage: '이미지를 저장하고 문구를 복사했어요' });
  },
});

// 하단 탭과 뒤로가기가 쓰는 화면 목록. 없는 이름이 와도 안전하게 null 객체로 만들어요.
const GO = Object.assign(Object.create(null), { today: showToday, shelf: showShelf, me: showMe, week: () => showWeek(),
  signup: async () => showForm('signup', accountView.signup(await ownedCards())),
  login: () => showForm('login', accountView.login()),
  reset: () => showForm('reset', accountView.reset()),
  account: showAccount,
  password: () => showForm('password', accountView.changePassword()),
  delete: async () => showForm('delete', accountView.removeAccount(await ownedCards())),
});

root.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  const task = el && ACTIONS[el.dataset.action];
  if (task) guarded(() => task(el));
});

// 입력창 두 개: 메모(자동 저장)와 모음 검색(서버 요청 없이 화면에서만 걸러내요).
root.addEventListener('input', (event) => {
  const t = event.target;
  if (t.matches('[data-memo]')) return saveMemo(t);
  if (!t.matches('[data-find]')) return;
  const q = t.value.trim().toLowerCase();
  let shown = 0;
  for (const card of root.querySelectorAll('.grid [data-title]')) {
    card.hidden = Boolean(q) && !`${card.dataset.title} ${card.dataset.meaning ?? ''}`.toLowerCase().includes(q);
    shown += !card.hidden;
  }
  for (const slot of root.querySelectorAll('.grid .eslot')) slot.hidden = Boolean(q); // 검색 중엔 빈 칸을 숨겨요
  root.querySelector('[data-find-empty]').hidden = Boolean(shown) || !q;
});

// ---- 카드 기울임: 포인터를 따라 큰 카드가 기울고 빛이 비쳐요. 움직임 줄이기 설정이면 안 해요 ----

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const bigCard = (event) => event.target.closest?.('.stage2 .ecard');
root.addEventListener('pointermove', (event) => {
  const card = bigCard(event);
  if (!card || reduceMotion.matches) return;
  const box = card.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
  const set = (name, value) => card.style.setProperty(name, value);
  set('--ry', `${((x - 0.5) * 18).toFixed(1)}deg`);
  set('--rx', `${((0.5 - y) * 18).toFixed(1)}deg`);
  set('--sx', `${(x * 100).toFixed(0)}%`);
  set('--sy', `${(y * 100).toFixed(0)}%`);
});
root.addEventListener('pointerout', (event) => {
  const card = bigCard(event);
  if (card && !card.contains(event.relatedTarget)) for (const name of ['--rx', '--ry']) card.style.removeProperty(name);
});

// ---- 키보드·연결 상태 ---------------------------------------------------------------------

// 데스크톱: 1~4 또는 A~D로 보기를 골라요. (꾹 누르고 있어서 다음 문제가 눌리는 건 막아요)
addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || /^(TEXTAREA|INPUT)$/.test(event.target.tagName)) return;
  const k = event.key.length === 1 ? '1234abcd'.indexOf(event.key.toLowerCase()) : -1;
  if (k >= 0) root.querySelector(`.choices button[data-choice="${k % 4}"]:not(:disabled)`)?.click();
});

// 탭을 밤새 열어 뒀다가 돌아오면 오늘 화면을 새로 고쳐요.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.screen === 'today' && !S.busy) guarded(() => showToday({ keep: true }));
});
addEventListener('offline', () => toast('연결이 끊겼어요. 풀던 문제는 그대로 남아 있어요.', true));
addEventListener('online', () => toast('다시 연결됐어요.'));
addEventListener('beforeinstallprompt', () => {
  S.canInstall = true;
  if (S.screen === 'me') guarded(showMe);
});
registerOfflineNotice();

addEventListener('popstate', () => {
  const target = GO[location.hash.slice(1)] ?? showToday;
  if (S.busy) S.queued = target;
  else guarded(target);
});

// ---- 시작 ---------------------------------------------------------------------------------

guarded(async () => {
  try {
    await loadHome();
  } catch (error) {
    root.innerHTML = '<main class="scroll"><div class="state"><b>연결하지 못했어요</b><p></p><button type="button" class="primary" data-action="go" data-to="today">다시 불러오기</button></div></main>';
    root.querySelector('.state p').textContent = error.message;
    return;
  }
  return S.home.current ? resume() : showToday({ reuse: true });
});
