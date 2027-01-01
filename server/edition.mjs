import { createHash, randomUUID } from 'node:crypto';
import { GameError } from './game.mjs';
import { serviceDay } from './content.mjs';
import { EDITION_CATEGORIES, categoryOf } from './edition-categories.mjs';
import { cardMetadata } from './exploration-bank.mjs';
import { encounterCard } from './encounter-visibility.mjs';
import { recordScopeFor } from './record-scope.mjs';

// 창업자 결정(2026-12-09): 새 화면(edition)에는 목숨도, 10분 기다림도 없어요.
export const EDITION_RULES = Object.freeze({
  roundSize: 3,
  maxRounds: 2, // 베타: 오늘의 한 장 + 3문제 두 판 = 하루 최대 7문제
  setSize: 6,
  recallGaps: [3, 4, 23], // 잊기 전에 다시: 얻고 3일, 그 뒤 4일(7일째), 그 뒤 23일(30일째 무렵). 세 번 떠올리면 끝
  recentCards: 6,
  mendReviewCards: 3, // 끊긴 연속 기록을 되살릴 때 복습할 카드 수(한 달에 한 번)
  solvedRateMinPlayers: 10,
  milestones: [10, 50, 100, 300], // 범주 도감 목표(겉모습만, 포인트 없음) // 이보다 적게 풀린 문제는 비율을 숨겨요(몇 명만으로 단정하지 않게)
});
export const isEditionMode = (mode) => typeof mode === 'string' && mode.startsWith('edition-');

const TIER_ORDER = ['bronze', 'silver', 'gold'];
const TERMINAL = ['won', 'lost', 'revealed']; // 끝난 문제의 상태들
const TERMINAL_SQL = TERMINAL.map((p) => `'${p}'`).join(',');
const fail = (code, message, status = 409) => {
  throw new GameError(code, message, status);
};
const hashOf = (...parts) => createHash('sha256').update(parts.join('|')).digest().readUInt32BE(0);
// 같은 사람·같은 날(·같은 salt)이면 항상 같은 카드를 골라요. 그래서 미리 보기와 실제 다음 문제가 일치해요.
const pick = (pool, ...seed) =>
  pool.length ? [...pool].sort((a, b) => a.id.localeCompare(b.id))[hashOf(...seed) % pool.length] : null;
const meaningOf = (card) => card.learning?.oneLine ?? card.summary ?? null; // 카드의 한 줄 뜻
export const firstSentence = (prompt) => (String(prompt).match(/^.*?[.?!](?=\s|$)/s)?.[0] ?? String(prompt)).trim();

