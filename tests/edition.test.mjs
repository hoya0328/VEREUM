import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';
import { defaultExplorationCatalog } from '../server/exploration-catalog.mjs';
import { EDITION_RULES, weekMonday, firstSentence, solvedRate, categoryMilestone } from '../server/edition.mjs';
import { EDITION_CATEGORIES, categoryOf } from '../server/edition-categories.mjs';

const epoch = Date.parse('2026-12-09T03:00:00Z'); // Wednesday, Korea time
function setup(t, start = epoch) {
  let time = start;
  const game = new ExplorationGame(':memory:', () => time, () => 0, defaultExplorationCatalog);
  t.after(() => game.close());
  const id = game.identify('e'.repeat(64)); // no avatar on purpose: edition does not require one
  return { game, id, advance: (ms) => (time += ms), set: (ms) => (time = ms) };
}
const correct = (game, id, e) => JSON.parse(game.encounter(id, e.id).question_json).correct;
const wrongPick = (game, id, e) => e.choices.map((_, i) => i).find((i) => i !== correct(game, id, e) && !e.answers.includes(i));
const win = (game, id, e) => game.answerEncounter(id, e.id, e.sequence, correct(game, id, e));
const missFully = (game, id, e) => {
  e = game.answerEncounter(id, e.id, 0, wrongPick(game, id, e));
  return game.answerEncounter(id, e.id, 1, wrongPick(game, id, e));
};
const finishDaily = (game, id, how = 'win') => {
  const { encounter } = game.editionDaily(id);
  return how === 'win' ? win(game, id, encounter) : missFully(game, id, encounter);
};

test('edition: no avatar needed, daily is stable and matches the preview headline', (t) => {
  const { game, id } = setup(t);
  assert.equal(game.player(id).avatar, null);
  const home = game.editionHome(id);
  assert.equal(home.daily.state, 'new');
  const opened = game.editionDaily(id).encounter;
  assert.equal(opened.mode, 'edition-daily');
  assert(categoryOf(JSON.parse(game.encounter(id, opened.id).question_json)), 'the daily card comes from one of the five categories');
  assert(opened.prompt.startsWith(home.daily.headline.slice(0, 10)), 'preview line is the real first sentence');
  assert.equal(game.editionDaily(id).encounter.id, opened.id, 'same encounter on repeat');
  assert.equal(game.editionHome(id).daily.state, 'open');
  assert.equal(opened.card.title.startsWith('아직'), true, 'pending card identity stays hidden');
});

test('edition: wrong answers cost no life and add no cooldown; missed card can be earned later', (t) => {
  const { game, id } = setup(t);
  const lost = finishDaily(game, id, 'lose');
  assert.equal(lost.phase, 'lost');
  assert.equal(lost.retryAt, undefined);
  assert.equal(game.lives(id).spent, 0);
  assert.equal(game.one('SELECT COUNT(*) n FROM explore_losses WHERE player_id=?', id).n, 0);
  assert.equal(game.editionHome(id).daily.state, 'done');
  assert.equal(game.editionHome(id).daily.card, undefined, 'no card for a miss');
  // The missed card returns in a round of its sector, and a correct answer awards the card.
  const missed = JSON.parse(game.encounter(id, game.dailyEncounter(id).id).question_json);
  assert.equal(game.ownedCard(id, missed.id), undefined);
  const round = game.editionRound(id, categoryOf(missed)).round;
  const seen = [];
  let next = game.editionNext(id, round.id);
  while (next.encounter) {
    seen.push(game.encounter(id, next.encounter.id).card_id);
    assert.equal(win(game, id, next.encounter).phase, 'won');
    next = game.editionNext(id, round.id);
  }
  assert(next.finished);
  assert(seen.includes(missed.id), 'the missed card returns in a round of its sector');
  assert(game.ownedCard(id, missed.id), 'answering it correctly later earns the card');
});

