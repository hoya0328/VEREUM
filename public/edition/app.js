import { createApiClient } from '../api-client.js';
import { loadReadingSize, applyReadingSize } from '../reading-preferences.js';
import { frameSprite } from './edition-card.js';
import * as view from './screens.js';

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

function paint(html, { keep = false } = {}) {
  const top = keep ? root.querySelector('.scroll')?.scrollTop : 0;
  root.innerHTML = html;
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
  }
}

const loadHome = async () => (S.home = await api('/edition/home'));
const loadShelf = async () => (S.shelf = await api('/edition/shelf'));

// ---- screens -----------------------------------------------------------------------------

async function showToday({ keep = false } = {}) {
  await loadHome();
  S.screen = 'today';
  if (!S.home.shelf.owned && S.home.daily.state === 'new' && !localStorage.getItem('vereum-edition-seen')) {
    paint(view.start());
    return;
  }
  paint(view.today(S.home, { hour: new Date().getHours(), recallOpen: S.recallOpen }), { keep });
}

async function showShelf({ keep = false } = {}) {
  await loadShelf();
  S.screen = 'shelf';
  paint(view.shelf(S.shelf, S.filter), { keep });
}

async function showMe() {
  if (!S.home) await loadHome();
  S.screen = 'me';
  paint(view.me(S.home, loadReadingSize()));
}

async function showWeek(weekId = S.home?.weekly.weekId) {
  if (!S.home) await loadHome();
  S.weekId = weekId ?? S.home.weekly.weekId;
  S.week = await api(`/edition/weeks/${S.weekId}`);
  S.screen = 'week';
  const shift = (days) => new Date(Date.parse(`${S.weekId}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  paint(view.week(S.week, { canPrev: true, canNext: shift(7) <= S.home.day }));
}

function showQuiz(e) {
  S.encounter = e;
  S.screen = 'quiz';
  paint(view.quiz(e, S.round), { keep: e.phase === 'hint' && root.querySelector('.quiz') !== null });
}

async function showResult(e) {
  S.encounter = e;
  S.screen = 'result';
  let setCards = null;
  let peek = null;
  let last = false;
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
    peek = S.home.rounds.open && S.home.rounds.randomPeek ? { ...S.home.rounds.randomPeek, canMore: true } : { canMore: false };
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
  paint(view.detail(merged, view.setProgress(S.shelf.cards, S.shelf.setSize, id)));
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
  await present(next);
}

async function afterResult() {
  const e = S.encounter;
  if (!e.acknowledged) await api(`/explore/encounters/${e.id}/finish`, {}).catch(() => null);
  if (S.round) return nextInRound();
  await loadHome();
  if (S.home.rounds.open) return startRound(null);
  return showToday();
}

let memoTimer;
function saveMemo(textarea) {
  clearTimeout(memoTimer);
  const status = root.querySelector('.memo-status');
  status.textContent = '저장하는 중…';
  memoTimer = setTimeout(async () => {
    try {
      const out = await api(`/explore/cards/${encodeURIComponent(S.detail.id)}/journal`, {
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

// ---- events --------------------------------------------------------------------------------

const GO = { today: showToday, shelf: showShelf, me: showMe, week: () => showWeek() };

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
    localStorage.setItem('vereum-edition-seen', '1');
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
      paint(view.today(S.home, { hour: new Date().getHours(), recallOpen: S.recallOpen }), { keep: true });
    });
  if (action === 'reading-size') {
    applyReadingSize(el.dataset.size);
    return run(showMe);
  }
  if (action === 'week-nav') {
    const to = new Date(Date.parse(`${S.weekId}T00:00:00Z`) + Number(el.dataset.dir) * 7 * 86_400_000).toISOString().slice(0, 10);
    return run(() => showWeek(to));
  }
  if (action === 'share') {
    // Count only: the shared text never reveals words or answers.
    const text = `VEREUM 주간판: 이번 주에 새로운 말 ${el.dataset.count}개를 만났어요.`;
    return navigator.clipboard.writeText(text).then(() => toast('공유 문구를 복사했어요'), () => toast(text));
  }
});

addEventListener('popstate', () => {
  const to = location.hash.slice(1);
  guarded(GO[to] ?? showToday);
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
  return showToday();
});