export const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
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
  CREATE INDEX IF NOT EXISTS explore_encounters_by_card_player ON explore_encounters(card_id,player_id,created_at);
  CREATE TABLE IF NOT EXISTS edition_mends(
    player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, made_on TEXT NOT NULL, PRIMARY KEY(player_id,day)
  );
  CREATE TABLE IF NOT EXISTS edition_pref_log(
    player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, categories TEXT NOT NULL, PRIMARY KEY(player_id,day)
  );
  CREATE TABLE IF NOT EXISTS edition_prefs(
    player_id TEXT PRIMARY KEY REFERENCES players(id), categories TEXT NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS edition_level_log(
    player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, tier TEXT NOT NULL,
    PRIMARY KEY(player_id,day)
  );
  CREATE TABLE IF NOT EXISTS edition_recall(
    player_id TEXT NOT NULL REFERENCES players(id), card_id TEXT NOT NULL, day TEXT NOT NULL,
    PRIMARY KEY(player_id,card_id,day)
  );`);
}

// 문제 하나가 끝났는지(맞힘·틀림·해설 확인) 확인해요. encounterId가 없으면 아직 시작 전이에요.
const isDone = (game, encounterId) => Boolean(encounterId) && TERMINAL.includes(game.one('SELECT phase FROM explore_encounters WHERE id=?', encounterId)?.phase);

const questionOf = (game, card) => game.explorationCatalog.byId.get(card.id) ?? card;

// 새 화면은 범주에 든 카드만 써요. 화면에 보내는 regionId도 범주 id예요(옛 카드는 원래 지역 그대로).
const shownCards = new WeakMap();
const editionCards = (game) => {
  const catalog = game.explorationCatalog;
  if (!shownCards.has(catalog)) shownCards.set(catalog, catalog.active.filter(categoryOf));
  return shownCards.get(catalog);
};
const groupOf = (card) => categoryOf(card) ?? card.regionId;
const CATEGORY_IDS = EDITION_CATEGORIES.map((c) => c.id);

// ---- 카드 풀(새 카드 / 놓친 카드) ---------------------------------------------------------

function pools(game, id) {
  const { owned, seen } = game.discoverySets(id);
  const active = editionCards(game);
  const fresh = active.filter((c) => !owned.has(c.id) && !seen.has(c.id));
  // 놓친 카드: 만난 적 있고, 얻지 못했고, 지금 열려 있지 않은 것. 기다림이 없으니 다시 나와요.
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

// 이 문제를 처음 만났을 때 첫 답으로 맞힌 사람의 비율(%). 사람마다 첫 만남 하나만 세요.
// card_id 색인(explore_encounters_by_card_player)으로 그 카드의 줄만 읽어요.
export const rateOf = ({ n, ok }) => (n >= EDITION_RULES.solvedRateMinPlayers ? Math.round((100 * ok) / n) : null);
export function solvedRate(game, cardId) {
  if (game.sharedRate) return game.sharedRate(cardId); // 호스팅: 사람마다 저장소가 달라서 모두의 합계는 밖에서 가져와요.
  const row = game.one(
    `SELECT COUNT(*) AS n, SUM(phase='won' AND answers_json NOT LIKE '%,%') AS ok FROM explore_encounters e
     WHERE card_id=? AND phase IN (${TERMINAL_SQL}) AND created_at=(SELECT MIN(created_at) FROM explore_encounters x
       WHERE x.player_id=e.player_id AND x.card_id=e.card_id AND x.phase IN (${TERMINAL_SQL}))`,
    cardId,
  );
  return rateOf(row);
}

// 방금 얻은 카드로 그 범주의 모은 수가 목표(10·50·100·300)에 닿았으면 { category, count }.
export function categoryMilestone(game, id, question) {
  const category = categoryOf(question);
  if (!category) return null;
  const count = game
    .all('SELECT card_id FROM explore_cards WHERE player_id=?', id)
    .filter((r) => categoryOf(game.explorationCatalog.byId.get(r.card_id)) === category).length;
  return EDITION_RULES.milestones.includes(count) ? { category, count } : null;
}

// 내일 오늘의 한 장이 나올 분야. 카드 이름·등급은 알려 주지 않아요.
export function tomorrowOf(game, id, day, p = pools(game, id)) {
  const r = dailyCategory(game, id, dayString(dayNumber(day) + 1), p);
  return r ? { regionId: r } : null;
}

// 관심 분야(비어 있으면 전체). 고른 분야에 남은 카드가 없으면 전체에서 골라요.
const parseFavorites = (row) => (row ? JSON.parse(row.categories).filter((c) => CATEGORY_IDS.includes(c)) : []);
export function favoritesOf(game, id) {
  return parseFavorites(game.one('SELECT categories FROM edition_prefs WHERE player_id=?', id));
}

export function setFavorites(game, id, categories) {
  game.player(id);
  if (!Array.isArray(categories) || categories.length > CATEGORY_IDS.length || new Set(categories).size !== categories.length || !categories.every((c) => CATEGORY_IDS.includes(c)))
    fail('INVALID_CATEGORIES', '분야를 다시 골라 주세요.', 400);
  const favorites = CATEGORY_IDS.filter((c) => categories.includes(c));
  game.run(
    'INSERT INTO edition_prefs(player_id,categories,updated_at) VALUES(?,?,?) ON CONFLICT(player_id) DO UPDATE SET categories=excluded.categories,updated_at=excluded.updated_at',
    id,
    JSON.stringify(favorites),
    game.now(),
  );
  // 날짜별로도 남겨요: 오늘의 한 장은 그날이 시작될 때의 관심 분야로 정해져서, 바꿔도 오늘 문제는 그대로예요.
  game.run(
    'INSERT INTO edition_pref_log(player_id,day,categories) VALUES(?,?,?) ON CONFLICT(player_id,day) DO UPDATE SET categories=excluded.categories',
    id,
    serviceDay(game.now()),
    JSON.stringify(favorites),
  );
  return { favorites };
}

// `day`의 오늘의 한 장에 쓰는 관심 분야. 그날 바꾼 값은 다음 날부터 적용해요(같은 날 다시 뽑기 방지).
// 아직 문제를 하나도 만나지 않은 새 사용자(튜토리얼에서 고른 경우)만 바로 적용해요.
function favoritesOn(game, id, day) {
  const logged = game.one('SELECT categories FROM edition_pref_log WHERE player_id=? AND day<? ORDER BY day DESC LIMIT 1', id, day);
  if (logged) return parseFavorites(logged);
  const current = game.one('SELECT categories,updated_at FROM edition_prefs WHERE player_id=?', id);
  if (!current || serviceDay(current.updated_at) < day) return parseFavorites(current);
  return game.one('SELECT 1 FROM explore_encounters WHERE player_id=? LIMIT 1', id) ? [] : parseFavorites(current);
}

// 시작 수준: 스스로 고른 등급부터 오늘의 한 장을 내요. 관심 분야처럼 바꾸면 다음 날부터 적용돼요
// (아직 아무 문제도 안 푼 새 사용자는 바로).
export function setLevel(game, id, tier) {
  game.player(id);
  if (!TIER_ORDER.includes(tier)) fail('INVALID_LEVEL', '수준을 다시 골라 주세요.', 400);
  game.run(
    'INSERT INTO edition_level_log(player_id,day,tier) VALUES(?,?,?) ON CONFLICT(player_id,day) DO UPDATE SET tier=excluded.tier',
    id,
    serviceDay(game.now()),
    tier,
  );
  return { level: tier };
}

export const levelOf = (game, id) =>
  game.one('SELECT tier FROM edition_level_log WHERE player_id=? ORDER BY day DESC LIMIT 1', id)?.tier ?? TIER_ORDER[0];

function levelOn(game, id, day) {
  const before = game.one('SELECT tier FROM edition_level_log WHERE player_id=? AND day<? ORDER BY day DESC LIMIT 1', id, day);
  if (before) return before.tier;
  const now = game.one('SELECT tier FROM edition_level_log WHERE player_id=? AND day=?', id, day);
  return now && !game.one('SELECT 1 FROM explore_encounters WHERE player_id=? LIMIT 1', id) ? now.tier : TIER_ORDER[0];
}

const preferred = (favorites, sectors) => {
  const fav = favorites.filter((c) => sectors.includes(c));
  return fav.length ? fav : sectors;
};

// 오늘의 한 장은 날마다 분야를 하나 정하고(관심 분야 우선) 그 안에서 가장 쉬운 새 카드를 골라요.
// 분야가 먼저 정해지니 내일 올 분야를 미리 알려 줄 수 있어요.
function dailyCategory(game, id, day, { fresh, missed }) {
  const open = CATEGORY_IDS.filter((r) => fresh.some((c) => groupOf(c) === r));
  const sectors = open.length ? open : CATEGORY_IDS.filter((r) => missed.some((c) => groupOf(c) === r));
  if (!sectors.length) return null;
  const choices = preferred(favoritesOn(game, id, day), sectors);
  return choices[hashOf(id, day, 'daily-category') % choices.length];
}

function pickDaily(game, id, day) {
  const p = pools(game, id);
  const sector = dailyCategory(game, id, day, p);
  const inSector = (c) => groupOf(c) === sector;
  const from = TIER_ORDER.indexOf(levelOn(game, id, day));
  const atLevel = (c) => TIER_ORDER.indexOf(c.difficulty) >= from;
  return (
    (from > 0 ? pick(lowestTier(p.fresh.filter((c) => inSector(c) && atLevel(c))), id, day, 'daily') : null) ??
    pick(lowestTier(p.fresh.filter(inSector)), id, day, 'daily') ??
    pick(lowestTier(p.missed.filter(inSector)), id, day, 'daily-missed') ??
    pick(lowestTier(p.fresh), id, day, 'daily') ??
    pick(lowestTier(p.missed), id, day, 'daily-missed')
  );
}

// 한 판(3문제): 1번 브론즈, 2번 실버, 3번 골드를 한 분야(또는 돌아가며 여러 분야)의 새 카드에서 뽑아요.
// 예전에 놓친 카드는 마지막 칸에 최대 1장만 넣어서, 놓친 카드도 다시 얻을 수 있게 해요.
function planRound(game, id, regionId, day, salt = '', missedOnly = false) {
  const { fresh, missed } = pools(game, id);
  // 놓친 카드만 다시: 쉬운 등급부터 최대 3장. 맞히면 그때 카드를 얻어요.
  if (missedOnly) {
    const left = [...missed];
    const items = [];
    while (items.length < EDITION_RULES.roundSize && left.length) {
      const card = pick(lowestTier(left), id, day, 'missed-only', items.length, salt);
      items.push(card);
      left.splice(left.indexOf(card), 1);
    }
    return items;
  }
  const sectors = regionId ? [regionId] : preferred(favoritesOf(game, id), CATEGORY_IDS.filter((r) => fresh.some((c) => groupOf(c) === r) || missed.some((c) => groupOf(c) === r)));
  if (!sectors.length) return [];
  const start = regionId ? 0 : hashOf(id, day, 'round', salt) % sectors.length;
  const taken = new Set();
  const items = [];
  for (let slot = 0; slot < EDITION_RULES.roundSize; slot += 1) {
    const sector = sectors[(start + slot) % sectors.length];
    const inSector = (c) => groupOf(c) === sector && !taken.has(c.id);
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

// ---- 문제(만남) 열기 ----------------------------------------------------------------------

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
    if (!items.every((it) => isDone(game, it.encounter_id))) return { ...r, items };
  }
  return null;
}

function dailyDone(game, id, day) {
  const e = game.dailyEncounter(id, day);
  return Boolean(e && TERMINAL.includes(e.phase));
}

const roundView = (game, round) => {
  const items = roundItems(game, round.id);
  const position = items.filter((it) => isDone(game, it.encounter_id)).length;
  const next = items.find((it) => !isDone(game, it.encounter_id));
  const nextCard = next && !next.encounter_id ? game.explorationCatalog.byId.get(next.card_id) : null;
  return {
    id: round.id,
    total: items.length,
    position,
    finished: position === items.length,
    // 다음 문제는 첫 문장만 보여줘요. 제목·정답·번호는 숨겨요.
    peek: nextCard ? { regionId: groupOf(nextCard), difficulty: nextCard.difficulty, line: firstSentence(nextCard.prompt) } : null,
    results: items.map((it) => (isDone(game, it.encounter_id) ? { cardId: it.card_id, phase: game.one('SELECT phase FROM explore_encounters WHERE id=?', it.encounter_id).phase } : null)),
  };
};

export function openRound(game, id, regionId = null, { missed = false } = {}) {
  return game.transaction(() => {
    game.player(id);
    if (regionId !== null && !CATEGORY_IDS.includes(regionId))
      fail('INVALID_REGION', '분야를 골라 주세요.', 400);
    const day = serviceDay(game.now());
    const existing = activeRound(game, id);
    if (existing) return { round: roundView(game, existing) };
    if (!dailyDone(game, id, day)) fail('DAILY_FIRST', '오늘의 한 장을 먼저 마쳐 주세요.');
    if (game.currentEncounter(id)) fail('ACTIVE_ENCOUNTER', '진행 중인 문제를 먼저 마쳐 주세요.');
    if (roundsToday(game, id, day) >= EDITION_RULES.maxRounds)
      fail('ROUND_LIMIT', '오늘은 여기까지예요. 내일 새 이야기가 와요.');
    const plan = planRound(game, id, missed ? null : regionId, day, String(roundsToday(game, id, day)), missed);
    if (!plan.length) fail(missed ? 'NO_MISSED' : 'NO_DISCOVERY', missed ? '다시 풀 놓친 카드가 없어요.' : '이 분야의 이야기를 모두 만났어요.');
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
    // 옛 화면으로 나가서 'abandoned'가 된 문제는 다시 내줘요. 안 그러면 판이 영영 막혀요.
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
    if (prior.some((it) => !isDone(game, it.encounter_id)))
      fail('FINISH_FIRST', '앞 문제를 먼저 마쳐 주세요.');
    const card = game.explorationCatalog.byId.get(next.card_id);
    const made = game.makeEncounter(id, card, 'edition-round');
    game.run('UPDATE edition_round_items SET encounter_id=? WHERE round_id=? AND idx=?', made.id, roundId, next.idx);
    return { encounter: made, round: roundView(game, round) };
  });
}

// ---- 오늘 화면 ----------------------------------------------------------------------------

const sets = (game, regionId) =>
  editionCards(game)
    .filter((c) => groupOf(c) === regionId)
    .sort((a, b) => a.number - b.number)
    .reduce((acc, c, i) => {
      (acc[Math.floor(i / EDITION_RULES.setSize)] ??= []).push(c);
      return acc;
    }, []);

export function editionHome(game, id) {
  game.player(id);
  const day = serviceDay(game.now());
  const allPools = pools(game, id);
  const { owned, fresh } = allPools;
  const dayEncounter = game.dailyEncounter(id, day);
  const doneDaily = dayEncounter && TERMINAL.includes(dayEncounter.phase);
  let daily;
  if (!dayEncounter || dayEncounter.phase === 'abandoned') {
    const card = dayEncounter ? questionOf(game, JSON.parse(dayEncounter.question_json)) : pickDaily(game, id, day);
    daily = card
      ? { state: 'new', regionId: groupOf(card), difficulty: card.difficulty, headline: firstSentence(card.prompt) }
      : { state: 'none' };
  } else if (doneDaily) {
    const q = JSON.parse(dayEncounter.question_json);
    const known = game.explorationCatalog.byId.get(dayEncounter.card_id);
    daily = {
      state: 'done',
      encounterId: dayEncounter.id,
      phase: dayEncounter.phase,
      regionId: groupOf(q),
      difficulty: q.difficulty,
      ...(dayEncounter.phase === 'won' ? { card: encounterCard(q, dayEncounter) } : {}),
      // 문제가 끝나고 해설도 봤으니, 말과 뜻을 다시 보여줘도 돼요.
      ...(known ? { title: known.title, meaning: meaningOf(known) } : {}),
    };
  } else {
    const q = JSON.parse(dayEncounter.question_json);
    daily = {
      state: 'open',
      encounterId: dayEncounter.id,
      regionId: groupOf(q),
      difficulty: q.difficulty,
      headline: firstSentence(q.prompt),
    };
  }
  const active = activeRound(game, id);
  const used = roundsToday(game, id, day);
  const canRound = Boolean(doneDaily) && !active && !game.currentEncounter(id) && used < EDITION_RULES.maxRounds;
  const randomFirst = canRound ? planRound(game, id, null, day, String(used))[0] : null;
  const sectorsView = EDITION_CATEGORIES.map((r) => {
    const all = editionCards(game).filter((c) => groupOf(c) === r.id);
    const plan = canRound ? planRound(game, id, r.id, day, String(used)) : [];
    const first = plan[0];
    return {
      regionId: r.id,
      name: r.topic,
      total: all.length,
      owned: all.filter((c) => owned.has(c.id)).length,
      available: canRound && Boolean(first),
      peek: first ? firstSentence(first.prompt) : null,
      exhausted: !all.some((c) => fresh.some((f) => f.id === c.id)),
    };
  });
  const shown = new Set(editionCards(game).map((c) => c.id));
  const recent = [...owned.values()]
    .filter((row) => shown.has(row.card_id))
    .sort((a, b) => b.acquired_at - a.acquired_at)
    .slice(0, EDITION_RULES.recentCards)
    .map((row) => ({ ...cardMetadata(game.explorationCatalog.byId.get(row.card_id) ?? { id: row.card_id }), acquiredAt: row.acquired_at }));
  const monday = weekMonday(day);
  const weekDays = Array.from({ length: 7 }, (_, i) => dayString(dayNumber(monday) + i));
  const doneDays = new Set(
    game.all(`SELECT DISTINCT day FROM explore_encounters WHERE player_id=? AND phase IN (${TERMINAL_SQL}) AND day>=? AND day<=?`, id, monday, weekDays[6]).map((r) => r.day),
  );
  const near = EDITION_CATEGORIES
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
    missed: allPools.missed.length, // 놓친 카드 수만(이름·번호는 숨겨요)
    rounds: {
      used,
      max: EDITION_RULES.maxRounds,
      size: EDITION_RULES.roundSize,
      open: canRound && Boolean(randomFirst), // 만날 이야기가 남지 않았으면 '아무 분야나'도 열지 않아요
      active: active ? roundView(game, active) : null,
      randomPeek: randomFirst ? { regionId: groupOf(randomFirst), line: firstSentence(randomFirst.prompt) } : null,
    },
    sectors: sectorsView,
    shelf: { owned: [...shown].filter((cardId) => owned.has(cardId)).length, total: shown.size, recent },
    week: weekDays.map((d) => ({ day: d, done: doneDays.has(d), today: d === day, sunday: d === weekDays[6] })),
    streak: streakOf(game, id, day),
    weekly: weeklySummary(game, id, day),
    nearSet: near ? { regionId: near.regionId, setNo: near.setNo, have: near.have, total: near.cards.length, cards: near.cards.map((c) => (owned.has(c.id) ? { id: c.id, title: c.title } : null)) } : null,
    recall: recallCandidate(game, id, day),
    favorites: favoritesOf(game, id),
    level: levelOf(game, id),
    // 오늘 몫을 끝낸 뒤에만 내일 올 분야를 알려 줘요. 카드 이름·등급은 숨겨요.
    tomorrow: doneDaily ? tomorrowOf(game, id, day, allPools) : null,
  };
}

// 한국 날짜 기준으로 하루 이상 문제를 끝낸 날이 며칠 이어졌는지 세요. 오늘 아직 안 했어도
// 어제까지의 기록은 안 끊겨요. 벌칙은 없고 숫자만 있어요.
// 주(월~일)마다 하루는 빠져도 기록이 이어져요(쉬는 날). 쉬는 날과 되살린 날은 날수에 더하지 않아요.
// 되살리기: 어제가 끊겼으면 카드 몇 장을 복습하고 어제를 이어 붙여요. 한 달에 한 번, 포인트는 없어요.
export function streakOf(game, id, day) {
  const days = new Set(
    game.all(`SELECT DISTINCT day FROM explore_encounters WHERE player_id=? AND phase IN (${TERMINAL_SQL}) AND day<=?`, id, day).map((r) => r.day),
  );
  const mended = new Set(game.all('SELECT day FROM edition_mends WHERE player_id=?', id).map((r) => r.day));
  const yesterday = dayString(dayNumber(day) - 1);
  // end에서 거꾸로 세요. 빠진 날은 그 주에 처음이고 바로 앞날이 이어져 있으면 쉬는 날로 넘겨요.
  const back = (end, extra = null) => {
    let n = 0;
    const rested = new Set();
    const covered = (s) => days.has(s) || mended.has(s) || s === extra;
    for (let d = dayNumber(end); ; d -= 1) {
      const s = dayString(d);
      if (days.has(s)) n++;
      else if (mended.has(s) || s === extra) continue;
      else if (!rested.has(weekMonday(s)) && covered(dayString(d - 1))) rested.add(weekMonday(s));
      else break;
    }
    return { n, rested };
  };
  const end = days.has(day) ? day : yesterday;
  const now = back(end);
  let best = now.n;
  for (const d of days) if (!days.has(dayString(dayNumber(d) + 1))) best = Math.max(best, back(d).n);
  const usedThisMonth = game.one('SELECT 1 FROM edition_mends WHERE player_id=? AND substr(made_on,1,7)=? LIMIT 1', id, day.slice(0, 7));
  const restore = days.has(yesterday) || mended.has(yesterday) || usedThisMonth ? 0 : back(end, yesterday).n;
  const canMend = restore > now.n && pools(game, id).owned.size >= EDITION_RULES.mendReviewCards;
  return {
    current: now.n,
    best,
    todayDone: days.has(day),
    restUsed: now.rested.has(weekMonday(day)),
    mend: canMend ? { restores: restore, cards: EDITION_RULES.mendReviewCards } : null,
  };
}

export function mendStreak(game, id) {
  game.player(id);
  const day = serviceDay(game.now());
  if (!streakOf(game, id, day).mend) fail('CANNOT_MEND', '지금은 되살릴 기록이 없어요.');
  game.run('INSERT INTO edition_mends(player_id,day,made_on) VALUES(?,?,?)', id, dayString(dayNumber(day) - 1), day);
  return { streak: streakOf(game, id, day) };
}

// ---- 모음(주인에게만 보여요. 못 얻은 카드의 이름은 절대 안 보내요) ------------------------

export function editionShelf(game, id) {
  game.player(id);
  const { owned } = pools(game, id);
  return {
    cards: editionCards(game)
      .map((c) => {
        const own = owned.get(c.id);
        // 못 얻은 카드는 분야·등급·순서만 내려보내요. id, 번호, 이름은 숨겨요.
        const base = { regionId: groupOf(c), difficulty: c.difficulty, owned: Boolean(own), n: c.number };
        return own ? { ...base, id: c.id, number: c.number, title: c.title, meaning: meaningOf(c), acquiredAt: own.acquired_at, assisted: Boolean(own.assisted) } : base;
      })
      .sort((a, b) => a.regionId.localeCompare(b.regionId) || a.n - b.n)
      .map(({ n, ...card }, i, all) => ({ ...card, order: all.slice(0, i).filter((x) => x.regionId === card.regionId).length })),
    setSize: EDITION_RULES.setSize,
  };
}

// ---- 주간판 -------------------------------------------------------------------------------

function weekEntries(game, id, monday) {
  const end = dayString(dayNumber(monday) + 6);
  const rows = game.all(
    `SELECT * FROM explore_encounters WHERE player_id=? AND phase IN (${TERMINAL_SQL}) AND day>=? AND day<=? ORDER BY created_at,rowid`,
    id,
    monday,
    end,
  );
  const first = new Map();
  // 카드마다 처음 만난 기록을 쓰되, 나중에 맞혔으면 그걸로 바꿔요. 얻은 카드가 '해설만 봤어요'로 보이면 안 되니까요.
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
  if (base.status !== 'published') return base; // 미리 보기는 개수만, 말은 안 보여줘요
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
        meaning: meaningOf(q),
        example: q.learning?.example ?? null,
      };
    }),
  };
}

// ---- 기억나요? ----------------------------------------------------------------------------

// 카드마다 떠올린 횟수(k)와 마지막 날을 보고, 앞 날짜에서 recallGaps[k]일이 지나면 다시 보여 줘요.
function recallCandidate(game, id, day) {
  const today = dayNumber(day);
  const history = new Map(
    game.all('SELECT card_id, COUNT(*) AS n, MAX(day) AS last FROM edition_recall WHERE player_id=? GROUP BY card_id', id)
      .map((r) => [r.card_id, r]),
  );
  const gaps = EDITION_RULES.recallGaps;
  const due = [...game.discoverySets(id).owned.values()].filter((row) => {
    const h = history.get(row.card_id);
    const k = h?.n ?? 0;
    return k < gaps.length && dayNumber(h ? h.last : serviceDay(row.acquired_at)) + gaps[k] <= today;
  });
  const byId = new Map(due.map((row) => [row.card_id, row]));
  const cards = due.map((row) => game.explorationCatalog.byId.get(row.card_id)).filter((card) => card && categoryOf(card));
  const card = pick(cards, id, day, 'recall');
  if (!card) return null;
  const ago = today - dayNumber(serviceDay(byId.get(card.id).acquired_at));
  return { ...cardMetadata(card), regionId: groupOf(card), meaning: meaningOf(card), due: `${ago}일 전에 모은 말` };
}

export function markRecall(game, id, cardId) {
  game.player(id);
  if (typeof cardId !== 'string' || !game.ownedCard(id, cardId)) fail('CARD_NOT_OWNED', '모은 카드만 다시 볼 수 있어요.', 403);
  game.run('INSERT OR IGNORE INTO edition_recall(player_id,card_id,day) VALUES(?,?,?)', id, cardId, serviceDay(game.now()));
  return { ok: true };
}