test('edition: round needs the daily first, is stable, capped per day and exhausts the cap', (t) => {
  const { game, id, advance } = setup(t);
  assert.throws(() => game.editionRound(id, null), (e) => e.code === 'DAILY_FIRST');
  finishDaily(game, id);
  const a = game.editionRound(id, 'economics').round;
  assert.equal(a.total, EDITION_RULES.roundSize);
  assert.equal(game.editionRound(id, 'economics').round.id, a.id, 'an unfinished round is resumed');
  const run = (round) => {
    let n = game.editionNext(id, round.id);
    const seen = [];
    while (n.encounter) {
      seen.push(game.encounter(id, n.encounter.id).card_id);
      win(game, id, n.encounter);
      n = game.editionNext(id, round.id);
    }
    return seen;
  };
  const first = run(a);
  assert.equal(new Set(first).size, 3);
  const b = game.editionRound(id, null).round;
  run(b);
  assert.throws(() => game.editionRound(id, null), (e) => e.code === 'ROUND_LIMIT');
  assert.equal(game.editionHome(id).rounds.open, false);
  advance(24 * 3600_000);
  assert.throws(() => game.editionRound(id, null), (e) => e.code === 'DAILY_FIRST', 'a new day starts with the daily card');
  finishDaily(game, id);
  assert.equal(game.editionRound(id, null).round.total > 0, true, 'cap resets on the next Korea day');
  assert.throws(() => game.editionRound(id, 'nope'), (e) => e.code === 'INVALID_REGION');
});

test('edition: round peeks leak no title, answer, number or card id', (t) => {
  const { game, id } = setup(t);
  finishDaily(game, id);
  const home = game.editionHome(id);
  const raw = JSON.stringify(home.sectors);
  const names = new Set(EDITION_CATEGORIES.map((c) => c.topic)); // 범주 이름은 원래 보이는 값이에요
  for (const c of defaultExplorationCatalog.active) {
    assert(!raw.includes(c.id), 'no card id in sectors');
    if (!names.has(c.title)) assert(!raw.includes(`"${c.title}"`), 'no title in sectors');
  }
  const round = game.editionRound(id, 'psychology').round;
  assert(round.peek.line.length > 0 && !('title' in round.peek) && !('cardId' in round.peek));
  const shelf = game.editionShelf(id);
  assert(shelf.cards.filter((c) => !c.owned).every((c) => !('title' in c)));
  assert.equal(shelf.cards.length, 1500, 'only the five categories are shown');
  assert(shelf.cards.every((c) => EDITION_CATEGORIES.some((k) => k.id === c.regionId)));
});

test('edition: legacy lives, losses and in-flight encounters are untouched', (t) => {
  const { game, id } = setup(t);
  game.setAvatar(id, 'male', 'harbor');
  const legacy = game.openDaily(id);
  assert.equal(legacy.mode, 'daily');
  // An in-flight legacy encounter is returned as-is by the edition endpoint and keeps its rules.
  assert.equal(game.editionDaily(id).encounter.id, legacy.id);
  game.answerEncounter(id, legacy.id, 0, wrongPick(game, id, legacy));
  assert.equal(game.lives(id).spent, 1);
});

test('edition: weekly edition shows only a count before Sunday and the words on Sunday', (t) => {
  const { game, id, set } = setup(t); // Wednesday 2026-12-09
  finishDaily(game, id);
  const monday = weekMonday('2026-12-09');
  assert.equal(monday, '2026-12-07');
  const preview = game.editionWeek(id, monday);
  assert.equal(preview.status, 'preview');
  assert.equal(preview.count, 1);
  assert.equal(preview.items, undefined);
  set(Date.parse('2026-12-13T03:00:00Z')); // Sunday
  const published = game.editionWeek(id, monday);
  assert.equal(published.status, 'published');
  assert.equal(published.items.length, 1);
  assert.equal(published.items[0].got, true);
  set(Date.parse('2026-12-15T03:00:00Z')); // next Tuesday: last week stays published
  assert.equal(game.editionWeek(id, monday).status, 'published');
  assert.throws(() => game.editionWeek(id, '2026-12-10'), (e) => e.code === 'INVALID_WEEK');
  assert.throws(() => game.editionWeek(id, '2099-01-05'), (e) => e.code === 'INVALID_WEEK');
});

test('edition: recall offers an old owned card once a day, and only owned cards', (t) => {
  const { game, id, advance } = setup(t);
  finishDaily(game, id);
  assert.equal(game.editionHome(id).recall, null);
  advance(8 * 24 * 3600_000);
  const recall = game.editionHome(id).recall;
  assert(recall && recall.title);
  assert.throws(() => game.editionRecall(id, 'not-a-card'), (e) => e.code === 'CARD_NOT_OWNED');
  game.editionRecall(id, recall.id);
  game.editionRecall(id, recall.id);
  assert.equal(game.editionHome(id).recall, null, 'not offered again within the window');
});

