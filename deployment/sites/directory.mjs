// 모두가 함께 쓰는 D1 목록. 기록은 없고, 열쇠의 해시로 어느 사람의 저장소인지 찾기만 해요. 권한은 그 저장소가 확인해요.
import { createHash } from 'node:crypto';
import { emailDigest } from '../../server/accounts.mjs';
import { recoveryKeyDigest } from '../../server/record-recovery.mjs';
import { GameError } from '../../server/game.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');
export const tokenKey = (token) => 't:' + sha(token);
export const recoveryKey = (value) => 'r:' + recoveryKeyDigest(value);
export function emailKey(value) {
  try {
    return 'e:' + emailDigest(value);
  } catch (error) {
    if (error instanceof GameError) return null; // 잘못된 주소는 뒤에서 게임 코드가 안내해요.
    throw error;
  }
}

// 아무것도 하지 않은 손님은 저장하지 않아요. 같은 쿠키면 저장 전과 뒤의 기록 id가 같도록 쿠키에서 만들어요.
export function playerIdFor(token) {
  const hex = sha('vereum-player:' + token);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
}

// 그 사람에게 지금 이어지는 열쇠들.
export function keysOf(game, playerId) {
  const list = (prefix, sql) => game.all(sql, playerId).map((row) => prefix + row.hash);
  return [
    ...list('t:', 'SELECT token_hash AS hash FROM players WHERE id=?'),
    ...list('t:', 'SELECT token_hash AS hash FROM account_sessions WHERE player_id=?'),
    ...list('t:', 'SELECT token_hash AS hash FROM record_recovery_claims WHERE player_id=?'),
    ...list('r:', 'SELECT key_hash AS hash FROM record_recovery_keys WHERE player_id=? AND used_at IS NULL'),
    ...game.all('SELECT email FROM accounts WHERE player_id=?', playerId).map((row) => emailKey(row.email)),
  ];
}

// 찾은 사람의 id. 모르는 열쇠는 undefined, 끊긴 쿠키는 ''예요.
export const findPlayer = async (db, key) =>
  (await db.prepare('SELECT player_id FROM vereum_keys WHERE key=?').bind(key).first())?.player_id;

export async function allow(db, key, max, windowMs, now = Date.now()) {
  const row = await db
    .prepare(
      `INSERT INTO vereum_limits(key,count,until) VALUES(?1,1,?2) ON CONFLICT(key) DO UPDATE SET
       count=CASE WHEN until<=?3 THEN 1 ELSE count+1 END, until=CASE WHEN until<=?3 THEN ?2 ELSE until END RETURNING count`,
    )
    .bind(key, now + windowMs, now)
    .first();
  return row.count <= max;
}
