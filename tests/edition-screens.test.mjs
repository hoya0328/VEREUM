import test from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
import { account, accountPanel, changePassword, firstSignup, login, recoveryCode, removeAccount, reset, signup } from '../public/edition/account-screens.js';
import * as view from '../public/edition/screens.js';

function world() {
  let time = Date.parse('2026-12-09T03:00:00Z');
  const game = new ExplorationGame(':memory:', () => time, () => 0, defaultExplorationCatalog);
  const id = game.identify('d'.repeat(64));
  return { game, id, close: () => game.close(), set: (t) => (time = t) };
}
const answerRight = (game, id, e) => game.answerEncounter(id, e.id, e.sequence, JSON.parse(game.encounter(id, e.id).question_json).correct);
const NO_INLINE = (html, name) => {
  assert(!/\sstyle\s*=/.test(html), `${name}: inline style would be blocked by the CSP`);
  assert(!/<script|\son\w+\s*=/i.test(html), `${name}: no inline scripts or handlers`);
};

test('edition screens: every screen renders from real server data without inline styles', (t) => {
  const { game, id, close } = world();
  t.after(close);
  let home = game.editionHome(id);
  NO_INLINE(view.start(), 'start');
  NO_INLINE(view.today(home), 'today new');
  assert(!/No\.\d/.test(view.today(home)), 'a pending daily card shows no number or title');
  const first = game.editionDaily(id).encounter;
  NO_INLINE(view.quiz(first, null), 'quiz');
  const hint = game.answerEncounter(id, first.id, 0, first.choices.findIndex((_, i) => i !== JSON.parse(game.encounter(id, first.id).question_json).correct));
  assert.equal(hint.phase, 'hint');
  assert(view.quiz(hint, null).includes('class="hint"') && view.quiz(hint, null).includes('disabled'));
  const done = answerRight(game, id, hint);
  const shelfData = game.editionShelf(id);
  const rail = view.setProgress(shelfData.cards, shelfData.setSize, done.card.id);
  const resultHtml = view.result(done, { setCards: rail, peek: { regionId: 'civic', line: '다음 문장이에요.', canMore: true } });
  NO_INLINE(resultHtml, 'result');
  const firstHtml = view.result(done, { setCards: rail, peek: { canMore: false }, first: true });
  assert(firstHtml.includes('이 카드 보관하기') && !firstHtml.includes('오늘은 여기까지'), '첫 결과에서는 메인으로 빠지지 않고 가입 권유로 가요');
  assert(resultHtml.includes('힌트로 알아냈어요') && resultHtml.includes('새 카드'));
  home = game.editionHome(id);
  for (const html of [view.today(home, { hour: 9, recallOpen: true }), view.shelf(shelfData, 'all'), view.shelf(shelfData, 'harbor'), view.me(home, 'large')])
    NO_INLINE(html, 'screen');
  const round = game.editionRound(id, null).round;
  const next = game.editionNext(id, round.id);
  NO_INLINE(view.quiz(next.encounter, next.round), 'round quiz');
  assert(view.quiz(next.encounter, next.round).includes('3문제 중 1번째'));
});

test('edition screens: weekly edition hides meanings in preview and escapes titles', () => {
  const preview = view.week({ weekId: '2026-12-07', publishDay: '2026-12-13', status: 'preview', count: 2 }, { canPrev: true, canNext: false });
  assert(preview.includes('13일 일요일에') && !preview.includes('<details'));
  const published = view.week(
    { weekId: '2026-12-07', publishDay: '2026-12-13', status: 'published', count: 1, items: [{ card: { regionId: 'civic', title: '<img src=x>' }, got: true, hinted: true, meaning: '뜻', example: null }] },
    { canPrev: true, canNext: true },
  );
  assert(published.includes('힌트를 봤어요') && !published.includes('<img src=x>'));
  NO_INLINE(published, 'week');
});

test('edition screens: prompt splitting, dates and set progress', () => {
  assert.deepEqual(view.splitPrompt('상황이에요. 하나 더 있어요. 이름은?'), { situation: '상황이에요. 하나 더 있어요.', ask: '이름은?' });
  assert.deepEqual(view.splitPrompt('질문만 있어요?'), { situation: '', ask: '질문만 있어요?' });
  assert.equal(view.dateLabel('2026-12-09'), '12월 9일 수요일');
  assert.equal(view.greeting(8), '좋은 아침이에요');
  assert.equal(view.greeting(20), '좋은 저녁이에요');
  const cards = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, number: i + 1, regionId: 'harbor', owned: i < 2 }));
  const p = view.setProgress(cards, 6, 'c7');
  assert.equal(p.setNo, 2);
  assert.equal(p.cards.length, 2);
});