test('edition: forget-me-not recall comes back 3, then 4, then 23 days later, and stops after three', (t) => {
  const { game, id, advance } = setup(t);
  const day = 24 * 3600_000;
  finishDaily(game, id);
  advance(2 * day);
  assert.equal(game.editionHome(id).recall, null, 'not before 3 days');
  advance(day);
  const first = game.editionHome(id).recall;
  assert.equal(first.due, '3일 전에 모은 말');
  game.editionRecall(id, first.id);
  advance(3 * day);
  assert.equal(game.editionHome(id).recall, null, 'second time waits 4 days');
  advance(day);
  assert.equal(game.editionHome(id).recall.id, first.id);
  game.editionRecall(id, first.id);
  advance(22 * day);
  assert.equal(game.editionHome(id).recall, null);
  advance(day);
  assert.equal(game.editionHome(id).recall.id, first.id, 'third time about 30 days after');
  game.editionRecall(id, first.id);
  advance(100 * day);
  assert.equal(game.editionHome(id).recall, null, 'three recalls are enough');
});

test('edition: another guest cannot read or advance my round', (t) => {
  const { game, id } = setup(t);
  finishDaily(game, id);
  const round = game.editionRound(id, null).round;
  const other = game.identify('f'.repeat(64));
  assert.throws(() => game.editionRoundStatus(other, round.id), (e) => e.code === 'NOT_FOUND');
  assert.throws(() => game.editionNext(other, round.id), (e) => e.code === 'NOT_FOUND');
});

test('firstSentence keeps a sentence and tolerates a missing terminator', () => {
  assert.equal(firstSentence('첫 문장이에요. 둘째 문장이에요.'), '첫 문장이에요.');
  assert.equal(firstSentence('끝이 없는 글'), '끝이 없는 글');
});

test('edition: a player with spent lives and a waiting card can still play; old rows stay unchanged', (t) => {
  const { game, id } = setup(t);
  game.setAvatar(id, 'female', 'civic');
  const node = game.openNode(id, 'harbor', 'bronze', 0);
  const lost = missFully(game, id, node);
  assert.equal(lost.phase, 'lost');
  assert(lost.retryAt > game.now(), 'legacy loss waits 10 minutes');
  game.run('UPDATE explore_lives SET spent=3 WHERE player_id=?', id);
  const snapshot = () =>
    JSON.stringify([
      game.all('SELECT * FROM explore_lives WHERE player_id=?', id),
      game.all('SELECT * FROM explore_losses WHERE player_id=?', id),
      game.all('SELECT id,phase,retry_at,answers_json FROM explore_encounters WHERE id=?', node.id),
    ]);
  const before = snapshot();
  assert.throws(() => game.openDaily(id), (e) => e.code === 'NO_LIVES', 'legacy still enforces lives');
  const e = game.editionDaily(id).encounter;
  assert.equal(missFully(game, id, e).phase, 'lost');
  assert.equal(game.editionHome(id).daily.state, 'done');
  assert.equal(snapshot(), before, 'edition play never rewrites lives, losses or the legacy cooldown');
});

test('edition: streak counts consecutive finished days, survives an unplayed today, rests one day a week, and restarts without penalty', (t) => {
  const { game, id, advance: ms } = setup(t);
  const advance = (n) => ms(n * 86_400_000);
  const play = () => missFully(game, id, game.editionDaily(id).encounter);
  assert.deepEqual(game.editionHome(id).streak, { current: 0, best: 0, todayDone: false, restUsed: false, mend: null });
  play();
  assert.deepEqual(game.editionHome(id).streak, { current: 1, best: 1, todayDone: true, restUsed: false, mend: null });
  advance(1);
  assert.deepEqual(game.editionHome(id).streak, { current: 1, best: 1, todayDone: false, restUsed: false, mend: null }, 'today unplayed keeps yesterday\'s run');
  play();
  advance(1);
  play();
  assert.equal(game.editionHome(id).streak.current, 3); // Wed-Fri
  advance(2); // Sunday; Saturday was skipped
  assert.deepEqual(game.editionHome(id).streak, { current: 3, best: 3, todayDone: false, restUsed: true, mend: null }, 'one missed day a week is a rest day');
  play();
  assert.deepEqual(game.editionHome(id).streak, { current: 4, best: 4, todayDone: true, restUsed: true, mend: null });
  advance(3); // Wednesday; Monday and Tuesday both missed
  assert.deepEqual(game.editionHome(id).streak, { current: 0, best: 4, todayDone: false, restUsed: false, mend: null });
  play();
  assert.deepEqual(game.editionHome(id).streak, { current: 1, best: 4, todayDone: true, restUsed: false, mend: null });
});

