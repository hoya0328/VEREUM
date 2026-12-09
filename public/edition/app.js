import { store } from './store.js';
import { createApiClient } from '../api-client.js';
import { loadReadingSize, applyReadingSize } from '../reading-preferences.js';
import { frameSprite } from './edition-card.js';
import * as view from './screens.js';
import { renderCardImage, renderWeekImage } from './share-image.js';
import { themeChoice, setTheme } from './theme.js';
import { chime, sfxOn, setSfx } from './sfx.js';
import { promptInstall, registerOfflineNotice } from '../app-install.js';

const root = document.getElementById('app');
const toastEl = document.getElementById('toast');
const S = {
  home: null,
  screen: 'today',
  encounter: null,
  round: null,
  shelf: null,
  filter: 'all',
  detail: null,
  week: null,
  weekId: null,
  recallOpen: false,
  busy: false,
};
const api = createApiClient({ getRecordScope: () => S.home?.recordScope });
const TERMINAL = ['won', 'lost', 'revealed'];
let toastTimer;

document.body.insertAdjacentHTML('afterbegin', frameSprite());
applyReadingSize(loadReadingSize());

function toast(message, error = false) {
  toastEl.textContent = message;
  toastEl.className = error ? 'toast error' : 'toast';
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), error ? 4000 : 2200);
}

const SHELF_SEEN = 'vereum-edition-shelf-seen';

function paint(html, { keep = false } = {}) {
  const top = keep ? root.querySelector('.scroll')?.scrollTop : 0;
  const had = keep ? root.querySelector('.hint') : null;
  const focused = keep && root.contains(document.activeElement) ? document.activeElement : null;
  // Same-action controls (several cards, several sectors) are told apart by their position among them.
  const action = focused?.dataset?.action;
  const same = (r) => (action ? [...r.querySelectorAll('[data-action]')].filter((n) => n.dataset.action === action && n.dataset.filter === focused.dataset.filter && n.dataset.to === focused.dataset.to) : []);
  const slot = action ? same(root).indexOf(focused) : -1;
  root.innerHTML = html;
  // An in-place repaint must not drop keyboard focus: restore the same control, or move to a new hint.
  if (keep) {
    const hint = root.querySelector('.hint');
    if (hint && !had) {
      hint.tabIndex = -1;
      hint.focus({ preventScroll: true });
    } else if (slot >= 0) same(root)[slot]?.focus({ preventScroll: true });
  }
  // A dot on the shelf tab while cards were collected since the shelf was last opened.
  const shelfTab = root.querySelector('.tabbar [data-to="shelf"]');
  if (shelfTab) {
    if (S.screen === 'shelf') store.set(SHELF_SEEN, String(S.home?.serverTime ?? Date.now()));
    else if (S.home?.shelf.recent.some((c) => c.acquiredAt > Number(store.get(SHELF_SEEN) ?? 0))) {
      shelfTab.insertAdjacentHTML('beforeend', '<i class="newdot" aria-hidden="true"></i>');
      shelfTab.setAttribute('aria-label', '모음, 새 카드가 있어요');
    }
  }
  const body = root.querySelector('.scroll');
  if (body) {
    body.scrollTop = top ?? 0;
    if (!keep) {
      body.classList.add('enter');
      // Move focus to the new screen's heading so keyboard and screen-reader users land at the top.
      const target = body.querySelector('h1') ?? body;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }
}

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
    if (S.queued) {
      const next = S.queued;
      S.queued = null;
      guarded(next); // back/forward pressed while busy
    }
  }
}

const loadHome = async () => (S.home = await api('/edition/home'));
const loadShelf = async () => (S.shelf = await api('/edition/shelf'));

// ---- screens -----------------------------------------------------------------------------

async function showToday({ keep = false, reuse = false } = {}) {
  if (!reuse) await loadHome();
  S.screen = 'today';
  if (!S.home.shelf.owned && S.home.daily.state === 'new' && !store.get('vereum-edition-seen')) {
    paint(view.start());
    return;
  }
  paint(todayView(), { keep });
}

async function showShelf({ keep = false } = {}) {
  await loadShelf();
  S.screen = 'shelf';
  paint(view.shelf(S.shelf, S.filter), { keep });
}

async function showMe() {
  if (!S.home) await loadHome();
  S.screen = 'me';
  paint(view.me(S.home, loadReadingSize(), themeChoice(), { sfx: sfxOn(), standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, canInstall: S.canInstall }));
}

