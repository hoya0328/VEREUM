import { randomUUID, randomInt } from 'node:crypto';
import { recordScopeFor } from './record-scope.mjs';
import { knowledgeConnections } from './knowledge-connections.mjs';
import { knowledgeNotebook } from './knowledge-notebook.mjs';
import { Game, GameError } from './game.mjs';
import { regions, regionById, serviceDay } from './content.mjs';
import { difficulties } from './question-bank.mjs';
import { cardMetadata, EXPLORE_RULES as RULES, EXPLORE_VERSION } from './exploration-bank.mjs';
import { defaultExplorationCatalog } from './exploration-catalog.mjs';
import { encounterCard, concealsCardIdentity } from './encounter-visibility.mjs';
import { levelProgress } from './progression.mjs';
import {
  installPersonalLibrary,
  personalCards,
  cardJournal,
  updateCardJournal,
} from './personal-library.mjs';
import { personalSummary } from './personal-summary.mjs';
import {
  knowledgeTrails,
  installTrailPreferences,
  trailPreference,
  selectTrailPreference,
} from './knowledge-trails.mjs';
import {
  installRecordRecovery,
  recoveryStatus,
  issueRecoveryKey,
  recoverRecords,
  acceptRecoveryClaim,
} from './record-recovery.mjs';
import { accountSession, accountStatus, installAccounts } from './accounts.mjs';
import { installContentFeedback, submitContentFeedback } from './content-feedback.mjs';
import {
  installEdition,
  isEditionMode,
  openEditionDaily,
  openRound,
  roundStatus,
  nextInRound,
  editionHome,
  setFavorites,
  mendStreak,
  solvedRate,
  tomorrowOf,
  categoryMilestone,
  setLevel,
  levelOf,
  favoritesOf,
  editionShelf,
  editionWeek,
  markRecall,
} from './edition.mjs';

const fail = (code, message, status = 409) => {
  throw new GameError(code, message, status);
};
const activePhase = (phase) => phase === 'question' || phase === 'hint';
const terminalPhase = (phase) => ['won', 'lost', 'revealed'].includes(phase);