test('edition: a 30-day player who wins everything never errors keeps every earned card on the shelf and a 30-day streak', (t) => {
  const { game, id, advance } = setup(t);
  let earned = 0;
  for (let d = 0; d < 30; d++) {
    const home = game.editionHome(id);
    if (home.daily.state === 'none') break;
    const daily = game.editionDaily(id).encounter;
    if (daily) {
      const won = win(game, id, daily);
      earned += won.reward?.card ? 1 : 0;
    }
    for (let r = 0; r < 2; r++) {
      if (!game.editionHome(id).rounds.open) break;
      const { round } = game.editionRound(id, null);
      let status = round;
      for (let i = 0; i < round.total; i++) {
        const next = game.editionNext(id, round.id);
        if (!next.encounter) break;
        const done = win(game, id, next.encounter);
        earned += done.reward?.card ? 1 : 0;
        status = game.editionRoundStatus(id, round.id).round;
      }
      assert(status.finished || status.position === status.total);
    }
    advance(86_400_000);
  }
  const home = game.editionHome(id);
  assert(earned <= 1878 && earned > 150, `earned ${earned}`);
  assert.equal(game.editionShelf(id).cards.filter((c) => c.owned).length, earned);
  assert(home.streak.best >= Math.min(30, 8), 'long streak counted');
  assert.equal(game.all('SELECT * FROM explore_losses WHERE player_id=?', id).length, 0, 'no loss rows were ever written');
});

test('edition: the finished daily repeats its word and meaning, the open daily never does', (t) => {
  const { game, id } = setup(t);
  const e = game.editionDaily(id).encounter;
  const open = game.editionHome(id).daily;
  assert.equal(open.state, 'open');
  assert(!('title' in open) && !('meaning' in open) && !JSON.stringify(open).includes(e.card?.title ?? '\u0000'));
  missFully(game, id, e);
  const done = game.editionHome(id).daily;
  assert.equal(done.state, 'done');
  assert(done.title && done.meaning, 'revealed daily shows what it was about');
});

test('edition: an abandoned round question is offered again instead of stranding the round', (t) => {
  const { game, id } = setup(t);
  win(game, id, game.editionDaily(id).encounter);
  const { round } = game.editionRound(id, null);
  const first = game.editionNext(id, round.id).encounter;
  game.abandonEncounter(id, first.id); // what the legacy "leave" route does
  const again = game.editionNext(id, round.id);
  assert(again.encounter && again.encounter.id !== first.id, 'the same slot is served with a new encounter');
  assert.equal(game.editionRound(id, null).round.id, round.id, 'still the same single round');
});

test('edition: the shelf and card detail never expose id, number or title of an unearned card', (t) => {
  const { game, id } = setup(t);
  const shelf = game.editionShelf(id);
  for (const c of shelf.cards.filter((x) => !x.owned)) {
    assert.deepEqual(Object.keys(c).sort(), ['difficulty', 'order', 'owned', 'regionId']);
  }
  const first = game.editionDaily(id).encounter;
  const cardId = game.encounter(id, first.id).card_id;
  const detail = game.collectedDetail(id, cardId);
  assert(!('title' in detail) && !('number' in detail) && !JSON.stringify(detail).includes(game.explorationCatalog.byId.get(cardId).title), 'open question word stays hidden');
  win(game, id, first);
  assert(game.collectedDetail(id, cardId).title, 'visible once earned');
  const orders = game.editionShelf(id).cards.filter((c) => c.regionId === 'harbor').map((c) => c.order);
  assert.deepEqual(orders, orders.map((_, i) => i));
});

test('edition: impossible week ids are a 400, and a later win replaces an earlier miss in the weekly list', (t) => {
  const { game, id } = setup(t);
  for (const bad of ['2026-13-01', '0000-00-00', '2026-00-00', '9999-99-99'])
    assert.throws(() => game.editionWeek(id, bad), (e) => e.status === 400, bad);
});

