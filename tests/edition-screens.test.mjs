import test from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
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
