import { randomBytes, createHash } from 'node:crypto';
import { GameError } from './game.mjs';

const LIFETIME = 180 * 86400000;
const digest = (value) => createHash('sha256').update(value).digest('hex');
const cleanKey = (value) => (typeof value === 'string' ? value.replace(/\s+/gu, '') : '');
export const recoveryKeyDigest = (value) => digest(cleanKey(value));
export function installRecordRecovery(game) {
  game.db.exec(`CREATE TABLE IF NOT EXISTS record_recovery_keys(
    player_id TEXT PRIMARY KEY REFERENCES players(id),
    key_hash TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  ); CREATE TABLE IF NOT EXISTS record_recovery_claims(
    token_hash TEXT PRIMARY KEY,player_id TEXT NOT NULL REFERENCES players(id),
    key_hash TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL
  ); CREATE INDEX IF NOT EXISTS recovery_claims_by_player ON record_recovery_claims(player_id);`);
}
export function recoveryStatus(game, playerId) {
  const row = game.one(
    'SELECT created_at,expires_at,used_at FROM record_recovery_keys WHERE player_id=?',
    playerId,
  );
  return {
    configured: Boolean(row && row.used_at === null && row.expires_at > game.now()),
    expiresAt: row?.expires_at ?? null,
    createdAt: row?.created_at ?? null,
    lastRecoveredAt: row?.used_at ?? null,
  };
}
export function issueRecoveryKey(game, playerId, body) {
  if (body?.confirm !== true)
    throw new GameError(
      'CONFIRM_REQUIRED',
      '기존 복구키가 있다면 사용할 수 없게 돼요. 안내를 확인한 뒤 만들어주세요.',
      400,
    );
  if (!game.player(playerId).avatar)
    throw new GameError('SETUP_REQUIRED', '탐험가를 정한 뒤 복구키를 만들 수 있어요.', 409);
  const key = 'VRM1-' + randomBytes(32).toString('base64url');
  const createdAt = game.now(),
    expiresAt = createdAt + LIFETIME;
  game.transaction(() => {
    game.run(
      `INSERT INTO record_recovery_keys(player_id,key_hash,created_at,expires_at,used_at)
    VALUES(?,?,?,?,NULL) ON CONFLICT(player_id) DO UPDATE SET
    key_hash=excluded.key_hash,created_at=excluded.created_at,expires_at=excluded.expires_at,used_at=NULL`,
      playerId,
      digest(key),
      createdAt,
      expiresAt,
    );
    game.run('DELETE FROM record_recovery_claims WHERE player_id=?', playerId);
  });
  return { key, createdAt, expiresAt };
}
export function recoverRecords(game, body) {
  if (body?.confirm !== true)
    throw new GameError(
      'CONFIRM_REQUIRED',
      '이 기기의 연결 기록이 바뀐다는 안내를 먼저 확인해주세요.',
      400,
    );
  const key = cleanKey(body.key);
  const bad = () =>
    new GameError(
      'INVALID_RECOVERY',
      '복구키를 확인해주세요. 잘못됐거나 만료되었거나 이미 사용한 키예요.',
      404,
    );
  if (!/^VRM1-[A-Za-z0-9_-]{43}$/.test(key)) throw bad();
  return game.transaction(() => {
    const row = game.one(
      'SELECT player_id,expires_at,used_at FROM record_recovery_keys WHERE key_hash=?',
      digest(key),
    );
    if (!row || row.used_at !== null || row.expires_at <= game.now()) throw bad();
    const token = randomBytes(32).toString('hex');
    game.run('DELETE FROM record_recovery_claims WHERE expires_at<=?', game.now());
    game.run(
      `DELETE FROM record_recovery_claims WHERE token_hash IN(
      SELECT token_hash FROM record_recovery_claims WHERE player_id=? ORDER BY created_at DESC,rowid DESC LIMIT -1 OFFSET 7)`,
      row.player_id,
    );
    game.run(
      'INSERT INTO record_recovery_claims(token_hash,player_id,key_hash,created_at,expires_at) VALUES(?,?,?,?,?)',
      digest(token),
      row.player_id,
      digest(key),
      game.now(),
      game.now() + 10 * 60000,
    );
    return { playerId: row.player_id, token };
  });
}

// Revoke only after a request proves the new cookie reached the browser.
export function acceptRecoveryClaim(game, token) {
  const hash = digest(token);
  if (
    !game.one(
      'SELECT 1 FROM record_recovery_claims WHERE token_hash=? AND expires_at>?',
      hash,
      game.now(),
    )
  )
    return null;
  return game.transaction(() => {
    const claim = game.one(
      `SELECT c.player_id FROM record_recovery_claims c
      JOIN record_recovery_keys k ON k.player_id=c.player_id AND k.key_hash=c.key_hash
      WHERE c.token_hash=? AND c.expires_at>? AND k.expires_at>? AND k.used_at IS NULL`,
      hash,
      game.now(),
      game.now(),
    );
    if (!claim) return null;
    game.run('UPDATE players SET token_hash=? WHERE id=?', hash, claim.player_id);
    game.run(
      'UPDATE record_recovery_keys SET used_at=? WHERE player_id=?',
      game.now(),
      claim.player_id,
    );
    game.run('DELETE FROM record_recovery_claims WHERE player_id=?', claim.player_id);
    return claim.player_id;
  });
}

// Anonymous recovery has a separate, bounded budget. Forwarded IP headers are never trusted.
export function recoveryLimiter(now = Date.now) {
  const buckets = new Map();
  return (address) => {
    const time = now();
    for (const [key, bucket] of buckets) if (bucket.until <= time) buckets.delete(key);
    const bucket = buckets.get(address) ?? { count: 0, until: time + 60000 };
    if (bucket.count >= 8) return false;
    if (buckets.size >= 2048 && !buckets.has(address)) return false;
    bucket.count++;
    buckets.set(address, bucket);
    return true;
  };
}