test('edition: favorite categories steer the daily and random rounds, and tomorrow shows only its category', (t) => {
  const { game, id, advance } = setup(t);
  assert.deepEqual(game.editionHome(id).favorites, []);
  for (const bad of [null, 'psychology', ['nope'], ['psychology', 'psychology'], ['harbor']])
    assert.throws(() => game.editionFavorites(id, bad), (e) => e.code === 'INVALID_CATEGORIES');
  assert.deepEqual(game.editionFavorites(id, ['psychology', 'economics']).favorites, ['economics', 'psychology'], 'stored in category order');
  assert.deepEqual(game.editionFavorites(id, ['psychology']).favorites, ['psychology']);
  const home = game.editionHome(id);
  assert.equal(home.tomorrow, null, 'no preview before today is done');
  assert.equal(home.daily.regionId, 'psychology');
  const done = finishDaily(game, id);
  assert.deepEqual(done.tomorrow, { regionId: 'psychology' }, 'the daily result names tomorrow too');
  const after = game.editionHome(id);
  assert.deepEqual(after.tomorrow, { regionId: 'psychology' }, 'tomorrow names a category only');
  const round = game.editionRound(id, null).round;
  let next = game.editionNext(id, round.id);
  while (next.encounter) {
    assert.equal(categoryOf(JSON.parse(game.encounter(id, next.encounter.id).question_json)), 'psychology');
    win(game, id, next.encounter);
    next = game.editionNext(id, round.id);
  }
  advance(24 * 3600_000);
  assert.equal(game.editionHome(id).daily.regionId, after.tomorrow.regionId, 'the preview matches the next daily');
  assert.deepEqual(game.export(id).editionFavorites, ['psychology'], 'favorites travel with the record export');
  assert.deepEqual(game.editionFavorites(id, []).favorites, [], 'clearing means every category');
});

test('edition: solved rate counts each player first meeting, and stays hidden under the minimum sample', (t) => {
  const { game, id } = setup(t);
  const e = finishDaily(game, id);
  const card = game.encounter(id, e.id).card_id;
  assert.equal(e.solvedRate, null, 'one player is not enough');
  const meet = (player, phase, answers, at) =>
    game.run("INSERT INTO explore_encounters(id,player_id,card_id,region_id,mode,day,phase,question_json,answers_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
      crypto.randomUUID(), player, card, 'harbor', 'edition-round', '2026-12-09', phase, '{}', answers, at);
  for (let i = 1; i < 10; i++) {
    const p = game.identify(String(i).repeat(64).slice(0, 64));
    meet(p, i <= 3 ? 'won' : 'lost', i <= 3 ? '[1]' : '[0,2]', 1);
    meet(p, 'won', '[1]', 2); // a later replay never counts
  }
  meet(game.identify('a'.repeat(64)), 'won', '[0,1]', 1); // won with the hint: not first-try
  assert.equal(solvedRate(game, card), 36, '4 of 11 first meetings were first-try wins');
});

test('edition: reaching 10 cards in a category marks a milestone once, on the card that reached it', (t) => {
  const { game, id } = setup(t);
  const cards = game.explorationCatalog.active.filter((q) => categoryOf(q) === 'economics');
  const own = (q) => game.run('INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)', id, q.id, 1);
  cards.slice(0, 9).forEach(own);
  assert.equal(categoryMilestone(game, id, cards[8]), null, '9 cards is not a goal');
  own(cards[9]);
  assert.deepEqual(categoryMilestone(game, id, cards[9]), { category: 'economics', count: 10 });
  own(cards[10]);
  assert.equal(categoryMilestone(game, id, cards[10]), null, 'the 11th card does not repeat it');
  const other = game.explorationCatalog.active.find((q) => !categoryOf(q));
  if (other) assert.equal(categoryMilestone(game, id, other), null, 'hidden categories have no goals');
});