test('edition screens: streak copy, set completion banner and share button', () => {
  assert.equal(view.streakLine({ current: 0, best: 0, todayDone: false }), '');
  assert.match(view.streakLine({ current: 0, best: 5, todayDone: false }), /최고 기록은 5일/);
  assert.equal(view.streakLine({ current: 2, best: 2, todayDone: false }), '2일째. 오늘 한 장이면 이어져요');
  assert.match(view.streakLine({ current: 7, best: 7, todayDone: true }), /일주일/);
  assert.equal(view.streakLine({ current: 2, best: 2, todayDone: false, restUsed: true }), '2일째. 오늘 한 장이면 이어져요. 이번 주 쉬는 날을 썼어요');
  const card = { id: 'c', regionId: 'civic', difficulty: 'bronze', title: '공약', number: 3 };
  const e = { phase: 'won', answers: [0], card, reward: { card: true }, learning: {} };
  const full = view.result(e, { setCards: { setNo: 1, have: 6, cards: Array(6).fill(true) } });
  assert(full.includes('class="complete"') && full.includes('class="burst"'));
  assert(!view.result(e, { setCards: { setNo: 1, have: 5, cards: [...Array(5).fill(true), false] } }).includes('class="complete"'));
  assert(!full.includes(' style='));
  assert(view.detail({ ...card, learning: {} }, null).includes('data-action="share-card"'));
});

test('edition screens: onboarding steps, shelf search and set count, stats, share-image sizing', async () => {
  const start = view.start();
  assert(start.includes('data-action="intro" data-step="1"') && start.includes('가입 없이') && start.includes('data-to="login"') && !start.includes(' style='));
  assert(login().includes('/?ui=legacy'), '예전 기록 키를 가진 사람의 길');
  for (const card of [{ id: 'x', number: 1, regionId: 'economics', difficulty: 'bronze', title: '희소성' }, undefined]) {
    const html = firstSignup(card);
    NO_INLINE(html, 'first signup');
    assert(html.includes('data-action="skip-signup"') && html.includes('data-form="signup"') && !html.includes('account-back'), '가입은 미룰 수 있어요');
    assert(html.includes('보관할까요?') && html.includes('이 카드가 그대로 남아요') === Boolean(card));
  }
  const hostile = '<img src=x>@example.com';
  for (const html of [signup(3), login(), reset(), changePassword(), removeAccount(3), recoveryCode('A-B'), account({ email: hostile, createdAt: 0 }), accountPanel({ email: hostile })]) {
    NO_INLINE(html, 'account');
    assert(!html.includes('<img src=x>'));
  }
  for (const step of [1, 2, 3]) {
    const page = view.intro(step);
    assert(page.includes(`3장 중 ${step}번째`) && !page.includes(' style='), `intro ${step}`);
    assert(page.includes(step === 3 ? '첫 카드 풀어 보기' : `data-step="${step + 1}"`));
  }
  const mk = (n, own) => Array.from({ length: n }, (_, i) => ({ id: `h${i}`, number: i + 1, regionId: 'harbor', difficulty: 'bronze', title: `말${i}`, owned: i < own }));
  const few = view.shelf({ cards: mk(8, 3), setSize: 6 }, 'harbor');
  assert(!few.includes('type="search"'), 'no search box until there is something to search');
  const many = view.shelf({ cards: mk(8, 7), setSize: 6 }, 'harbor');
  assert(many.includes('type="search"') && many.includes('묶음 1개 완성') && many.includes('data-title="말0"'));
  assert(!many.includes(' style='));
  const home = { week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 2 }, shelf: { owned: 3 }, streak: { current: 4, best: 9 }, sectors: ['economics', 'finance', 'investment', 'civil-law', 'psychology'].map((r) => ({ regionId: r, owned: 0, total: 1 })) };
  const me = view.me(home, 'standard');
  assert(me.includes('<b>4일</b>이어 온 날') && me.includes('<b>9일</b>가장 길게'));
  const { fitFont } = await import('../public/edition/share-image.js');
  assert(fitFont('별') > fitFont('인플레이션') && fitFont('인플레이션') > fitFont('훈민정음 해례본'));
});

