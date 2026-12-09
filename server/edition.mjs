import { createHash, randomUUID } from 'node:crypto';
import { GameError } from './game.mjs';
import { regions, serviceDay } from './content.mjs';
import { cardMetadata } from './exploration-bank.mjs';
import { encounterCard } from './encounter-visibility.mjs';
import { recordScopeFor } from './record-scope.mjs';

// Founder decision 2026-12-09: edition mode has no lives and no recovery wait.
export const EDITION_RULES = Object.freeze({
  roundSize: 3,
  maxRounds: 2, // beta: the daily card + 2 rounds = 7 questions a day
  setSize: 6,
  recallAfterDays: 7,
  recentCards: 6,
});
export const isEditionMode = (mode) => typeof mode === 'string' && mode.startsWith('edition-');

const TIER_ORDER = ['bronze', 'silver', 'gold'];
const TERMINAL = ['won', 'lost', 'revealed'];
const fail = (code, message, status = 409) => {
  throw new GameError(code, message, status);
};
const hashOf = (...parts) => createHash('sha256').update(parts.join('|')).digest().readUInt32BE(0);
// Same player + same day (+ same salt) always picks the same card, so a preview matches the real next question.
const pick = (pool, ...seed) =>
  pool.length ? [...pool].sort((a, b) => a.id.localeCompare(b.id))[hashOf(...seed) % pool.length] : null;
export const firstSentence = (prompt) => (String(prompt).match(/^.*?[.?!](?=\s|$)/s)?.[0] ?? String(prompt)).trim();

