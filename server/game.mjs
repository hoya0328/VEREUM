import { DatabaseSync } from 'node:sqlite';
import { randomUUID, randomInt, createHash } from 'node:crypto';
import { concepts, conceptById, regions, regionById, catalog, RULES, DAY, serviceDay, CONTENT_VERSION } from './content.mjs';
import { difficulties, rank, questions, availableGrades, legacyQuestion, isCorrect } from './question-bank.mjs';
import { levelFor } from './progression.mjs';

export class GameError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}
const fail = (code, message, status) => { throw new GameError(code, message, status); };
const targetKey = (concept, grade) => concept + ':' + grade;

export class Game {
  constructor(path = ':memory:', now = Date.now, draw = randomInt, { maxVersion = 2 } = {}) {
    this.now = now;
    this.draw = draw;
    this.db = new DatabaseSync(path);
    const version = this.one('PRAGMA user_version').user_version;
    if (version > maxVersion) { this.db.close(); fail('NEWER_DATABASE', '더 최신 버전의 기록이에요. 이전 앱으로 열 수 없어요.', 409); }
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    try {
      this.transaction(() => {
        this.db.exec([
          "CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, avatar TEXT, points INTEGER NOT NULL DEFAULT 0 CHECK(points>=0), xp INTEGER NOT NULL DEFAULT 0, outfit TEXT NOT NULL DEFAULT 'base', accessory TEXT, created_at INTEGER NOT NULL, preferred_region TEXT NOT NULL DEFAULT 'harbor')",
          "CREATE TABLE IF NOT EXISTS learning(player_id TEXT NOT NULL REFERENCES players(id), concept_id TEXT NOT NULL, discovered_at INTEGER NOT NULL, first_answer INTEGER NOT NULL, next_review_at INTEGER NOT NULL, review_count INTEGER NOT NULL DEFAULT 0, recall_successes INTEGER NOT NULL DEFAULT 0, recalled_at INTEGER, needs_review INTEGER NOT NULL DEFAULT 0, last_reviewed_at INTEGER, PRIMARY KEY(player_id,concept_id))",
          "CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id), region_id TEXT NOT NULL, mode TEXT NOT NULL, day TEXT NOT NULL, items_json TEXT NOT NULL, step INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, completed_at INTEGER, content_version TEXT NOT NULL DEFAULT 'legacy-v1')",
          "CREATE UNIQUE INDEX IF NOT EXISTS one_active_session ON sessions(player_id) WHERE status='active'",
          "CREATE TABLE IF NOT EXISTS ledger(player_id TEXT NOT NULL REFERENCES players(id), event_key TEXT NOT NULL, kind TEXT NOT NULL, points INTEGER NOT NULL, xp INTEGER NOT NULL, day TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(player_id,event_key))",
          "CREATE TABLE IF NOT EXISTS inventory(player_id TEXT NOT NULL REFERENCES players(id), item_id TEXT NOT NULL, acquired_at INTEGER NOT NULL, PRIMARY KEY(player_id,item_id))",
          "CREATE TABLE IF NOT EXISTS cards(player_id TEXT NOT NULL REFERENCES players(id), concept_id TEXT NOT NULL, grade TEXT NOT NULL, acquired_at INTEGER NOT NULL, upgraded_at INTEGER NOT NULL, PRIMARY KEY(player_id,concept_id))",
          "CREATE TABLE IF NOT EXISTS exposures(player_id TEXT NOT NULL REFERENCES players(id), concept_id TEXT NOT NULL, last_at INTEGER NOT NULL, PRIMARY KEY(player_id,concept_id))",
          "CREATE TABLE IF NOT EXISTS daily_discoveries(player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, concept_id TEXT NOT NULL, difficulty TEXT NOT NULL, question_id TEXT NOT NULL, is_review INTEGER NOT NULL DEFAULT 0, session_id TEXT, PRIMARY KEY(player_id,day))",
          "CREATE TABLE IF NOT EXISTS personal_usage(player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0), PRIMARY KEY(player_id,day))",
          "CREATE TABLE IF NOT EXISTS retry_wallet(player_id TEXT NOT NULL REFERENCES players(id), day TEXT NOT NULL, spent INTEGER NOT NULL DEFAULT 0 CHECK(spent>=0), reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved>=0), PRIMARY KEY(player_id,day), CHECK(spent+reserved<=3))",
          "CREATE TABLE IF NOT EXISTS question_attempts(id INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT NOT NULL REFERENCES players(id), session_id TEXT NOT NULL REFERENCES sessions(id), step INTEGER NOT NULL, concept_id TEXT NOT NULL, difficulty TEXT NOT NULL, question_id TEXT NOT NULL, kind TEXT NOT NULL, day TEXT NOT NULL, verdict INTEGER, acknowledged_at INTEGER, cancelled INTEGER NOT NULL DEFAULT 0, token_state TEXT NOT NULL DEFAULT 'none', started_at INTEGER NOT NULL, UNIQUE(session_id,step))",
          "CREATE INDEX IF NOT EXISTS attempts_by_owner ON question_attempts(player_id,concept_id,difficulty,day)",
          "CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT NOT NULL REFERENCES players(id), event TEXT NOT NULL, region_id TEXT, concept_id TEXT, day TEXT NOT NULL, created_at INTEGER NOT NULL)"
        ].join(';') + ';');
        if (!this.all('PRAGMA table_info(players)').some(c => c.name === 'preferred_region')) this.db.exec("ALTER TABLE players ADD COLUMN preferred_region TEXT NOT NULL DEFAULT 'harbor'");
        if (!this.all('PRAGMA table_info(sessions)').some(c => c.name === 'content_version')) this.db.exec("ALTER TABLE sessions ADD COLUMN content_version TEXT NOT NULL DEFAULT 'legacy-v1'");
        if (version < 2) {
          this.db.exec("INSERT OR IGNORE INTO cards SELECT player_id,concept_id,'legacy',discovered_at,discovered_at FROM learning");
          this.db.exec('INSERT OR IGNORE INTO exposures SELECT player_id,concept_id,MAX(discovered_at,COALESCE(last_reviewed_at,discovered_at)) FROM learning');
          this.db.exec("INSERT OR IGNORE INTO personal_usage SELECT player_id,day,COUNT(*) FROM ledger WHERE kind='new' GROUP BY player_id,day");
          for (const s of this.all("SELECT * FROM sessions WHERE status='active'")) {
            const items = JSON.parse(s.items_json);
            let pendingNew = 0;
            for (const [step, item] of items.entries()) {
              if (item.acknowledged) continue;
              item.question = legacyQuestion(item.conceptId, item.variant);
              item.type = item.type === 'new' ? 'challenge' : item.type;
              item.recallEligible = false;
              if (item.type === 'challenge') pendingNew++;
              item.attemptId = Number(this.run('INSERT INTO question_attempts(player_id,session_id,step,concept_id,difficulty,question_id,kind,day,verdict,started_at) VALUES(?,?,?,?,?,?,?,?,?,?)', s.player_id, s.id, step, item.conceptId, 'bronze', item.question.id, item.type, s.day, item.answer === null ? null : isCorrect(item.question, item.answer) ? 1 : 0, s.created_at).lastInsertRowid);
            }
            if (pendingNew) this.usePersonal(s.player_id, s.day, pendingNew);
            this.run("UPDATE sessions SET items_json=?,mode=CASE WHEN mode='daily' THEN 'personal' ELSE mode END WHERE id=?", JSON.stringify(items), s.id);
          }
        }
        this.db.exec(`PRAGMA user_version=${Math.max(2, version)}`);
      });
    } catch (error) { this.db.close(); throw error; }
  }
  close() { this.db.close(); }
  one(sql, ...args) { return this.db.prepare(sql).get(...args); }
  all(sql, ...args) { return this.db.prepare(sql).all(...args); }
  run(sql, ...args) { return this.db.prepare(sql).run(...args); }
  transaction(fn) {
    if (this.inTransaction) return fn();
    const hosted = this.db.transactionSync; // 호스팅 저장소는 BEGIN 대신 자기 거래 함수를 써요.
    if (!hosted) this.db.exec('BEGIN IMMEDIATE');
    this.inTransaction = true;
    try {
      if (hosted) return this.db.transactionSync(fn);
      const value = fn(); this.db.exec('COMMIT'); return value;
    }
    catch (error) { if (!hosted) this.db.exec('ROLLBACK'); throw error; }
    finally { this.inTransaction = false; }
  }
  identify(token, { create = true, id = randomUUID() } = {}) {
    const hash = createHash('sha256').update(token).digest('hex');
    const player = this.one('SELECT id FROM players WHERE token_hash=?', hash);
    if (player) return player.id;
    if (!create) return null;
    this.run('INSERT INTO players(id,token_hash,created_at) VALUES(?,?,?)', id, hash, this.now());
    return id;
  }
  player(id) { return this.one('SELECT * FROM players WHERE id=?', id) ?? fail('NOT_FOUND', '기록을 찾을 수 없어요.', 404); }
  active(id) { return this.one("SELECT * FROM sessions WHERE player_id=? AND status='active'", id); }
  session(id, sid) { return this.one('SELECT * FROM sessions WHERE id=? AND player_id=?', sid, id) ?? fail('NOT_FOUND', '이 탐험 기록을 찾을 수 없어요.', 404); }
  setAvatar(id, avatar, preferred) {
    if (!['male', 'female'].includes(avatar)) fail('INVALID_AVATAR', '탐험가를 골라주세요.');
    if (preferred !== undefined && !regionById.has(preferred)) fail('INVALID_REGION', '관심 분야를 골라주세요.');
    return this.transaction(() => {
      const player = this.player(id);
      if (player.avatar && player.avatar !== avatar) fail('AVATAR_LOCKED', '처음 확정한 탐험가는 바꿀 수 없어요. 옷과 소품은 꾸미기에서 바꿀 수 있어요.', 409);
      // Repeating the initial confirmation is safe; it never changes an existing profile.
      if (!player.avatar) this.run('UPDATE players SET avatar=?,preferred_region=COALESCE(?,preferred_region) WHERE id=? AND avatar IS NULL', avatar, preferred ?? null, id);
      return this.state(id);
    });
  }
  setPreference(id, regionId) {
    if (!regionById.has(regionId)) fail('INVALID_REGION', '관심 분야를 골라주세요.');
    this.run('UPDATE players SET preferred_region=? WHERE id=?', regionId, id);
    return this.state(id);
  }
  event(id, event, regionId = null, conceptId = null) { this.run('INSERT INTO activity(player_id,event,region_id,concept_id,day,created_at) VALUES(?,?,?,?,?,?)', id, event, regionId, conceptId, serviceDay(this.now()), this.now()); }
  usePersonal(id, day, count) { this.run('INSERT INTO personal_usage(player_id,day,used) VALUES(?,?,?) ON CONFLICT(player_id,day) DO UPDATE SET used=used+excluded.used', id, day, count); }
  wallet(id) {
    const row = this.one('SELECT * FROM retry_wallet WHERE player_id=? AND day=?', id, serviceDay(this.now()));
    return { granted: RULES.retryTokens, spent: row?.spent ?? 0, reserved: row?.reserved ?? 0, available: RULES.retryTokens - (row?.spent ?? 0) - (row?.reserved ?? 0) };
  }
  cardRow(id, concept) { return this.one('SELECT * FROM cards WHERE player_id=? AND concept_id=?', id, concept); }
  lastExposure(id, concept) { return this.one('SELECT last_at FROM exposures WHERE player_id=? AND concept_id=?', id, concept)?.last_at ?? null; }
  expose(id, concept, postpone = true) {
    this.run('INSERT INTO exposures(player_id,concept_id,last_at) VALUES(?,?,?) ON CONFLICT(player_id,concept_id) DO UPDATE SET last_at=excluded.last_at', id, concept, this.now());
    if (postpone) this.run('UPDATE learning SET next_review_at=MAX(next_review_at,?) WHERE player_id=? AND concept_id=?', this.now() + RULES.firstReviewDelay, id, concept);
  }
  gradesFor(id, concept) {
    const owned = rank(this.cardRow(id, concept)?.grade);
    return availableGrades(concept).filter(g => rank(g) > owned);
  }
  chooseQuestion(id, concept, grade, { retry = false, discovery = false } = {}) {
    const pool = questions.filter(q => q.conceptId === concept && q.difficulty === grade);
    const used = this.all('SELECT question_id,MAX(started_at) AS last_at FROM question_attempts WHERE player_id=? GROUP BY question_id', id);
    const today = serviceDay(this.now());
    const assigned = this.one('SELECT question_id FROM daily_discoveries WHERE player_id=? AND day=?', id, today);
    const eligible = pool.filter(q => {
      if (!discovery && assigned?.question_id === q.id) return false;
      const seen = used.find(r => r.question_id === q.id);
      return !seen || (!retry && serviceDay(seen.last_at) !== today);
    });
    eligible.sort((a, b) => (used.find(r => r.question_id === a.id)?.last_at ?? 0) - (used.find(r => r.question_id === b.id)?.last_at ?? 0) || a.variant - b.variant);
    return eligible[0] ?? null;
  }
  ensureDiscovery(id) {
    if (!this.player(id).avatar) return null;
    const day = serviceDay(this.now());
    let assigned = this.one('SELECT * FROM daily_discoveries WHERE player_id=? AND day=?', id, day);
    if (assigned) return assigned;
    return this.transaction(() => {
      assigned = this.one('SELECT * FROM daily_discoveries WHERE player_id=? AND day=?', id, day);
      if (assigned) return assigned;
      const p = this.player(id), history = this.all('SELECT * FROM daily_discoveries WHERE player_id=? ORDER BY day DESC LIMIT 7', id);
      let candidates = concepts.flatMap(c => this.gradesFor(id, c.id).slice(0, 1).map(grade => ({ c, grade, q: this.chooseQuestion(id, c.id, grade, { discovery: true }), review: false }))).filter(x => x.q);
      if (!candidates.length) candidates = concepts.map(c => {
        const grade = this.cardRow(id, c.id)?.grade;
        const g = availableGrades(c.id).includes(grade) ? grade : availableGrades(c.id)[0];
        return { c, grade: g, q: this.chooseQuestion(id, c.id, g, { discovery: true }), review: true };
      }).filter(x => x.q);
      if (!candidates.length) return null;
      const fields = [...new Set(candidates.map(x => x.c.regionId))];
      let fieldsToDraw = fields.filter(r => r !== p.preferred_region);
      if (!fieldsToDraw.length) fieldsToDraw = fields;
      const lastRegion = conceptById.get(history[0]?.concept_id)?.regionId;
      if (fieldsToDraw.length > 1) fieldsToDraw = fieldsToDraw.filter(r => r !== lastRegion);
      const frequency = r => history.filter(a => conceptById.get(a.concept_id)?.regionId === r).length;
      const least = Math.min(...fieldsToDraw.map(frequency));
      fieldsToDraw = fieldsToDraw.filter(r => frequency(r) === least);
      const field = fieldsToDraw[this.draw(fieldsToDraw.length)];
      candidates = candidates.filter(x => x.c.regionId === field);
      const easiest = Math.min(...candidates.map(x => rank(x.grade)));
      candidates = candidates.filter(x => rank(x.grade) === easiest);
      const selected = candidates[this.draw(candidates.length)];
      this.run('INSERT INTO daily_discoveries(player_id,day,concept_id,difficulty,question_id,is_review) VALUES(?,?,?,?,?,?)', id, day, selected.c.id, selected.grade, selected.q.id, selected.review ? 1 : 0);
      this.event(id, 'daily_assigned', field, selected.c.id);
      return this.one('SELECT * FROM daily_discoveries WHERE player_id=? AND day=?', id, day);
    });
  }
  pending(id) {
    const rows = this.all("SELECT * FROM question_attempts WHERE player_id=? AND kind!='practice' AND cancelled=0 AND acknowledged_at IS NOT NULL ORDER BY id", id);
    const latest = new Map();
    for (const a of rows) latest.set(targetKey(a.concept_id, a.difficulty), a);
    return [...latest.values()].filter(a => a.verdict === 0 && rank(this.cardRow(id, a.concept_id)?.grade) < rank(a.difficulty)).map(a => {
      const today = serviceDay(this.now()), recovery = a.day !== today;
      const count = this.one("SELECT COUNT(*) AS n FROM question_attempts WHERE player_id=? AND concept_id=? AND difficulty=? AND day=? AND cancelled=0 AND kind!='practice'", id, a.concept_id, a.difficulty, today).n;
      return { conceptId: a.concept_id, title: conceptById.get(a.concept_id).title, regionId: conceptById.get(a.concept_id).regionId, difficulty: a.difficulty, recovery, canRetry: recovery || (count < 1 + RULES.retriesPerTarget && this.wallet(id).available > 0 && Boolean(this.chooseQuestion(id, a.concept_id, a.difficulty, { retry: true }))), retryCount: Math.max(0, count - 1) };
    });
  }
  state(id) {
    const p = this.player(id), assigned = this.ensureDiscovery(id);
    const learning = this.all('SELECT * FROM learning WHERE player_id=?', id);
    const owned = this.all('SELECT item_id FROM inventory WHERE player_id=?', id).map(r => r.item_id);
    const collection = concepts.map(c => {
      const card = this.cardRow(id, c.id), l = learning.find(l => l.concept_id === c.id);
      return { id: c.id, title: c.title, regionId: c.regionId, owned: Boolean(card), grade: card?.grade ?? null, acquiredAt: card?.acquired_at ?? null, availableGrades: availableGrades(c.id), learned: Boolean(l), discoveredAt: l?.discovered_at ?? null, nextReviewAt: l?.next_review_at ?? null, firstCorrect: Boolean(l?.first_answer), recallSuccesses: l?.recall_successes ?? 0, recalledAt: l?.recalled_at ?? null, status: l?.needs_review ? 'needs-review' : l?.recalled_at ? 'recalled' : card ? 'discovered' : l ? 'learning' : 'uncollected' };
    });
    const cards = collection.filter(c => c.owned);
    const progress = regions.map(r => ({ ...r, total: concepts.filter(c => c.regionId === r.id).length, discovered: cards.filter(c => c.regionId === r.id).length, learned: collection.filter(c => c.regionId === r.id && c.learned).length, recalled: collection.filter(c => c.regionId === r.id && c.status === 'recalled').length }));
    const active = this.active(id);
    const personalUsed = this.one('SELECT used FROM personal_usage WHERE player_id=? AND day=?', id, serviceDay(this.now()))?.used ?? 0;
    const reviewCount = this.one("SELECT COUNT(*) AS n FROM ledger WHERE player_id=? AND day=? AND kind='review'", id, serviceDay(this.now())).n;
    const dailySession = assigned?.session_id ? this.session(id, assigned.session_id) : null;
    return {
      contentVersion: CONTENT_VERSION, serverTime: this.now(), difficulties,
      player: { avatar: p.avatar, preferredRegion: p.preferred_region, points: p.points, xp: p.xp, level: levelFor(p.xp), outfit: p.outfit, accessory: p.accessory },
      collection, cards, regions: progress, tokens: this.wallet(id), pending: this.pending(id),
      catalog: catalog.map(c => ({ ...c, owned: owned.includes(c.id), equipped: p[c.slot] === c.id })),
      daily: { fresh: personalUsed, total: personalUsed + reviewCount, newLimit: RULES.newPerDay, totalLimit: RULES.questionsPerDay, due: learning.filter(l => l.next_review_at <= this.now()).length },
      discovery: assigned ? { conceptId: assigned.concept_id, regionId: conceptById.get(assigned.concept_id).regionId, title: conceptById.get(assigned.concept_id).title, difficulty: assigned.difficulty, format: questions.find(q => q.id === assigned.question_id)?.format, review: Boolean(assigned.is_review), sessionId: assigned.session_id, completed: dailySession?.status === 'complete' } : null,
      recommendedRegion: p.preferred_region,
      activeSession: active ? this.present(active) : null
    };
  }
  makeSession(id, regionId, mode, items, source = 'map') {
    const sid = randomUUID(), day = serviceDay(this.now());
    this.run('INSERT INTO sessions(id,player_id,region_id,mode,day,items_json,created_at,content_version) VALUES(?,?,?,?,?,?,?,?)', sid, id, regionId, mode, day, '[]', this.now(), CONTENT_VERSION);
    for (const [step, item] of items.entries()) {
      item.answer = null; item.acknowledged = false; item.reward = null;
      const q = item.question;
      item.conceptId = q.conceptId;
      item.attemptId = Number(this.run('INSERT INTO question_attempts(player_id,session_id,step,concept_id,difficulty,question_id,kind,day,token_state,started_at) VALUES(?,?,?,?,?,?,?,?,?,?)', id, sid, step, q.conceptId, q.difficulty, q.id, item.type, day, item.type === 'retry' ? 'reserved' : 'none', this.now()).lastInsertRowid);
    }
    this.run('UPDATE sessions SET items_json=? WHERE id=?', JSON.stringify(items), sid);
    this.event(id, source === 'related' ? 'related_lesson_started' : 'session_started', regionId, items[0]?.conceptId);
    return this.present(this.session(id, sid));
  }
  requireAvatar(id) { if (!this.player(id).avatar) fail('CHOOSE_AVATAR', '먼저 탐험가를 골라주세요.'); }
  startDiscovery(id) {
    this.requireAvatar(id);
    const assigned = this.ensureDiscovery(id);
    if (!assigned) fail('NO_LESSONS', '오늘의 문항을 준비 중이에요. 항해 지도에서 학습을 시작해보세요.', 409);
    return this.transaction(() => {
      const active = this.active(id);
      if (active) return this.present(active);
      if (assigned.session_id) return this.present(this.session(id, assigned.session_id));
      const q = questions.find(q => q.id === assigned.question_id);
      const session = this.makeSession(id, conceptById.get(q.conceptId).regionId, 'discovery', [{ question: q, type: assigned.is_review ? 'practice' : 'challenge' }], 'discovery');
      this.run('UPDATE daily_discoveries SET session_id=? WHERE player_id=? AND day=?', session.id, id, assigned.day);
      return session;
    });
  }
  start(id, regionId, practice = false, options = {}) {
    if (!regionById.has(regionId)) fail('INVALID_REGION', '항해할 섬을 골라주세요.');
    if (typeof practice !== 'boolean') fail('INVALID_MODE', '탐험 방식을 확인해주세요.');
    if (options.difficulty && !difficulties.some(d => d.id === options.difficulty)) fail('INVALID_DIFFICULTY', '문제 난도를 골라주세요.');
    if (options.conceptId && conceptById.get(options.conceptId)?.regionId !== regionId) fail('INVALID_TARGET', '이 섬의 카드를 골라주세요.');
    this.requireAvatar(id);
    this.ensureDiscovery(id);
    return this.transaction(() => {
      const active = this.active(id);
      if (active) return this.present(active);
      if (practice) {
        const rows = this.all('SELECT concept_id FROM learning WHERE player_id=?', id);
        const items = concepts.filter(c => c.regionId === regionId && rows.some(l => l.concept_id === c.id)).map(c => ({ question: legacyQuestion(c.id, 1), type: 'practice' }));
        if (!items.length) fail('NO_PRACTICE', '이 섬에서 먼저 한 개념을 배워보세요. 연습은 배운 개념을 다시 보는 공간이에요.', 409);
        return this.makeSession(id, regionId, 'practice', items);
      }
      const used = this.one('SELECT used FROM personal_usage WHERE player_id=? AND day=?', id, serviceDay(this.now()))?.used ?? 0;
      const slots = Math.max(0, RULES.newPerDay - used);
      if (!slots) fail('DAILY_LIMIT', '오늘 내 섬 도전 3개를 마쳤어요. 오늘의 랜덤 발견·복습·연습은 따로 이용할 수 있어요.', 409);
      const pool = concepts.filter(c => c.regionId === regionId && (!options.conceptId || c.id === options.conceptId)).sort((a, b) => Number(Boolean(this.cardRow(id, a.id))) - Number(Boolean(this.cardRow(id, b.id))));
      const items = pool.map(c => {
        const grades = this.gradesFor(id, c.id);
        const grade = options.difficulty ? grades.find(g => g === options.difficulty) : grades[0];
        const attempted = grade && this.one("SELECT 1 FROM question_attempts WHERE player_id=? AND concept_id=? AND difficulty=? AND day=? AND cancelled=0 AND kind!='practice'", id, c.id, grade, serviceDay(this.now()));
        const q = grade && !attempted ? this.chooseQuestion(id, c.id, grade) : null;
        return q ? { question: q, type: 'challenge' } : null;
      }).filter(Boolean).slice(0, Math.min(slots, options.conceptId ? 1 : 3));
      if (!items.length) fail('NO_LESSONS', '선택한 조건의 새 카드 도전이 없어요. 다른 난도·미수집 카드 또는 복습을 살펴보세요.', 409);
      this.usePersonal(id, serviceDay(this.now()), items.length);
      return this.makeSession(id, regionId, 'personal', items, options.source === 'related' ? 'related' : 'map');
    });
  }
  retry(id, conceptId, difficulty) {
    this.requireAvatar(id);
    return this.transaction(() => {
      const active = this.active(id);
      if (active) return this.present(active);
      const pending = this.pending(id).find(p => p.conceptId === conceptId && p.difficulty === difficulty);
      if (!pending) fail('NO_RETRY', '지금 재도전할 미획득 카드가 아니에요.', 409);
      const q = this.chooseQuestion(id, conceptId, difficulty, { retry: !pending.recovery });
      if (!q) fail('NO_VARIANT', '새 변형 문제가 부족해요. 토큰은 쓰지 않았어요. 내일 무료로 다시 도전해주세요.', 409);
      if (!pending.recovery) {
        if (!pending.canRetry) fail('RETRY_LIMIT', '토큰이나 오늘의 재도전 횟수가 부족해요. 내일 무료로 다시 도전할 수 있어요.', 409);
        this.run('INSERT OR IGNORE INTO retry_wallet(player_id,day) VALUES(?,?)', id, serviceDay(this.now()));
        this.run('UPDATE retry_wallet SET reserved=reserved+1 WHERE player_id=? AND day=?', id, serviceDay(this.now()));
      }
      return this.makeSession(id, conceptById.get(conceptId).regionId, pending.recovery ? 'recovery' : 'retry', [{ question: q, type: pending.recovery ? 'recovery' : 'retry' }]);
    });
  }
  startReview(id) {
    this.requireAvatar(id);
    this.ensureDiscovery(id);
    return this.transaction(() => {
      const active = this.active(id);
      if (active) return this.present(active);
      const due = this.all('SELECT * FROM learning WHERE player_id=? AND next_review_at<=? ORDER BY next_review_at', id, this.now());
      const items = due.map(l => {
        const grade = this.gradesFor(id, l.concept_id)[0] ?? this.cardRow(id, l.concept_id)?.grade;
        const selected = availableGrades(l.concept_id).includes(grade) ? grade : availableGrades(l.concept_id)[0];
        const q = this.chooseQuestion(id, l.concept_id, selected);
        const last = this.lastExposure(id, l.concept_id) ?? l.discovered_at;
        return q ? { question: q, type: 'review', recallEligible: this.now() - last >= RULES.firstReviewDelay } : null;
      }).filter(Boolean).slice(0, 5);
      if (!items.length) fail('NO_REVIEWS', '아직 예정된 복습이 없어요. 학습 노트에서 다음 시간을 확인할 수 있어요.', 409);
      return this.makeSession(id, conceptById.get(items[0].question.conceptId).regionId, 'review', items);
    });
  }
  present(s) {
    const items = JSON.parse(s.items_json), item = items[s.step];
    let current = null;
    if (item) {
      const c = conceptById.get(item.conceptId), q = item.question ?? legacyQuestion(item.conceptId, item.variant);
      current = { step: s.step, questionId: q.id, conceptId: c.id, title: c.title, regionId: c.regionId, type: item.type, difficulty: q.difficulty, format: q.format, unit: q.unit ?? '', prompt: q.prompt, ...(q.assumptions ? { assumptions: q.assumptions } : {}), ...(q.choices ? { choices: q.choices } : {}), answer: item.answer };
      if (item.answer !== null) Object.assign(current, { ...(q.choices ? { correct: q.correct } : {}), expectedAnswer: q.format === 'short_answer' ? q.acceptedAnswers[0] : q.choices[q.correct], isCorrect: isCorrect(q, item.answer), summary: c.summary, explanation: q.explanation, source: q.source });
    }
    return { id: s.id, regionId: s.region_id, mode: s.mode, status: s.status, contentVersion: s.content_version, step: s.step, count: items.length, current, rewards: items.filter(i => i.acknowledged).map(i => ({ conceptId: i.conceptId, title: conceptById.get(i.conceptId).title, regionId: conceptById.get(i.conceptId).regionId, difficulty: i.question?.difficulty ?? 'legacy', type: i.type, ...i.reward })) };
  }
  answer(id, sid, step, answer) {
    return this.transaction(() => {
      const s = this.session(id, sid), items = JSON.parse(s.items_json);
      if (!Number.isInteger(step) || step < 0 || step >= items.length) fail('INVALID_STEP', '문항 번호가 올바르지 않아요.');
      if (step < s.step || s.status !== 'active') return this.present(s);
      if (step !== s.step) fail('STALE_STEP', '현재 문항부터 이어주세요.', 409);
      const item = items[step], q = item.question ?? legacyQuestion(item.conceptId, item.variant);
      if (item.answer !== null) return this.present(s);
      if (q.format === 'short_answer') {
        if (typeof answer !== 'string' || !answer.trim() || answer.length > 120) fail('INVALID_ANSWER', '답을 120자 이내로 적어주세요.');
      } else if (!Number.isInteger(answer) || answer < 0 || answer >= q.choices.length) fail('INVALID_CHOICE', '답을 골라주세요.');
      item.answer = answer;
      item.answeredAt = this.now();
      if (item.type === 'review') item.recallEligible = this.now() - (this.lastExposure(id, item.conceptId) ?? this.now()) >= RULES.firstReviewDelay;
      if (item.attemptId) {
        const attempt = this.one('SELECT * FROM question_attempts WHERE id=?', item.attemptId);
        if (attempt.token_state === 'reserved') {
          this.run('UPDATE retry_wallet SET reserved=reserved-1,spent=spent+1 WHERE player_id=? AND day=?', id, attempt.day);
          this.run("UPDATE question_attempts SET token_state='spent' WHERE id=?", item.attemptId);
        }
        this.run('UPDATE question_attempts SET verdict=? WHERE id=?', isCorrect(q, answer) ? 1 : 0, item.attemptId);
      }
      this.expose(id, item.conceptId, item.type !== 'review');
      this.run('UPDATE sessions SET items_json=? WHERE id=?', JSON.stringify(items), sid);
      return this.present(this.session(id, sid));
    });
  }
  award(id, key, kind, points, xp) {
    const result = this.run('INSERT OR IGNORE INTO ledger(player_id,event_key,kind,points,xp,day,created_at) VALUES(?,?,?,?,?,?,?)', id, key, kind, points, xp, serviceDay(this.now()), this.now());
    if (result.changes) this.run('UPDATE players SET points=points+?,xp=xp+? WHERE id=?', points, xp, id);
    return Boolean(result.changes);
  }
  acknowledge(id, sid, step) {
    return this.transaction(() => {
      const s = this.session(id, sid), items = JSON.parse(s.items_json);
      if (!Number.isInteger(step) || step < 0 || step >= items.length) fail('INVALID_STEP', '문항 번호가 올바르지 않아요.');
      if (step < s.step || s.status !== 'active') return this.present(s);
      if (step !== s.step) fail('STALE_STEP', '현재 문항부터 이어주세요.', 409);
      const item = items[step], q = item.question ?? legacyQuestion(item.conceptId, item.variant);
      if (item.answer === null) fail('ANSWER_FIRST', '답을 먼저 선택해주세요.', 409);
      const correct = isCorrect(q, item.answer);
      this.expose(id, item.conceptId, item.type !== 'review');
      let base = 0, bonus = 0, xp = 0, acquired = false, upgraded = false, recalled = false;
      const oldCard = this.cardRow(id, item.conceptId);
      if (item.type !== 'practice') {
        const inserted = this.run('INSERT OR IGNORE INTO learning(player_id,concept_id,discovered_at,first_answer,next_review_at) VALUES(?,?,?,?,?)', id, item.conceptId, this.now(), correct ? 1 : 0, this.now() + RULES.firstReviewDelay);
        if (inserted.changes && this.award(id, 'discover:' + item.conceptId, 'new', RULES.newPoints, RULES.newXp)) { base = RULES.newPoints; xp = RULES.newXp; }
        if (item.type === 'review') {
          const l = this.one('SELECT * FROM learning WHERE player_id=? AND concept_id=?', id, item.conceptId);
          const count = this.one("SELECT COUNT(*) AS n FROM ledger WHERE player_id=? AND day=? AND kind='review'", id, serviceDay(this.now())).n;
          const key = 'review:' + item.conceptId + ':' + serviceDay(this.now());
          if (count < 5 && this.award(id, key, 'review', RULES.reviewPoints, RULES.reviewXp)) {
            base += RULES.reviewPoints; xp += RULES.reviewXp;
            if (correct && this.award(id, key + ':correct', 'correct', RULES.reviewBonus, 0)) bonus = RULES.reviewBonus;
          }
          recalled = correct && Boolean(item.recallEligible);
          this.run('UPDATE learning SET review_count=review_count+1,recall_successes=recall_successes+?,recalled_at=?,needs_review=?,last_reviewed_at=?,next_review_at=? WHERE player_id=? AND concept_id=?', recalled ? 1 : 0, recalled ? item.answeredAt ?? this.now() : l.recalled_at, recalled ? 0 : correct ? l.needs_review : 1, this.now(), this.now() + (correct ? (recalled ? (l.recall_successes ? 14 : 7) * DAY : RULES.firstReviewDelay) : DAY), id, item.conceptId);
        }
        if (correct) {
          if (!oldCard) {
            this.run('INSERT INTO cards(player_id,concept_id,grade,acquired_at,upgraded_at) VALUES(?,?,?,?,?)', id, item.conceptId, q.difficulty, this.now(), this.now()); acquired = true;
          } else if (rank(q.difficulty) > rank(oldCard.grade)) {
            this.run('UPDATE cards SET grade=?,upgraded_at=? WHERE player_id=? AND concept_id=?', q.difficulty, this.now(), id, item.conceptId); upgraded = true;
          }
          if (bonus) this.run('INSERT OR IGNORE INTO ledger(player_id,event_key,kind,points,xp,day,created_at) VALUES(?,?,?,?,?,?,?)', id, 'grade:' + item.conceptId + ':' + q.difficulty, 'grade-pass', 0, 0, serviceDay(this.now()), this.now());
          else if (this.award(id, 'grade:' + item.conceptId + ':' + q.difficulty, 'grade-pass', RULES.correctBonus, 0)) bonus = RULES.correctBonus;
          if (acquired || upgraded) this.event(id, acquired ? 'card_won' : 'card_upgraded', conceptById.get(item.conceptId).regionId, item.conceptId);
        }
      }
      item.reward = { base, bonus, points: base + bonus, xp, correct, card: acquired, upgraded, grade: item.type === 'practice' ? oldCard?.grade ?? null : this.cardRow(id, item.conceptId)?.grade ?? null, recalled };
      item.acknowledged = true;
      if (item.attemptId) this.run('UPDATE question_attempts SET acknowledged_at=? WHERE id=?', this.now(), item.attemptId);
      const next = step + 1, done = next >= items.length;
      this.run('UPDATE sessions SET items_json=?,step=?,status=?,completed_at=? WHERE id=?', JSON.stringify(items), next, done ? 'complete' : 'active', done ? this.now() : null, sid);
      if (done) this.event(id, s.mode === 'discovery' ? 'daily_completed' : 'session_completed', s.region_id);
      return this.present(this.session(id, sid));
    });
  }
  cancelRetry(id, sid) {
    return this.transaction(() => {
      const s = this.session(id, sid), items = JSON.parse(s.items_json), item = items[s.step];
      if (s.status !== 'active') return this.state(id);
      if (s.mode !== 'retry' || !item || item.answer !== null) fail('CANNOT_CANCEL', '답을 제출한 뒤에는 해설까지 마쳐주세요.', 409);
      const a = this.one('SELECT * FROM question_attempts WHERE id=?', item.attemptId);
      if (a.token_state === 'reserved') this.run('UPDATE retry_wallet SET reserved=reserved-1 WHERE player_id=? AND day=?', id, a.day);
      this.run("UPDATE question_attempts SET cancelled=1,token_state='released' WHERE id=?", a.id);
      this.run("UPDATE sessions SET status='cancelled' WHERE id=?", sid);
      return this.state(id);
    });
  }
  card(id, conceptId, read = false) {
    const state = this.state(id), card = state.collection.find(c => c.id === conceptId);
    if (!card) fail('NOT_FOUND', '카드를 찾을 수 없어요.', 404);
    if (!read || !card.learned) return card;
    const active = this.active(id);
    if (active && JSON.parse(active.items_json).some(i => i.conceptId === conceptId && i.type === 'review' && i.answer === null)) fail('REVIEW_IN_PROGRESS', '먼저 진행 중인 복습에 답한 뒤 해설을 볼 수 있어요.', 409);
    const answeredReview = active && JSON.parse(active.items_json).some(i => i.conceptId === conceptId && i.type === 'review' && i.answer !== null && !i.acknowledged);
    this.expose(id, conceptId, !answeredReview);
    const c = conceptById.get(conceptId);
    return { ...card, nextReviewAt: this.one('SELECT next_review_at FROM learning WHERE player_id=? AND concept_id=?', id, conceptId).next_review_at, summary: c.summary, explanation: c.explanation, source: c.source };
  }
  purchase(id, itemId) {
    const item = catalog.find(i => i.id === itemId);
    if (!item) fail('INVALID_ITEM', '존재하지 않는 물건이에요.');
    return this.transaction(() => {
      if (this.one('SELECT 1 FROM inventory WHERE player_id=? AND item_id=?', id, itemId)) return this.state(id);
      if (this.player(id).points < item.price) fail('INSUFFICIENT_POINTS', '포인트가 부족해요. 학습을 마치면 더 모을 수 있어요.', 409);
      this.run('INSERT INTO inventory(player_id,item_id,acquired_at) VALUES(?,?,?)', id, itemId, this.now());
      this.award(id, 'purchase:' + itemId, 'purchase', -item.price, 0);
      return this.state(id);
    });
  }
  equip(id, slot, itemId) {
    if (!['outfit', 'accessory'].includes(slot)) fail('INVALID_SLOT', '꾸미기 종류를 확인해주세요.');
    const reset = (slot === 'outfit' && itemId === 'base') || (slot === 'accessory' && itemId === null);
    if (!reset && (!catalog.some(i => i.id === itemId && i.slot === slot) || !this.one('SELECT 1 FROM inventory WHERE player_id=? AND item_id=?', id, itemId))) fail('NOT_OWNED', '먼저 구입한 물건만 착용할 수 있어요.', 409);
    this.run('UPDATE players SET ' + slot + '=? WHERE id=?', itemId, id);
    return this.state(id);
  }
  export(id) {
    return { exportedAt: new Date(this.now()).toISOString(), ...this.state(id), learning: this.all('SELECT concept_id,discovered_at,first_answer,next_review_at,review_count,recall_successes,recalled_at,needs_review,last_reviewed_at FROM learning WHERE player_id=?', id), history: this.all('SELECT event_key,kind,points,xp,day,created_at FROM ledger WHERE player_id=? ORDER BY created_at', id), activity: this.all('SELECT event,region_id,concept_id,day,created_at FROM activity WHERE player_id=? ORDER BY id', id) };
  }
}