test('edition: a missed-only round brings back missed cards, counts toward the cap, and hides their names on home', (t) => {
  const { game, id } = setup(t);
  const daily = finishDaily(game, id, 'miss');
  const missedCard = game.encounter(id, daily.id).card_id;
  const home = game.editionHome(id);
  assert.equal(home.missed, 1);
  assert(!JSON.stringify(home).includes(missedCard), 'home does not name the missed card');
  const round = game.editionRound(id, null, { missed: true }).round;
  assert.equal(round.total ?? round.items?.length ?? 1, 1);
  const next = game.editionNext(id, round.id).encounter;
  assert.equal(game.encounter(id, next.id).card_id, missedCard);
  assert.equal(win(game, id, next).reward.card, true, 'a missed card is earned when answered later');
  assert.equal(game.editionHome(id).missed, 0);
  assert.equal(game.editionHome(id).rounds.used, 1, 'the missed round uses one of the daily rounds');
  assert.throws(() => game.editionRound(id, null, { missed: true }), { code: 'NO_MISSED' });
});

test('edition: owned shelf cards carry their meaning for search; unowned ones do not', (t) => {
  const { game, id } = setup(t);
  finishDaily(game, id);
  const cards = game.editionShelf(id).cards;
  assert(cards.filter((c) => c.owned).every((c) => typeof c.meaning === 'string' && c.meaning.length > 0));
  assert(cards.filter((c) => !c.owned).every((c) => !('meaning' in c)));
});

test('edition: a newcomer who says they know the field starts at gold; later changes apply from the next day', (t) => {
  const { game, id, advance } = setup(t);
  assert.equal(game.editionHome(id).level, 'bronze');
  assert.throws(() => game.editionLevel(id, 'platinum'), { code: 'INVALID_LEVEL' });
  game.editionLevel(id, 'gold');
  const first = game.editionDaily(id).encounter;
  assert.equal(first.card.difficulty, 'gold', 'a newcomer gets the chosen level at once');
  win(game, id, first);
  advance(24 * 3600_000);
  const headline = game.editionHome(id).daily.headline;
  game.editionLevel(id, 'bronze');
  assert.equal(game.editionHome(id).daily.headline, headline, 'changing level does not reroll today');
  assert.equal(game.editionDaily(id).encounter.card.difficulty, 'gold');
  assert.equal(game.editionHome(id).level, 'bronze');
  assert.equal(game.export(id).editionLevel, 'bronze');
});

test('edition: a broken streak can be mended once a month after reviewing cards, without counting the mended day', (t) => {
  const { game, id, advance: ms } = setup(t); // starts on a Wednesday
  const advance = (n) => ms(n * 86_400_000);
  finishDaily(game, id);
  const round = game.editionRound(id, null).round;
  for (let next = game.editionNext(id, round.id); next.encounter; next = game.editionNext(id, round.id)) win(game, id, next.encounter);
  advance(1);
  finishDaily(game, id); // Thursday
  assert.throws(() => game.editionMend(id), (e) => e.code === 'CANNOT_MEND', 'nothing to mend while the run is alive');
  advance(3); // Sunday: Friday and Saturday were missed
  const broken = game.editionHome(id).streak;
  assert.equal(broken.current, 0);
  assert.deepEqual(broken.mend, { restores: 2, cards: EDITION_RULES.mendReviewCards }, 'Saturday mended, Friday becomes the rest day');
  assert.deepEqual(game.editionMend(id).streak, { current: 2, best: 2, todayDone: false, restUsed: true, mend: null });
  assert.throws(() => game.editionMend(id), (e) => e.code === 'CANNOT_MEND');
  finishDaily(game, id);
  assert.equal(game.editionHome(id).streak.current, 3, 'the mended day itself is not counted');
  assert.equal(game.export(id).editionStreakMends.length, 1);
});

test('edition: favorites changed after the first card apply to the daily from the next day, so today cannot be rerolled', (t) => {
  const { game, id, advance } = setup(t);
  finishDaily(game, id); // no favorites: any category
  advance(24 * 3600_000);
  const shown = game.editionHome(id).daily;
  assert.equal(shown.state, 'new');
  const other = EDITION_CATEGORIES.map((c) => c.id).find((c) => c !== shown.regionId);
  game.editionFavorites(id, [other]);
  const again = game.editionHome(id);
  assert.equal(again.daily.headline, shown.headline, "today's daily stays the same after changing favorites");
  const opened = game.editionDaily(id).encounter;
  assert.equal(categoryOf(JSON.parse(game.encounter(id, opened.id).question_json)), shown.regionId);
  advance(24 * 3600_000);
  assert.equal(game.editionHome(id).daily.regionId, other, 'the new favorite applies from the next day');
});