test('edition screens: card detail shows an owned partner card only when one is given', () => {
  const card = { id: 'a', regionId: 'harbor', difficulty: 'bronze', title: '단위가격', number: 58, learning: {} };
  assert(!view.detail(card, null).includes('class="pair"'));
  const partner = { id: 'b', regionId: 'harbor', difficulty: 'silver', title: '슈링크플레이션', number: 138, summary: '<b>양은 줄고 값은 그대로예요</b>' };
  const html = view.detail(card, null, [partner]);
  assert(html.includes('class="pair"') && html.includes('data-id="b"') && html.includes('함께 알아두면 좋은 말'));
  assert(!html.includes('<b>양은'), 'summary is escaped');
  assert(!html.includes(' style='));
});

test('edition screens: screen-mode control marks the current choice and nothing is inline-styled', () => {
  const home = { week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 0 }, shelf: { owned: 0 }, streak: { current: 0, best: 0 }, sectors: ['economics', 'finance', 'investment', 'civil-law', 'psychology'].map((r) => ({ regionId: r, owned: 0, total: 1 })) };
  const html = view.me(home, 'standard', 'light');
  assert(html.includes('data-theme-id="light" aria-pressed="true"') && html.includes('data-theme-id="dark" aria-pressed="false"'));
  assert(!html.includes(' style='));
});

test('edition screens: sound and install controls', () => {
  const home = { week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 0 }, shelf: { owned: 0 }, streak: { current: 0, best: 0 }, sectors: ['economics', 'finance', 'investment', 'civil-law', 'psychology'].map((r) => ({ regionId: r, owned: 0, total: 1 })) };
  const on = view.me(home, 'standard', 'dark', { sfx: true, canInstall: true });
  assert(on.includes('data-on="1" aria-pressed="true"') && on.includes('data-action="install"'));
  const installed = view.me(home, 'standard', 'dark', { standalone: true });
  assert(!installed.includes('홈 화면에 두기') && installed.includes('data-on="0" aria-pressed="true"'));
});

test('edition screens: the empty-pool home says why and points to the shelf', () => {
  const base = { day: '2026-12-09', daily: { state: 'none' }, rounds: { open: false, active: null, used: 0, max: 2 }, sectors: [], shelf: { owned: 108, total: 108, recent: [] }, week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 0, status: 'preview', publishDay: '2026-12-13' }, streak: null, nearSet: null, recall: null };
  const all = view.today(base);
  assert(all.includes('108장을 모두 모았어요') && all.includes('data-to="shelf"'));
  const some = view.today({ ...base, shelf: { owned: 100, total: 108, recent: [] } });
  assert(some.includes('8장 남았어요') && !some.includes('모음 완성'));
});

test('edition screens: only a newly earned card offers sharing from the result', () => {
  const card = { id: 'c', regionId: 'civic', difficulty: 'bronze', title: '공약', number: 3 };
  const base = { phase: 'won', answers: [0], card, learning: {} };
  assert(view.result({ ...base, reward: { card: true } }, {}).includes('data-action="share-card"'));
  assert(!view.result({ ...base, reward: {} }, {}).includes('data-action="share-card"'));
  assert(!view.result({ ...base, phase: 'lost', reward: { card: true } }, {}).includes('data-action="share-card"'));
});

test('edition screens: review shows the clue first, the word only after reveal, and never an inline style', () => {
  const card = { id: 'c', regionId: 'harbor', difficulty: 'bronze', title: '단위가격', number: 58, learning: { oneLine: '용량당 가격', example: '큰 병과 작은 병을 비교해요.' } };
  const front = view.review({ card, step: 1, total: 8, revealed: false });
  assert(front.includes('큰 병과 작은 병을 비교해요.') && !front.includes('단위가격') && front.includes('data-action="review-reveal"'));
  const back = view.review({ card, step: 1, total: 8, revealed: true });
  assert(back.includes('단위가격') && back.includes('data-action="review-know"') && back.includes('data-action="review-again"'));
  assert(!front.includes(' style=') && !back.includes(' style='));
  const leaky = view.review({ card: { ...card, learning: { example: '단위가격을 보면 단위가격이 싸요.' } }, step: 1, total: 8, revealed: false });
  assert(!leaky.includes('단위가격') && leaky.includes('○○'), 'the clue masks the word');
  assert(view.reviewEnd({ total: 8, again: 2 }).includes('다시 볼 말이 2개'));
  const home = { day: '2026-12-09', daily: { state: 'none' }, rounds: { open: false, active: null, used: 0, max: 2 }, sectors: [], shelf: { owned: 3, total: 108, recent: [] }, week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 0, status: 'preview', publishDay: '2026-12-13' }, streak: null, nearSet: null, recall: null };
  assert(view.today(home).includes('data-action="review-start"'));
  assert(!view.today({ ...home, shelf: { ...home.shelf, owned: 2 } }).includes('data-action="review-start"'));
});