// Additive v3 game layer. v1/v2 records and in-flight sessions stay readable through Game.
export class ExplorationGame extends Game {
  constructor(
    path = ':memory:',
    now = Date.now,
    draw = randomInt,
    catalog = defaultExplorationCatalog,
  ) {
    super(path, now, draw, { maxVersion: 3 });
    this.explorationCatalog = catalog;
    try {
      this.transaction(() => {
        this.db.exec(
          [
            "CREATE TABLE IF NOT EXISTS explore_settings(player_id TEXT PRIMARY KEY REFERENCES players(id), difficulty TEXT NOT NULL DEFAULT 'bronze')",
            'CREATE TABLE IF NOT EXISTS explore_lives(player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, spent INTEGER NOT NULL DEFAULT 0 CHECK(spent>=0 AND spent<=3), PRIMARY KEY(player_id,day))',
            'CREATE TABLE IF NOT EXISTS explore_losses(player_id TEXT NOT NULL REFERENCES players(id), card_id TEXT NOT NULL, day TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(player_id,card_id,day))',
            'CREATE TABLE IF NOT EXISTS explore_cards(player_id TEXT NOT NULL REFERENCES players(id), card_id TEXT NOT NULL, acquired_at INTEGER NOT NULL, assisted INTEGER NOT NULL, PRIMARY KEY(player_id,card_id))',
            "CREATE TABLE IF NOT EXISTS explore_encounters(id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id), card_id TEXT NOT NULL, region_id TEXT NOT NULL, mode TEXT NOT NULL, day TEXT NOT NULL, phase TEXT NOT NULL DEFAULT 'question', question_json TEXT NOT NULL, answers_json TEXT NOT NULL DEFAULT '[]', charged_day TEXT, created_at INTEGER NOT NULL, finished_at INTEGER, acknowledged_at INTEGER, retry_at INTEGER, reward_json TEXT)",
            "CREATE UNIQUE INDEX IF NOT EXISTS one_explore_active ON explore_encounters(player_id) WHERE phase IN ('question','hint')",
            'CREATE INDEX IF NOT EXISTS explore_encounters_by_card ON explore_encounters(player_id,card_id,created_at)',
            'CREATE TABLE IF NOT EXISTS explore_daily(player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, encounter_id TEXT NOT NULL REFERENCES explore_encounters(id), PRIMARY KEY(player_id,day))',
          ].join(';') + ';',
        );
        installPersonalLibrary(this);
        installRecordRecovery(this);
        installContentFeedback(this);
        installTrailPreferences(this);
        installEdition(this);
        installAccounts(this);
        this.db.exec('PRAGMA user_version=3');
      });
    } catch (error) {
      this.close();
      throw error;
    }
  }
  identify(token, options = {}) {
    const existing = super.identify(token, { create: false }) ?? accountSession(this, token);
    if (existing) return existing;
    return (
      acceptRecoveryClaim(this, token) ?? (options.create === false ? null : super.identify(token, options))
    );
  }
  lives(id) {
    const day = serviceDay(this.now());
    const spent =
      this.one('SELECT spent FROM explore_lives WHERE player_id=? AND day=?', id, day)?.spent ?? 0;
    return { granted: RULES.lives, spent, available: RULES.lives - spent, day };
  }
  settings(id) {
    return {
      difficulty:
        this.one('SELECT difficulty FROM explore_settings WHERE player_id=?', id)?.difficulty ??
        'bronze',
    };
  }
  configure(id, difficulty) {
    this.player(id);
    if (!difficulties.some((d) => d.id === difficulty))
      fail('INVALID_DIFFICULTY', '브론즈·실버·골드 중 골라주세요.', 400);
    this.run(
      'INSERT INTO explore_settings(player_id,difficulty) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET difficulty=excluded.difficulty',
      id,
      difficulty,
    );
    return this.explorationState(id);
  }
  ownedCard(id, cardId) {
    return this.one('SELECT * FROM explore_cards WHERE player_id=? AND card_id=?', id, cardId);
  }
  currentEncounter(id) {
    return this.one(
      "SELECT * FROM explore_encounters WHERE player_id=? AND phase IN ('question','hint')",
      id,
    );
  }
  encounter(id, eid) {
    return (
      this.one('SELECT * FROM explore_encounters WHERE id=? AND player_id=?', eid, id) ??
      fail('NOT_FOUND', '이 발견 기록을 찾을 수 없어요.', 404)
    );
  }
  lastEncounter(id, cardId) {
    return this.one(
      'SELECT * FROM explore_encounters WHERE player_id=? AND card_id=? ORDER BY created_at DESC,rowid DESC LIMIT 1',
      id,
      cardId,
    );
  }
  dailyEncounter(id, day = serviceDay(this.now())) {
    const assigned = this.one(
      'SELECT e.* FROM explore_daily d JOIN explore_encounters e ON e.id=d.encounter_id WHERE d.player_id=? AND d.day=?',
      id,
      day,
    );
    if (!assigned) return null;
    // Solving is independent from acknowledging a result. Include recoveries already
    // finished through another route, without rewriting attempts or reward records.
    return (
      this.one(
        "SELECT * FROM explore_encounters WHERE player_id=? AND card_id=? AND day=? AND phase IN ('won','lost','revealed') ORDER BY created_at DESC,rowid DESC LIMIT 1",
        id,
        assigned.card_id,
        day,
      ) ?? assigned
    );
  }
  discoverySets(id) {
    return {
      owned: new Map(
        this.all('SELECT * FROM explore_cards WHERE player_id=?', id).map((row) => [
          row.card_id,
          row,
        ]),
      ),
      seen: new Set(
        this.all('SELECT DISTINCT card_id FROM explore_encounters WHERE player_id=?', id).map(
          (row) => row.card_id,
        ),
      ),
    };
  }
  freshPool(id, regionId, difficulty, known = this.discoverySets(id)) {
    return this.explorationCatalog.active.filter(
      (c) =>
        (!regionId || c.regionId === regionId) &&
        c.difficulty === difficulty &&
        !known.owned.has(c.id) &&
        !known.seen.has(c.id),
    );
  }
  recoveryList(id, known = this.discoverySets(id)) {
    const latest = new Map();
    for (const row of this.all(
      'SELECT id,card_id,phase,retry_at FROM explore_encounters WHERE player_id=? ORDER BY created_at DESC,rowid DESC',
      id,
    ))
      if (!latest.has(row.card_id)) latest.set(row.card_id, row);
    return [...latest.values()]
      .flatMap((last) => {
        if (known.owned.has(last.card_id) || activePhase(last.phase)) return [];
        const card =
          this.explorationCatalog.byId.get(last.card_id) ??
          JSON.parse(this.encounter(id, last.id).question_json);
        return [
          {
            ...encounterCard(card, last),
            retryAt: last.retry_at ?? 0,
            ready: !last.retry_at || last.retry_at <= this.now(),
            reason: last.phase === 'abandoned' ? 'unfinished' : 'missed',
            ...(this.explorationCatalog.activeIds.has(last.card_id) ? {} : { archived: true }),
          },
        ];
      })
      .sort((a, b) => a.retryAt - b.retryAt);
  }
  explorationState(id) {
    // Legacy API shape remains unchanged for old records and regression tests.
    const legacy = super.state(id);
    const known = this.discoverySets(id);
    const library = personalCards(this, id);
    const presentCard = (c) => {
      const own = known.owned.get(c.id);
      return {
        ...cardMetadata(c),
        owned: Boolean(own),
        acquiredAt: own?.acquired_at ?? null,
        assisted: own ? Boolean(own.assisted) : null,
        saved: Boolean(own && library.get(c.id)?.saved),
        noted: Boolean(own && library.get(c.id)?.note?.trim()),
        ...(own
          ? {
              summary: c.learning?.oneLine ?? c.summary ?? '',
              searchText: [
                c.learning?.oneLine,
                c.learning?.why,
                c.learning?.example,
                c.learning?.limit,
                library.get(c.id)?.note,
              ]
                .filter(Boolean)
                .join(' '),
            }
          : {}),
      };
    };
    const collection = this.explorationCatalog.active.map(presentCard);
    const archiveCards = this.explorationCatalog.archived
      .filter((c) => known.owned.has(c.id))
      .map(presentCard);
    const current = this.currentEncounter(id);
    const dayEncounter = this.dailyEncounter(id);
    const dailyQuestion = dayEncounter ? JSON.parse(dayEncounter.question_json) : null;
    const dailyCard = dayEncounter ? encounterCard(dailyQuestion, dayEncounter) : null;
    return {
      version: EXPLORE_VERSION,
      recordScope: recordScopeFor(id),
      serverTime: this.now(),
      rules: RULES,
      trails: knowledgeTrails(this, id, known),
      trailPreference: trailPreference(this, id),
      difficulties,
      player: legacy.player,
      growth: levelProgress(legacy.player.xp),
      personal: personalSummary(this, id),
      recordSafety: recoveryStatus(this, id),
      catalog: legacy.catalog,
      settings: this.settings(id),
      lives: this.lives(id),
      collection,
      cards: [...collection.filter((c) => c.owned), ...archiveCards].map(
        ({ searchText, summary, ...metadata }) => metadata,
      ),
      archiveCards,
      contentEdition: this.explorationCatalog.edition,
      legacyCards: legacy.cards,
      legacyState: legacy,
      legacyActive: legacy.activeSession,
      regions: regions.map((r) => ({
        ...r,
        total: collection.filter((c) => c.regionId === r.id).length,
        owned: collection.filter((c) => c.regionId === r.id && c.owned).length,
        grades: difficulties.map((g) => {
          const cards = collection.filter((c) => c.regionId === r.id && c.difficulty === g.id);
          return {
            id: g.id,
            label: g.label,
            total: cards.length,
            owned: cards.filter((c) => c.owned).length,
            fresh: this.freshPool(id, r.id, g.id, known).length,
            target: cards.length,
          };
        }),
      })),
      activeEncounter: current ? this.presentEncounter(current) : null,
      daily: dayEncounter
        ? {
            ...dailyCard,
            cardId: dailyCard.id,
            id: dayEncounter.id,
            phase: dayEncounter.phase,
            completed: terminalPhase(dayEncounter.phase),
            acknowledged: Boolean(dayEncounter.acknowledged_at),
            // Only completed, owner-scoped snapshots may disclose learned knowledge.
            ...(terminalPhase(dayEncounter.phase)
              ? { takeaway: dailyQuestion.learning?.oneLine ?? null }
              : {}),
          }
        : null,
      recovery: this.recoveryList(id, known),
    };
  }
  presentEncounter(e) {
    const q = JSON.parse(e.question_json),
      answers = JSON.parse(e.answers_json),
      terminal = terminalPhase(e.phase);
    return {
      id: e.id,
      card: encounterCard(q, e),
      ...(this.explorationCatalog.activeIds.has(e.card_id) ? {} : { archived: true }),
      mode: e.mode,
      phase: e.phase,
      day: e.day,
      prompt: q.prompt,
      choices: q.choices,
      answers,
      sequence: answers.length,
      firstCorrect: answers.length ? answers[0] === q.correct : null,
      ...(e.phase === 'hint' ? { hint: q.hint } : {}),
      ...(terminal
        ? {
            correct: q.correct,
            summary: q.summary,
            explanation: q.explanation,
            source: q.source,
            learning: q.learning,
            evidence: q.evidence,
            ...(isEditionMode(e.mode) ? { solvedRate: solvedRate(this, e.card_id) } : {}),
            ...(e.mode === 'edition-daily' ? { tomorrow: tomorrowOf(this, e.player_id, e.day) } : {}),
            feedbackToday: Boolean(
              this.one(
                'SELECT 1 FROM content_feedback WHERE player_id=? AND card_id=? AND day=? LIMIT 1',
                e.player_id,
                e.card_id,
                serviceDay(this.now()),
              ),
            ),
            ...(answers.length && answers[0] !== q.correct
              ? {
                  confusion:
                    q.distractorNotes?.find((note) => note.choice === q.choices[answers[0]])
                      ?.reason ?? null,
                }
              : {}),
            reward: JSON.parse(e.reward_json ?? '{}'),
          }
        : {}),
      ...(e.retry_at ? { retryAt: e.retry_at } : {}),
      charged: Boolean(e.charged_day),
      acknowledged: Boolean(e.acknowledged_at),
      serverTime: this.now(),
    };
  }
  makeEncounter(id, card, mode) {
    const eid = randomUUID(),
      q = { ...card, choices: [...card.choices] };
    // Shuffle once and snapshot the order; refresh and hint retries keep the same choices.
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = this.draw(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    q.choices = order.map((i) => card.choices[i]);
    q.correct = order.indexOf(card.correct);
    this.run(
      'INSERT INTO explore_encounters(id,player_id,card_id,region_id,mode,day,question_json,created_at) VALUES(?,?,?,?,?,?,?,?)',
      eid,
      id,
      card.id,
      card.regionId,
      mode,
      serviceDay(this.now()),
      JSON.stringify(q),
      this.now(),
    );
    this.event(
      id,
      mode === 'daily' ? 'daily_card_opened' : 'question_mark_opened',
      card.regionId,
      card.conceptId,
    );
    return this.presentEncounter(this.encounter(id, eid));
  }
  requireLife(id) {
    if (this.lives(id).available <= 0)
      fail(
        'NO_LIVES',
        '오늘의 라이프를 모두 썼어요. 진행 중인 힌트와 해설은 마칠 수 있고, 새 도전은 내일 열려요.',
      );
  }
  openDaily(id) {
    this.requireAvatar(id);
    return this.transaction(() => {
      const current = this.currentEncounter(id);
      if (current) return this.presentEncounter(current);
      const day = serviceDay(this.now()),
        previous = this.dailyEncounter(id, day);
      if (previous) {
        if (previous.phase !== 'abandoned') return this.presentEncounter(previous);
        this.requireLife(id);
        const resumed = this.makeEncounter(
          id,
          JSON.parse(previous.question_json),
          'daily-recovery',
        );
        this.run(
          'UPDATE explore_daily SET encounter_id=? WHERE player_id=? AND day=?',
          resumed.id,
          id,
          day,
        );
        return resumed;
      }
      this.requireLife(id);
      const difficulty = this.settings(id).difficulty;
      let pool = this.freshPool(id, null, difficulty),
        mode = 'daily';
      // If every original was seen, offer an explicitly labelled recovery, never a fake new card.
      if (!pool.length)
        pool = this.recoveryList(id)
          .filter((c) => !c.archived && c.ready && c.difficulty === difficulty)
          .map((c) =>
            c.recoveryEncounterId
              ? JSON.parse(this.encounter(id, c.recoveryEncounterId).question_json)
              : (this.explorationCatalog.byId.get(c.id) ??
                JSON.parse(this.lastEncounter(id, c.id).question_json)),
          );
      if (!pool.length)
        fail(
          'NO_DISCOVERY',
          '이 난도의 준비된 발견을 모두 만났어요. 다른 난도를 고르거나 도감을 살펴보세요.',
        );
      const fields = [...new Set(pool.map((c) => c.regionId))],
        field = fields[this.draw(fields.length)];
      pool = pool.filter((c) => c.regionId === field);
      const chosen = pool[this.draw(pool.length)],
        seen = this.lastEncounter(id, chosen.id);
      const result = this.makeEncounter(id, chosen, seen ? 'daily-recovery' : mode);
      this.run(
        'INSERT INTO explore_daily(player_id,day,encounter_id) VALUES(?,?,?)',
        id,
        day,
        result.id,
      );
      return result;
    });
  }
  openNode(id, regionId, difficulty, nodeId) {
    this.requireAvatar(id);
    if (
      !regionById.has(regionId) ||
      !difficulties.some((d) => d.id === difficulty) ||
      !Number.isInteger(nodeId) ||
      nodeId < 0 ||
      nodeId > 5 ||
      difficulties[Math.floor(nodeId / 2)].id !== difficulty
    )
      fail('INVALID_NODE', '지도에서 난도별 물음표를 골라주세요.', 400);
    return this.transaction(() => {
      const current = this.currentEncounter(id);
      if (current) return this.presentEncounter(current);
      this.requireLife(id);
      const pool = this.freshPool(id, regionId, difficulty);
      if (!pool.length)
        fail(
          'NO_FRESH',
          '이 난도의 새 발견은 모두 만났어요. 다른 난도나 다시 도전할 카드를 살펴보세요.',
        );
      return this.makeEncounter(id, pool[this.draw(pool.length)], 'node');
    });
  }
  reopenPending(id, encounterId) {
    if (typeof encounterId !== 'string' || !/^[a-f0-9-]{36}$/.test(encounterId))
      fail('INVALID_ENCOUNTER', '다시 만날 발견을 골라주세요.', 400);
    const previous = this.encounter(id, encounterId);
    return this.reopen(id, previous.card_id, { allowUnrevealed: true });
  }
  reopen(id, cardId, { allowUnrevealed = false } = {}) {
    this.requireAvatar(id);
    return this.transaction(() => {
      const current = this.currentEncounter(id);
      if (current) return this.presentEncounter(current);
      this.requireLife(id);
      const q = this.explorationCatalog.byId.get(cardId);
      if (!q) fail('NOT_FOUND', '카드를 찾을 수 없어요.', 404);
      if (this.ownedCard(id, cardId))
        fail('ALREADY_OWNED', '이미 모은 카드예요. 도감에서 다시 읽을 수 있어요.');
      const last = this.lastEncounter(id, cardId);
      if (!last) fail('NOT_SEEN', '먼저 물음표에서 새 발견을 만나주세요.');
      if (concealsCardIdentity(q, last.phase) && !allowUnrevealed)
        fail('NOT_SEEN', '먼저 물음표에서 새 발견을 만나주세요.');
      if (last.retry_at && last.retry_at > this.now())
        fail('COOLDOWN', '아직 기다리는 카드예요. 10분 뒤 다시 도전할 수 있어요.');
      return this.makeEncounter(id, q, 'recovery');
    });
  }
  chargeLoss(id, e) {
    if (isEditionMode(e.mode)) return; // founder decision 2026-12-09: no lives in edition mode
    const day = serviceDay(this.now());
    if (e.charged_day) return;
    if (
      !this.one(
        'SELECT 1 FROM explore_losses WHERE player_id=? AND card_id=? AND day=?',
        id,
        e.card_id,
        day,
      )
    ) {
      this.requireLife(id);
      this.run('INSERT OR IGNORE INTO explore_lives(player_id,day) VALUES(?,?)', id, day);
      this.run(
        'INSERT INTO explore_losses(player_id,card_id,day,created_at) VALUES(?,?,?,?)',
        id,
        e.card_id,
        day,
        this.now(),
      );
      this.run('UPDATE explore_lives SET spent=spent+1 WHERE player_id=? AND day=?', id, day);
    }
    this.run('UPDATE explore_encounters SET charged_day=? WHERE id=?', day, e.id);
  }
  finishEncounter(id, e, phase) {
    const q = JSON.parse(e.question_json),
      answers = JSON.parse(e.answers_json);
    const reward = {
      base: 0,
      bonus: 0,
      points: 0,
      xp: 0,
      card: false,
      assisted: answers.length > 1,
    };
    if (this.award(id, 'explore-learn:' + q.id, 'explore-learn', RULES.learningPoints, RULES.xp)) {
      reward.base = RULES.learningPoints;
      reward.xp = RULES.xp;
    }
    if (phase === 'won') {
      const added = this.run(
        'INSERT OR IGNORE INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,?)',
        id,
        q.id,
        this.now(),
        reward.assisted ? 1 : 0,
      );
      reward.card = Boolean(added.changes);
      if (reward.card) reward.milestone = categoryMilestone(this, id, q);
      if (this.award(id, 'explore-card:' + q.id, 'explore-card', RULES.cardBonus, 0))
        reward.bonus = RULES.cardBonus;
      if (reward.card) this.event(id, 'explore_card_won', q.regionId, q.conceptId);
    }
    reward.points = reward.base + reward.bonus;
    this.run(
      'UPDATE explore_encounters SET phase=?,finished_at=?,retry_at=?,reward_json=? WHERE id=?',
      phase,
      this.now(),
      phase === 'won' || isEditionMode(e.mode) ? null : this.now() + RULES.cooldownMs,
      JSON.stringify(reward),
      e.id,
    );
    this.onFinish?.(e.card_id, phase === 'won' && answers.length === 1);
    return this.presentEncounter(this.encounter(id, e.id));
  }
  answerEncounter(id, eid, sequence, choice) {
    return this.transaction(() => {
      const e = this.encounter(id, eid),
        q = JSON.parse(e.question_json),
        answers = JSON.parse(e.answers_json);
      if (!Number.isInteger(sequence) || sequence < 0 || sequence > 1)
        fail('INVALID_SEQUENCE', '현재 답변 순서를 확인해주세요.', 400);
      if (sequence < answers.length || !activePhase(e.phase)) return this.presentEncounter(e);
      if (sequence !== answers.length) fail('STALE_SEQUENCE', '현재 문제에서 이어서 답해주세요.');
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length)
        fail('INVALID_CHOICE', '보기 중 하나를 골라주세요.', 400);
      if (answers.includes(choice))
        fail('REJECTED_CHOICE', '힌트를 보고 다른 답을 골라보세요.', 400);
      answers.push(choice);
      this.run(
        'UPDATE explore_encounters SET answers_json=? WHERE id=?',
        JSON.stringify(answers),
        eid,
      );
      if (choice === q.correct) return this.finishEncounter(id, this.encounter(id, eid), 'won');
      this.chargeLoss(id, e);
      if (answers.length === 1) {
        this.run("UPDATE explore_encounters SET phase='hint' WHERE id=?", eid);
        return this.presentEncounter(this.encounter(id, eid));
      }
      return this.finishEncounter(id, this.encounter(id, eid), 'lost');
    });
  }
  revealEncounter(id, eid) {
    return this.transaction(() => {
      const e = this.encounter(id, eid);
      if (terminalPhase(e.phase)) return this.presentEncounter(e);
      if (e.phase !== 'hint')
        fail(
          'ANSWER_FIRST',
          '먼저 한 번 생각하고 답해보세요. 나중에 만나려면 지도로 돌아갈 수 있어요.',
        );
      return this.finishEncounter(id, e, 'revealed');
    });
  }
  acknowledgeEncounter(id, eid) {
    return this.transaction(() => {
      const e = this.encounter(id, eid);
      if (!terminalPhase(e.phase)) fail('FINISH_FIRST', '문제와 해설을 먼저 마쳐주세요.');
      if (!e.acknowledged_at) {
        this.run('UPDATE explore_encounters SET acknowledged_at=? WHERE id=?', this.now(), eid);
        this.event(id, 'explore_learning_completed', e.region_id);
      }
      return this.presentEncounter(this.encounter(id, eid));
    });
  }
  abandonEncounter(id, eid) {
    return this.transaction(() => {
      const e = this.encounter(id, eid);
      if (e.phase === 'hint')
        fail('HINT_PENDING', '힌트로 다시 답하거나 정답 해설을 보고 마쳐주세요.');
      if (e.phase === 'question')
        this.run(
          "UPDATE explore_encounters SET phase='abandoned',finished_at=? WHERE id=?",
          this.now(),
          eid,
        );
      return this.explorationState(id);
    });
  }
  collectedDetail(id, cardId) {
    this.player(id);
    const q = this.explorationCatalog.byId.get(cardId);
    if (!q) fail('NOT_FOUND', '카드를 찾을 수 없어요.', 404);
    const own = this.ownedCard(id, cardId),
      last = this.lastEncounter(id, cardId);
    const visible = own || (last && terminalPhase(last.phase));
    return {
      // A card that was neither earned nor finished is an open or untouched question: its word is the answer.
      ...(visible ? cardMetadata(q) : { regionId: q.regionId, difficulty: q.difficulty }),
      recordScope: recordScopeFor(id),
      owned: Boolean(own),
      assisted: own ? Boolean(own.assisted) : false,
      ...(own
        ? {
            journal: cardJournal(this, id, cardId),
            connections: knowledgeConnections(this, id, cardId),
          }
        : {}),
      ...(visible
        ? {
            summary: q.summary,
            explanation: q.explanation,
            source: q.source,
            learning: q.learning,
            evidence: q.evidence,
          }
        : {}),
      ...(last?.retry_at ? { retryAt: last.retry_at } : {}),
      seen: Boolean(last) && !concealsCardIdentity(q, last.phase),
      ...(visible
        ? {
            feedbackToday: Boolean(
              this.one(
                'SELECT 1 FROM content_feedback WHERE player_id=? AND card_id=? AND day=?',
                id,
                cardId,
                serviceDay(this.now()),
              ),
            ),
          }
        : {}),
    };
  }
  editionDaily(id) {
    return openEditionDaily(this, id);
  }
  editionRound(id, regionId, options) {
    return openRound(this, id, regionId ?? null, options);
  }
  editionRoundStatus(id, roundId) {
    return roundStatus(this, id, roundId);
  }
  editionNext(id, roundId) {
    return nextInRound(this, id, roundId);
  }
  editionHome(id) {
    return editionHome(this, id);
  }
  editionMend(id) {
    return this.transaction(() => mendStreak(this, id));
  }
  editionFavorites(id, categories) {
    return this.transaction(() => setFavorites(this, id, categories));
  }
  editionLevel(id, tier) {
    return this.transaction(() => setLevel(this, id, tier));
  }
  editionShelf(id) {
    return editionShelf(this, id);
  }
  editionWeek(id, weekId) {
    return editionWeek(this, id, weekId);
  }
  editionRecall(id, cardId) {
    return markRecall(this, id, cardId);
  }
  issueRecordKey(id, body) {
    return issueRecoveryKey(this, id, body);
  }
  submitFeedback(id, cardId, body) {
    this.player(id);
    return submitContentFeedback(this, id, cardId, body);
  }
  recoverRecordKey(body) {
    return recoverRecords(this, body);
  }
  updateJournal(id, cardId, body) {
    this.player(id);
    if (!this.explorationCatalog.byId.has(cardId)) fail('NOT_FOUND', '카드를 찾을 수 없어요.', 404);
    let patch = body;
    if (
      body &&
      typeof body === 'object' &&
      !Array.isArray(body) &&
      Object.hasOwn(body, 'expectedRecordScope')
    ) {
      if (body.expectedRecordScope !== recordScopeFor(id))
        fail('RECORD_CHANGED', '연결된 기록이 바뀌었어요. 새로 확인한 뒤 저장해주세요.', 409);
      const { expectedRecordScope, ...fields } = body;
      patch = fields;
    }
    return { ...updateCardJournal(this, id, cardId, patch), recordScope: recordScopeFor(id) };
  }
  notebook(id) {
    return { ...knowledgeNotebook(this, id), recordScope: recordScopeFor(id) };
  }
  connections(id, cardId) {
    return knowledgeConnections(this, id, cardId);
  }
  selectTrail(id, body) {
    selectTrailPreference(this, id, body);
    return this.explorationState(id);
  }
  export(id) {
    const history = this.all(
      'SELECT id,card_id,mode,day,phase,answers_json,created_at,finished_at,acknowledged_at FROM explore_encounters WHERE player_id=? ORDER BY created_at',
      id,
    );
    const revealed = new Set(
      history.filter((row) => terminalPhase(row.phase)).map((row) => row.card_id),
    );
    const hidden = new Set(
      history
        .filter(
          (row) =>
            row.card_id.startsWith('v1-') &&
            !terminalPhase(row.phase) &&
            !revealed.has(row.card_id),
        )
        .map((row) => row.card_id),
    );
    const legacy = super.export(id);
    return {
      ...legacy,
      ...accountStatus(this, id),
      activity: legacy.activity.map((row) =>
        hidden.has(row.concept_id) ? { ...row, concept_id: null } : row,
      ),
      exploration: this.explorationState(id),
      personalLibrary: [...personalCards(this, id).values()].map(
        ({ player_id, ...entry }) => entry,
      ),
      contentFeedback: this.all(
        'SELECT id,card_id,reason,message,created_at FROM content_feedback WHERE player_id=? ORDER BY created_at DESC',
        id,
      ),
      editionFavorites: favoritesOf(this, id),
      editionLevel: levelOf(this, id),
      editionStreakMends: this.all('SELECT day,made_on FROM edition_mends WHERE player_id=? ORDER BY day', id),
      explorationHistory: history.map(({ id: encounterId, ...row }) =>
        hidden.has(row.card_id) && !terminalPhase(row.phase)
          ? { ...row, card_id: null, pendingEncounterId: encounterId }
          : row,
      ),
    };
  }
}