const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
const dayString = (n) => new Date(n * 86_400_000).toISOString().slice(0, 10);
export const weekMonday = (day) => dayString(dayNumber(day) - ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export function installEdition(game) {
  game.db.exec(`CREATE TABLE IF NOT EXISTS edition_rounds(
    id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL,
    region_id TEXT, created_at INTEGER NOT NULL
  ); CREATE TABLE IF NOT EXISTS edition_round_items(
    round_id TEXT NOT NULL REFERENCES edition_rounds(id), idx INTEGER NOT NULL, card_id TEXT NOT NULL,
    encounter_id TEXT, PRIMARY KEY(round_id,idx)
  ); CREATE INDEX IF NOT EXISTS edition_rounds_by_player ON edition_rounds(player_id,day);
  CREATE TABLE IF NOT EXISTS edition_recall(
    player_id TEXT NOT NULL REFERENCES players(id), card_id TEXT NOT NULL, day TEXT NOT NULL,
    PRIMARY KEY(player_id,card_id,day)
  );`);
}

const questionOf = (game, card) => game.explorationCatalog.byId.get(card.id) ?? card;

// ---- pools -------------------------------------------------------------------------------

function pools(game, id) {
  const { owned, seen } = game.discoverySets(id);
  const active = game.explorationCatalog.active;
  const fresh = active.filter((c) => !owned.has(c.id) && !seen.has(c.id));
  // Missed: met before, never earned, and not currently open. Edition has no wait, so they return.
  const open = game.currentEncounter(id)?.card_id;
  const missed = active.filter((c) => {
    if (owned.has(c.id) || !seen.has(c.id) || c.id === open) return false;
    const last = game.lastEncounter(id, c.id);
    return last && [...TERMINAL, 'abandoned'].includes(last.phase);
  });
  return { owned, fresh, missed };
}

function lowestTier(cards) {
  for (const tier of TIER_ORDER) {
    const group = cards.filter((c) => c.difficulty === tier);
    if (group.length) return group;
  }
  return [];
}

function pickDaily(game, id, day) {
  const { fresh, missed } = pools(game, id);
  return pick(lowestTier(fresh), id, day, 'daily') ?? pick(lowestTier(missed), id, day, 'daily-missed');
}

// Round: slot 1 bronze, slot 2 silver, slot 3 gold from fresh cards of one sector (or rotating sectors).
// At most one earlier-missed card takes the last slot, so a missed card can still be earned.
function planRound(game, id, regionId, day, salt = '') {
  const { fresh, missed } = pools(game, id);
  const order = regions.map((r) => r.id);
  const sectors = regionId ? [regionId] : order.filter((r) => fresh.some((c) => c.regionId === r) || missed.some((c) => c.regionId === r));
  if (!sectors.length) return [];
  const start = regionId ? 0 : hashOf(id, day, 'round', salt) % sectors.length;
  const taken = new Set();
  const items = [];
  for (let slot = 0; slot < EDITION_RULES.roundSize; slot += 1) {
    const sector = sectors[(start + slot) % sectors.length];
    const inSector = (c) => c.regionId === sector && !taken.has(c.id);
    let card = null;
    if (slot === EDITION_RULES.roundSize - 1) card = pick(missed.filter(inSector), id, day, 'missed', salt);
    card ??= pick(fresh.filter((c) => inSector(c) && c.difficulty === TIER_ORDER[slot]), id, day, 'slot', slot, salt);
    card ??= pick(lowestTier(fresh.filter(inSector)), id, day, 'fallback', slot, salt);
    card ??= pick(missed.filter(inSector), id, day, 'missed-fallback', slot, salt);
    if (card) {
      taken.add(card.id);
      items.push(card);
    }
  }
  return items.sort((a, b) => TIER_ORDER.indexOf(a.difficulty) - TIER_ORDER.indexOf(b.difficulty));
}

// ---- encounters --------------------------------------------------------------------------

const wrapEncounter = (game, e) => ({ encounter: game.presentEncounter(e) });

export function openEditionDaily(game, id) {
  return game.transaction(() => {
    game.player(id);
    const current = game.currentEncounter(id);
    if (current) return wrapEncounter(game, current);
    const day = serviceDay(game.now());
    const previous = game.dailyEncounter(id, day);
    if (previous && previous.phase !== 'abandoned') return wrapEncounter(game, previous);
    const card = previous ? questionOf(game, JSON.parse(previous.question_json)) : pickDaily(game, id, day);
    if (!card) fail('NO_DISCOVERY', '준비된 이야기를 모두 만났어요. 새 이야기를 기다려 주세요.');
    const made = game.makeEncounter(id, card, 'edition-daily');
    game.run(
      previous
        ? 'UPDATE explore_daily SET encounter_id=? WHERE player_id=? AND day=?'
        : 'INSERT INTO explore_daily(encounter_id,player_id,day) VALUES(?,?,?)',
      made.id,
      id,
      day,
    );
    return { encounter: made };
  });
}

function roundsToday(game, id, day) {
  return game.one('SELECT COUNT(*) n FROM edition_rounds WHERE player_id=? AND day=?', id, day).n;
}

function roundItems(game, roundId) {
  return game.all('SELECT * FROM edition_round_items WHERE round_id=? ORDER BY idx', roundId);
}

function activeRound(game, id) {
  for (const r of game.all('SELECT * FROM edition_rounds WHERE player_id=? ORDER BY created_at DESC,rowid DESC LIMIT 3', id)) {
    const items = roundItems(game, r.id);
    const done = items.every((it) => it.encounter_id && TERMINAL.includes(game.one('SELECT phase FROM explore_encounters WHERE id=?', it.encounter_id)?.phase));
    if (!done) return { ...r, items };
  }
  return null;
}

function dailyDone(game, id, day) {
  const e = game.dailyEncounter(id, day);
  return Boolean(e && TERMINAL.includes(e.phase));
}

const roundView = (game, round) => {
  const items = roundItems(game, round.id);
  const position = items.filter((it) => it.encounter_id && TERMINAL.includes(game.one('SELECT phase FROM explore_encounters WHERE id=?', it.encounter_id)?.phase)).length;
  const next = items.find((it) => !it.encounter_id || !TERMINAL.includes(game.one('SELECT phase FROM explore_encounters WHERE id=?', it.encounter_id)?.phase));
  const nextCard = next && !next.encounter_id ? game.explorationCatalog.byId.get(next.card_id) : null;
  return {
    id: round.id,
    total: items.length,
    position,
    finished: position === items.length,
    // Only the first sentence of the next question: no title, answer or number.
    peek: nextCard ? { regionId: nextCard.regionId, difficulty: nextCard.difficulty, line: firstSentence(nextCard.prompt) } : null,
    results: items.map((it) => {
      const e = it.encounter_id ? game.one('SELECT phase FROM explore_encounters WHERE id=?', it.encounter_id) : null;
      return e && TERMINAL.includes(e.phase) ? { cardId: it.card_id, phase: e.phase } : null;
    }),
  };
};

export function openRound(game, id, regionId = null) {
  return game.transaction(() => {
    game.player(id);
    if (regionId !== null && !regions.some((r) => r.id === regionId))
      fail('INVALID_REGION', '분야를 골라 주세요.', 400);
    const day = serviceDay(game.now());
    const existing = activeRound(game, id);
    if (existing) return { round: roundView(game, existing) };
    if (!dailyDone(game, id, day)) fail('DAILY_FIRST', '오늘의 한 장을 먼저 마쳐 주세요.');
    if (game.currentEncounter(id)) fail('ACTIVE_ENCOUNTER', '진행 중인 문제를 먼저 마쳐 주세요.');
    if (roundsToday(game, id, day) >= EDITION_RULES.maxRounds)
      fail('ROUND_LIMIT', '오늘은 여기까지예요. 내일 새 이야기가 와요.');
    const plan = planRound(game, id, regionId, day, String(roundsToday(game, id, day)));
    if (!plan.length) fail('NO_DISCOVERY', '이 분야의 이야기를 모두 만났어요.');
    const roundId = randomUUID();
    game.run('INSERT INTO edition_rounds(id,player_id,day,region_id,created_at) VALUES(?,?,?,?,?)', roundId, id, day, regionId, game.now());
    plan.forEach((card, idx) => game.run('INSERT INTO edition_round_items(round_id,idx,card_id) VALUES(?,?,?)', roundId, idx, card.id));
    return { round: roundView(game, { id: roundId }) };
  });
}

export function roundStatus(game, id, roundId) {
  const round = game.one('SELECT * FROM edition_rounds WHERE id=? AND player_id=?', roundId, id);
  if (!round) fail('NOT_FOUND', '이 판을 찾을 수 없어요.', 404);
  return { round: roundView(game, round) };
}

export function nextInRound(game, id, roundId) {
  return game.transaction(() => {
    const round = game.one('SELECT * FROM edition_rounds WHERE id=? AND player_id=?', roundId, id);
    if (!round) fail('NOT_FOUND', '이 판을 찾을 수 없어요.', 404);
    // A question left through the legacy route is 'abandoned': offer it again instead of stranding the round.
    game.run(
      "UPDATE edition_round_items SET encounter_id=NULL WHERE round_id=? AND encounter_id IN (SELECT id FROM explore_encounters WHERE phase='abandoned')",
      roundId,
    );
    const items = roundItems(game, roundId);
    const current = game.currentEncounter(id);
    if (current) {
      if (items.some((it) => it.encounter_id === current.id)) return { encounter: game.presentEncounter(current), round: roundView(game, round) };
      fail('ACTIVE_ENCOUNTER', '진행 중인 문제를 먼저 마쳐 주세요.');
    }
    const next = items.find((it) => !it.encounter_id);
    if (!next) return { round: roundView(game, round), finished: true };
    const prior = items.filter((it) => it.encounter_id && it.idx < next.idx);
    if (prior.some((it) => !TERMINAL.includes(game.one('SELECT phase FROM explore_encounters WHERE id=?', it.encounter_id)?.phase)))
      fail('FINISH_FIRST', '앞 문제를 먼저 마쳐 주세요.');
    const card = game.explorationCatalog.byId.get(next.card_id);
    const made = game.makeEncounter(id, card, 'edition-round');
    game.run('UPDATE edition_round_items SET encounter_id=? WHERE round_id=? AND idx=?', made.id, roundId, next.idx);
    return { encounter: made, round: roundView(game, round) };
  });
}

// ---- home --------------------------------------------------------------------------------

const sets = (game, regionId) =>
  game.explorationCatalog.active
    .filter((c) => c.regionId === regionId)
    .sort((a, b) => a.number - b.number)
    .reduce((acc, c, i) => {
      (acc[Math.floor(i / EDITION_RULES.setSize)] ??= []).push(c);
      return acc;
    }, []);

export function editionHome(game, id) {
  game.player(id);
  const day = serviceDay(game.now());
  const { owned, fresh } = pools(game, id);
  const dayEncounter = game.dailyEncounter(id, day);
  const doneDaily = dayEncounter && TERMINAL.includes(dayEncounter.phase);
  let daily;
  if (!dayEncounter || dayEncounter.phase === 'abandoned') {
    const card = dayEncounter ? questionOf(game, JSON.parse(dayEncounter.question_json)) : pickDaily(game, id, day);
    daily = card
      ? { state: 'new', regionId: card.regionId, difficulty: card.difficulty, headline: firstSentence(card.prompt) }
      : { state: 'none' };
  } else if (doneDaily) {
    const q = JSON.parse(dayEncounter.question_json);
    daily = {
      state: 'done',
      encounterId: dayEncounter.id,
      phase: dayEncounter.phase,
      regionId: q.regionId,
      difficulty: q.difficulty,
      ...(dayEncounter.phase === 'won' ? { card: encounterCard(q, dayEncounter) } : {}),
      // The question is finished and its explanation was shown, so the word and its meaning may be repeated.
      ...(() => {
        const known = game.explorationCatalog.byId.get(dayEncounter.card_id);
        return known ? { title: known.title, meaning: known.learning?.oneLine ?? known.summary ?? null } : {};
      })(),
    };
  } else {
    const q = JSON.parse(dayEncounter.question_json);
    daily = {
      state: 'open',
      encounterId: dayEncounter.id,
      regionId: q.regionId,
      difficulty: q.difficulty,
      headline: firstSentence(q.prompt),
    };
  }
  const active = activeRound(game, id);
  const used = roundsToday(game, id, day);
  const canRound = Boolean(doneDaily) && !active && !game.currentEncounter(id) && used < EDITION_RULES.maxRounds;
  const randomFirst = canRound ? planRound(game, id, null, day, String(used))[0] : null;
  const sectorsView = regions.map((r) => {
    const all = game.explorationCatalog.active.filter((c) => c.regionId === r.id);
    const plan = canRound ? planRound(game, id, r.id, day, String(used)) : [];
    const first = plan[0];
    return {
      regionId: r.id,
      name: r.domain,
      total: all.length,
      owned: all.filter((c) => owned.has(c.id)).length,
      available: canRound && Boolean(first),
      peek: first ? firstSentence(first.prompt) : null,
      exhausted: !all.some((c) => fresh.some((f) => f.id === c.id)),
    };
  });
  const recent = [...owned.values()]
    .sort((a, b) => b.acquired_at - a.acquired_at)
    .slice(0, EDITION_RULES.recentCards)
    .map((row) => ({ ...cardMetadata(game.explorationCatalog.byId.get(row.card_id) ?? { id: row.card_id }), acquiredAt: row.acquired_at }));
  const monday = weekMonday(day);
  const weekDays = Array.from({ length: 7 }, (_, i) => dayString(dayNumber(monday) + i));
  const doneDays = new Set(
    game.all("SELECT DISTINCT day FROM explore_encounters WHERE player_id=? AND phase IN ('won','lost','revealed') AND day>=? AND day<=?", id, monday, weekDays[6]).map((r) => r.day),
  );
  const near = regions
    .flatMap((r) => sets(game, r.id).map((cards, i) => ({ regionId: r.id, setNo: i + 1, cards })))
    .map((s) => ({ ...s, have: s.cards.filter((c) => owned.has(c.id)).length, hasFresh: s.cards.some((c) => fresh.some((f) => f.id === c.id)) }))
    .filter((s) => s.hasFresh && s.have > 0)
    .sort((a, b) => b.have - a.have || a.regionId.localeCompare(b.regionId))[0];
  return {
    version: 1,
    day,
    serverTime: game.now(),
    recordScope: recordScopeFor(id),
    current: game.currentEncounter(id) ? { encounterId: game.currentEncounter(id).id } : null,
    daily,
    rounds: {
      used,
      max: EDITION_RULES.maxRounds,
      size: EDITION_RULES.roundSize,
      open: canRound && Boolean(randomFirst), // no 'any area' offer once nothing is left to meet
      active: active ? roundView(game, active) : null,
      randomPeek: randomFirst ? { regionId: randomFirst.regionId, line: firstSentence(randomFirst.prompt) } : null,
    },
    sectors: sectorsView,
    shelf: { owned: owned.size, total: game.explorationCatalog.active.length, recent },
    week: weekDays.map((d) => ({ day: d, done: doneDays.has(d), today: d === day, sunday: d === weekDays[6] })),
    streak: streakOf(game, id, day),
    weekly: weeklySummary(game, id, day),
    nearSet: near ? { regionId: near.regionId, setNo: near.setNo, have: near.have, total: near.cards.length, cards: near.cards.map((c) => owned.has(c.id)) } : null,
    recall: recallCandidate(game, id, day),
  };
}

// Consecutive Korea days with at least one finished encounter. Today not yet played does not break
// the run (it ends yesterday); there is no penalty state, only a count.
export function streakOf(game, id, day) {
  const days = new Set(
    game.all("SELECT DISTINCT day FROM explore_encounters WHERE player_id=? AND phase IN ('won','lost','revealed') AND day<=?", id, day).map((r) => r.day),
  );
  const runFrom = (start, step) => {
    let n = 0;
    for (let d = dayNumber(start); days.has(dayString(d)); d += step) n++;
    return n;
  };
  let best = 0;
  for (const d of days) if (!days.has(dayString(dayNumber(d) - 1))) best = Math.max(best, runFrom(d, 1));
  const current = runFrom(days.has(day) ? day : dayString(dayNumber(day) - 1), -1);
  return { current, best: Math.max(best, current), todayDone: days.has(day) };
}

// ---- shelf (owner view; unowned titles are never sent) ----------------------------------

export function editionShelf(game, id) {
  game.player(id);
  const { owned } = pools(game, id);
  return {
    cards: game.explorationCatalog.active
      .map((c) => {
        const own = owned.get(c.id);
        // Unearned cards expose only region, tier and an ordinal: no id, number or title.
        const base = { regionId: c.regionId, difficulty: c.difficulty, owned: Boolean(own), n: c.number };
        return own ? { ...base, id: c.id, number: c.number, title: c.title, acquiredAt: own.acquired_at, assisted: Boolean(own.assisted) } : base;
      })
      .sort((a, b) => a.regionId.localeCompare(b.regionId) || a.n - b.n)
      .map(({ n, ...card }, i, all) => ({ ...card, order: all.slice(0, i).filter((x) => x.regionId === card.regionId).length })),
    setSize: EDITION_RULES.setSize,
  };
}

// ---- weekly edition ----------------------------------------------------------------------

function weekEntries(game, id, monday) {
  const end = dayString(dayNumber(monday) + 6);
  const rows = game.all(
    "SELECT * FROM explore_encounters WHERE player_id=? AND phase IN ('won','lost','revealed') AND day>=? AND day<=? ORDER BY created_at,rowid",
    id,
    monday,
    end,
  );
  const first = new Map();
  // First meeting per card, but a later win replaces an earlier miss so an owned card never reads as 'explanation only'.
  for (const e of rows) if (!first.has(e.card_id) || (first.get(e.card_id).phase !== 'won' && e.phase === 'won')) first.set(e.card_id, e);
  return [...first.values()];
}

function weekSummary(game, id, monday, today) {
  const publishDay = dayString(dayNumber(monday) + 6);
  return { weekId: monday, publishDay, status: today >= publishDay ? 'published' : 'preview', count: weekEntries(game, id, monday).length };
}
const weeklySummary = (game, id, day) => weekSummary(game, id, weekMonday(day), day);

export function editionWeek(game, id, weekId) {
  game.player(id);
  const day = serviceDay(game.now());
  if (typeof weekId !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(weekId) || Number.isNaN(Date.parse(`${weekId}T00:00:00Z`)) || weekMonday(weekId) !== weekId || weekId > day)
    fail('INVALID_WEEK', '주를 찾을 수 없어요.', 400);
  const base = weekSummary(game, id, weekId, day);
  if (base.status !== 'published') return base; // preview: only the count, no words
  return {
    ...base,
    items: weekEntries(game, id, weekId).map((e) => {
      const q = JSON.parse(e.question_json);
      const answers = JSON.parse(e.answers_json);
      const got = e.phase === 'won';
      return {
        card: encounterCard(q, e),
        got,
        hinted: got && answers.length > 1,
        revealedOnly: !got,
        meaning: q.learning?.oneLine ?? q.summary ?? null,
        example: q.learning?.example ?? null,
      };
    }),
  };
}

// ---- recall ------------------------------------------------------------------------------

function recallCandidate(game, id, day) {
  const cutoff = dayString(dayNumber(day) - EDITION_RULES.recallAfterDays);
  const recalled = new Set(
    game.all('SELECT card_id FROM edition_recall WHERE player_id=? AND day>?', id, cutoff).map((r) => r.card_id),
  );
  const cards = [...game.discoverySets(id).owned.values()]
    .filter((row) => serviceDay(row.acquired_at) <= cutoff && !recalled.has(row.card_id))
    .map((row) => game.explorationCatalog.byId.get(row.card_id))
    .filter(Boolean);
  const card = pick(cards, id, day, 'recall');
  if (!card) return null;
  return { ...cardMetadata(card), meaning: card.learning?.oneLine ?? card.summary ?? null };
}

export function markRecall(game, id, cardId) {
  game.player(id);
  if (typeof cardId !== 'string' || !game.ownedCard(id, cardId)) fail('CARD_NOT_OWNED', '모은 카드만 다시 볼 수 있어요.', 403);
  game.run('INSERT OR IGNORE INTO edition_recall(player_id,card_id,day) VALUES(?,?,?)', id, cardId, serviceDay(game.now()));
  return { ok: true };
}