test('edition screens: a returning legacy player sees a one-time welcome that explains what changed', () => {
  const home = { day: '2026-12-09', daily: { state: 'none' }, rounds: { open: false, active: null, used: 0, max: 2 }, sectors: [], shelf: { owned: 5, total: 108, recent: [] }, week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 0, status: 'preview', publishDay: '2026-12-13' }, streak: null, nearSet: null, recall: null };
  assert(view.today(home, { welcome: true }).includes('목숨과 기다리는 시간 없이'));
  assert(!view.today(home, {}).includes('class="welcome"'));
});

test('edition screens: the review clue masks spaced variants of the title and ignores unrelated text', () => {
  assert.equal(view.maskTitle('단위 가격을 보면 단위가격이 싸요.', '단위가격'), '○○을 보면 ○○이 싸요.');
  assert.equal(view.maskTitle('가격은 단위가 아니에요.', '단위가격'), '가격은 단위가 아니에요.');
  assert.equal(view.maskTitle('그대로', ''), '그대로');
});

test('edition screens: a mendable streak offers the review, and the review end confirms it', () => {
  const base = { day: '2026-12-09', daily: { state: 'none' }, rounds: { open: false, active: null, used: 0, max: 2 }, sectors: [], shelf: { owned: 3, total: 108, recent: [] }, week: Array(7).fill({ day: 'x', done: false }), weekly: { count: 0, status: 'preview', publishDay: '2026-12-13' }, nearSet: null, recall: null };
  const html = view.today({ ...base, streak: { current: 0, best: 4, todayDone: false, mend: { restores: 4, cards: 3 } } });
  assert.match(html, /data-action="mend-start"/);
  assert.match(html, /카드 3장을 복습하면 4일 기록을 되살려요/);
  assert.doesNotMatch(view.today({ ...base, streak: { current: 0, best: 4, todayDone: false, mend: null } }), /mend-start/);
  assert.match(view.reviewEnd({ total: 3, again: 0, mended: 4 }), /연속 기록을 되살렸어요\. 4일째예요/);
  assert.doesNotMatch(view.reviewEnd({ total: 3, again: 0 }), /되살렸어요/);
  assert.match(view.reviewEnd({ total: 3, again: 0, mendFailed: true }), /되살리지 못했어요/);
});

test('edition screens: the last intro page offers favorite categories', () => {
  const html = view.intro(3, ['finance']);
  assert.equal((html.match(/data-action="intro-fav"/g) ?? []).length, 5);
  assert.match(html, /data-category="finance" aria-pressed="true"/);
  assert.doesNotMatch(view.intro(1), /intro-fav/);
});

test('edition screens: share text adds the solved rate only for a first-try win', () => {
  const card = { title: '희소성' };
  assert.equal(view.shareCardText(card), 'VEREUM에서 ‘희소성’ 카드를 모았어요.');
  assert.equal(view.shareCardText(card, { firstCorrect: true, solvedRate: 37 }), 'VEREUM에서 ‘희소성’ 카드를 모았어요. 처음 고른 답으로 맞힌 사람은 37%예요.');
  assert.doesNotMatch(view.shareCardText(card, { firstCorrect: false, solvedRate: 37 }), /37%/);
  assert.doesNotMatch(view.shareCardText(card, { firstCorrect: true, solvedRate: null }), /%/);
});

test('edition screens: a category milestone shows on the result and goals on the profile', (t) => {
  const { game, id, close } = world();
  t.after(close);
  const e = answerRight(game, id, game.editionDaily(id).encounter);
  const html = view.result({ ...e, reward: { ...e.reward, card: true, milestone: { category: 'economics', count: 50 } } }, {});
  assert.match(html, /경제학 50장을 모았어요/);
  assert.match(html, /다음 목표는 100장/);
  assert.match(view.result({ ...e, reward: { ...e.reward, card: true, milestone: { category: 'economics', count: 300 } } }, {}), /도감을 모두 채웠어요/);
  assert.match(view.me(game.editionHome(id), 'large'), /class="goals"/);
});