async function showWeek(weekId = S.home?.weekly.weekId) {
  if (!S.home) await loadHome();
  S.weekId = weekId ?? S.home.weekly.weekId;
  S.week = await api(`/edition/weeks/${S.weekId}`);
  S.screen = 'week';
  const shift = (days) => new Date(Date.parse(`${S.weekId}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  paint(view.week(S.week, { canPrev: Date.parse(`${shift(-7)}T00:00:00Z`) >= Date.parse(`${S.home.weekly.weekId}T00:00:00Z`) - 8 * 7 * 86_400_000, canNext: shift(7) <= S.home.day }));
}

function showQuiz(e) {
  S.encounter = e;
  S.screen = 'quiz';
  paint(view.quiz(e, S.round), { keep: e.phase === 'hint' && root.querySelector('.quiz') !== null });
}

const todayView = () =>
  view.today(S.home, { hour: new Date().getHours(), recallOpen: S.recallOpen, welcome: S.home.shelf.owned > 0 && !store.get('vereum-edition-seen') });

async function showResult(e) {
  S.encounter = e;
  S.screen = 'result';
  let setCards = null;
  let peek = null;
  let last = false;
  // The answer is already saved: extras that fail to load must not strand the player on a finished question.
  try {
    if (e.phase === 'won') {
      await loadShelf();
      setCards = view.setProgress(S.shelf.cards, S.shelf.setSize, e.card.id);
    }
    if (S.round) {
      const status = await api(`/edition/rounds/${S.round.id}`);
      S.round = status.round;
      last = status.round.finished;
      peek = status.round.peek;
    } else {
      await loadHome();
      S.canMore = Boolean(S.home.rounds.open && S.home.rounds.randomPeek);
      peek = S.canMore ? { ...S.home.rounds.randomPeek, canMore: true } : { canMore: false };
    }
  } catch {
    toast('연결이 불안정해요. 결과만 먼저 보여드려요.');
  }
  paint(view.result(e, { round: S.round, setCards, peek, last }));
}

async function showRoundEnd() {
  await loadShelf();
  await loadHome();
  const peek = S.home.rounds.open ? S.home.rounds.randomPeek : null;
  S.screen = 'end';
  paint(view.roundEnd(S.round, S.shelf.cards.filter((c) => c.owned), peek));
  S.round = null;
}

async function openDetail(id) {
  if (!S.shelf) await loadShelf();
  S.detail = await api(`/explore/cards/${encodeURIComponent(id)}`);
  S.screen = 'detail';
  const merged = { ...S.detail, number: S.detail.number };
  // Editorial pair: only a partner the player already owns is ever returned by the server.
  const pair = await api(`/explore/cards/${encodeURIComponent(id)}/connections`).catch(() => null);
  const partners = (pair?.related ?? []).map((r) => ({ ...r, ...S.shelf.cards.find((c) => c.id === r.id) })).filter((r) => r.number);
  paint(view.detail(merged, view.setProgress(S.shelf.cards, S.shelf.setSize, id), partners));
}

// ---- flow ----------------------------------------------------------------------------------

const present = (e) => (TERMINAL.includes(e.phase) ? showResult(e) : showQuiz(e));

async function startDaily() {
  S.round = null;
  const { encounter } = await api('/edition/daily', {});
  await present(encounter);
}

async function nextInRound() {
  const out = await api(`/edition/rounds/${S.round.id}/next`, {});
  S.round = out.round;
  if (out.finished || !out.encounter) return showRoundEnd();
  return present(out.encounter);
}

async function startRound(regionId) {
  const { round } = await api('/edition/rounds', { regionId: regionId || null });
  S.round = round;
  return nextInRound();
}

async function resume() {
  await loadHome();
  const active = S.home.rounds.active && !S.home.rounds.active.finished ? S.home.rounds.active : null;
  if (S.home.current) {
    const e = await api(`/explore/encounters/${S.home.current.encounterId}`);
    S.round = e.mode === 'edition-round' ? active : null;
    return present(e);
  }
  S.round = active;
  if (S.round) return nextInRound();
  return showToday();
}

async function pick(choice) {
  const e = S.encounter;
  const next = await api(`/explore/encounters/${e.id}/answer`, { sequence: e.sequence, choice });
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(next.phase === 'won' ? [18, 40, 18] : 12);
  if (next.phase === 'won') chime(next.reward?.card ? 'card' : 'ok');
  await present(next);
}

async function afterResult() {
  const e = S.encounter;
  if (!e.acknowledged) await api(`/explore/encounters/${e.id}/finish`, {}).catch(() => null);
  if (S.round) return nextInRound();
  await loadHome();
  if (S.canMore && S.home.rounds.open) return startRound(null);
  return showToday();
}

let memoTimer;
function saveMemo(textarea) {
  clearTimeout(memoTimer);
  const status = root.querySelector('.memo-status');
  status.textContent = '저장하는 중…';
  memoTimer = setTimeout(async () => {
    try {
      const out = await api(`/explore/cards/${encodeURIComponent(textarea.dataset.card)}/journal`, {
        note: textarea.value,
        revision: Number(textarea.dataset.revision),
      });
      textarea.dataset.revision = String(out.revision ?? Number(textarea.dataset.revision) + 1);
      status.textContent = '저장했어요';
    } catch (error) {
      status.textContent = error.message;
    }
  }, 700);
}

// ---- review: self check on owned cards, kept only in this browser ---------------------------

const AGAIN = 'vereum-edition-again';
const againSet = () => {
  try {
    return new Set(JSON.parse(store.get(AGAIN) ?? '[]'));
  } catch {
    return new Set();
  }
};
const saveAgain = (set) => store.set(AGAIN, JSON.stringify([...set].slice(-200)));

async function startReview() {
  await loadShelf();
  const mine = S.shelf.cards.filter((c) => c.owned).map((c) => c.id);
  if (!mine.length) return showToday();
  const again = againSet();
  const shuffled = mine.sort(() => Math.random() - 0.5);
  // Cards marked "see again" come first, then the rest, eight per sitting.
  const queue = [...shuffled.filter((id) => again.has(id)), ...shuffled.filter((id) => !again.has(id))].slice(0, 8);
  S.review = { queue, i: 0, revealed: false, card: null, again: 0 };
  return showReview();
}

async function showReview() {
  const r = S.review;
  if (r.i >= r.queue.length) {
    S.screen = 'review-end';
    return paint(view.reviewEnd({ total: r.queue.length, again: r.again }));
  }
  if (!r.revealed) r.card = await api(`/explore/cards/${encodeURIComponent(r.queue[r.i])}`);
  S.screen = 'review';
  paint(view.review({ card: r.card, step: r.i + 1, total: r.queue.length, revealed: r.revealed }), { keep: r.revealed });
  if (r.revealed) {
    // The reveal button is gone after repaint: land on the answer so keyboard and screen readers follow.
    const answer = root.querySelector('.review .panel');
    answer.tabIndex = -1;
    answer.focus({ preventScroll: true });
  }
}

// ---- events --------------------------------------------------------------------------------

const GO = Object.assign(Object.create(null), { today: showToday, shelf: showShelf, me: showMe, week: () => showWeek() });

root.addEventListener('input', (event) => {
  if (event.target.matches('[data-memo]')) saveMemo(event.target);
});

root.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const { action } = el.dataset;
  const run = (task) => guarded(task);
  if (action === 'go') {
    const to = el.dataset.to;
    if (location.hash.slice(1) !== to) history.pushState({ to }, '', `#${to}`);
    return run(GO[to]);
  }
  if (action === 'begin') {
    store.set('vereum-edition-seen', '1');
    return run(startDaily);
  }
  if (action === 'start-daily') return run(startDaily);
  if (action === 'start-round') return run(() => startRound(el.dataset.regionId));
  if (action === 'resume-round') return run(resume);
  if (action === 'pick') return run(() => pick(Number(el.dataset.choice)));
  if (action === 'reveal') return run(async () => present(await api(`/explore/encounters/${S.encounter.id}/reveal`, {})));
  if (action === 'after-result') return run(afterResult);
  if (action === 'leave') return run(showToday); // an open question stays open and can be resumed
  if (action === 'open-card') return run(() => openDetail(el.dataset.id));
  if (action === 'filter') {
    S.filter = el.dataset.filter;
    return run(() => showShelf({ keep: true }));
  }
  if (action === 'recall')
    return run(async () => {
      S.recallOpen = !S.recallOpen;
      if (S.recallOpen && S.home.recall) await api('/edition/recall', { cardId: S.home.recall.id });
      paint(todayView(), { keep: true });
    });
  if (action === 'reading-size') {
    applyReadingSize(el.dataset.size);
    return run(showMe);
  }
  if (action === 'dismiss-welcome') {
    store.set('vereum-edition-seen', '1');
    return run(() => showToday({ keep: true, reuse: true }));
  }
  if (action === 'review-start') return run(startReview);
  if (action === 'review-end') return run(showToday);
  if (action === 'review-reveal')
    return run(() => {
      S.review.revealed = true;
      return showReview();
    });
  if (action === 'review-know' || action === 'review-again')
    return run(() => {
      const r = S.review, set = againSet(), id = r.queue[r.i];
      if (action === 'review-know') set.delete(id);
      else {
        set.add(id);
        r.again++;
      }
      saveAgain(set);
      const before = { i: r.i, again: r.again };
      r.i++;
      r.revealed = false;
      return showReview().catch((error) => {
        // The next card did not load: stay on the current one so the next tap records the right card.
        r.i = before.i;
        r.again = before.again;
        r.revealed = true;
        throw error;
      });
    });
  if (action === 'recall-next')
    return run(async () => {
      S.recallOpen = false;
      await loadHome();
      paint(todayView(), { keep: true });
    });
  if (action === 'sfx') {
    setSfx(el.dataset.on === '1');
    chime('ok');
    return run(showMe);
  }
  if (action === 'install')
    return run(async () => {
      await promptInstall();
      S.canInstall = false;
      await showMe();
    });
  if (action === 'theme') {
    setTheme(el.dataset.themeId);
    return run(showMe);
  }
  if (action === 'week-nav') {
    const to = new Date(Date.parse(`${S.weekId}T00:00:00Z`) + Number(el.dataset.dir) * 7 * 86_400_000).toISOString().slice(0, 10);
    return run(() => showWeek(to));
  }
  if (action === 'share-card')
    return run(async () => {
      // Own card only: name, number and tier on an image, plus the site address.
      const d = S.screen === 'result' ? S.encounter.card : S.detail;
      const text = `VEREUM에서 ‘${d.title}’ 카드를 모았어요.`;
      const url = `${location.origin}/edition.html`;
      const file = new File([await renderCardImage(d)], `vereum-${d.number}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'VEREUM', text, url }).catch((e) => (e?.name === 'AbortError' ? undefined : toast('공유하지 못했어요. 다시 시도해 주세요.', true)));
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      toast('카드 이미지를 저장했어요');
    });
  if (action === 'share')
    return run(async () => {
      // Count only: the shared text and image never reveal words or answers.
      const text = `VEREUM 주간판: 이번 주에 새로운 말 ${el.dataset.count}개를 만났어요.`;
      const file = new File([await renderWeekImage({ count: el.dataset.count, range: el.dataset.range })], 'vereum-week.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'VEREUM', text, url: `${location.origin}/edition.html` }).catch((e) => (e?.name === 'AbortError' ? undefined : toast('공유하지 못했어요. 다시 시도해 주세요.', true)));
      await navigator.clipboard.writeText(text).catch((e) => (e?.name === 'AbortError' ? undefined : toast('공유하지 못했어요. 다시 시도해 주세요.', true)));
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      toast('이미지를 저장하고 문구를 복사했어요');
    });
});

// Collectible feel: the big card tilts and catches light toward the pointer (not with reduced motion).
const still = matchMedia('(prefers-reduced-motion: reduce)');
root.addEventListener('pointermove', (event) => {
  const card = event.target.closest?.('.stage2 .ecard');
  if (!card || still.matches) return;
  const box = card.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
  card.style.setProperty('--ry', `${((x - 0.5) * 18).toFixed(1)}deg`);
  card.style.setProperty('--rx', `${((0.5 - y) * 18).toFixed(1)}deg`);
  card.style.setProperty('--sx', `${(x * 100).toFixed(0)}%`);
  card.style.setProperty('--sy', `${(y * 100).toFixed(0)}%`);
});
root.addEventListener('pointerout', (event) => {
  const card = event.target.closest?.('.stage2 .ecard');
  if (card && !card.contains(event.relatedTarget)) for (const v of ['--rx', '--ry']) card.style.removeProperty(v);
});

// Shelf search: hides owned cards whose name does not contain the text (client-only, no request).
root.addEventListener('input', (event) => {
  if (!event.target.matches('[data-find]')) return;
  const q = event.target.value.trim().toLowerCase();
  let shown = 0;
  for (const card of root.querySelectorAll('.grid [data-title]')) {
    const hit = !q || card.dataset.title.toLowerCase().includes(q);
    card.hidden = !hit;
    shown += hit;
  }
  for (const slot of root.querySelectorAll('.grid .eslot')) slot.hidden = Boolean(q);
  root.querySelector('[data-find-empty]').hidden = Boolean(shown) || !q;
});

// Desktop: 1-4 or A-D picks a choice; Enter/Space on the focused button still works as usual.
addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.ctrlKey || event.metaKey || event.altKey || /^(TEXTAREA|INPUT)$/.test(event.target.tagName)) return;
  const i = '1234'.indexOf(event.key) >= 0 ? '1234'.indexOf(event.key) : 'abcd'.indexOf(event.key.toLowerCase());
  if (i < 0 || event.key.length !== 1) return;
  root.querySelector(`.choices button[data-choice="${i}"]:not(:disabled)`)?.click();
});

// A tab left open overnight (or on another device's turn) refreshes the home screen when it comes back.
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
  const to = location.hash.slice(1);
  const target = GO[to] ?? showToday;
  if (S.busy) S.queued = target;
  else guarded(target);
});

guarded(async () => {
  try {
    await loadHome();
  } catch (error) {
    root.innerHTML = '<main class="scroll"><div class="state"><b>연결하지 못했어요</b><p></p><button type="button" class="primary" data-action="go" data-to="today">다시 불러오기</button></div></main>';
    root.querySelector('.state p').textContent = error.message;
    return;
  }
  if (S.home.current) return resume();
  return showToday({ reuse: true });
});
