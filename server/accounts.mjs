// 이메일 계정. 손님(guest) 기록에 이메일·비밀번호를 붙여요. 기록의 주인은 그대로 players.id 하나예요.
// 비밀번호는 기기 밖으로 나오지 않아요. 비밀번호 열쇠·복구 코드·세션 토큰은 해시만 저장해요.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { GameError } from './game.mjs';

const SESSION_LIFE = 365 * 86400000;
const MAX_SESSIONS = 10;
const digest = (value) => createHash('sha256').update(value).digest('hex');
const fail = (code, message, status = 400) => {
  throw new GameError(code, message, status);
};

export function installAccounts(game) {
  game.db.exec(`CREATE TABLE IF NOT EXISTS accounts(
    player_id TEXT PRIMARY KEY REFERENCES players(id), email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL,
    consented_at INTEGER NOT NULL, created_at INTEGER NOT NULL, email_verified_at INTEGER
  ); CREATE TABLE IF NOT EXISTS account_sessions(
    token_hash TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id),
    created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
  ); CREATE INDEX IF NOT EXISTS account_sessions_by_player ON account_sessions(player_id);
  CREATE TABLE IF NOT EXISTS account_attempts(
    key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL
  );`);
}

// ---- 비밀번호 열쇠 --------------------------------------------------------------------------

// 무거운 계산은 기기에서 끝내고(public/edition/password-key.js) 256비트 열쇠만 받아요. 호스팅 Worker의 무료 CPU
// 한도로는 서버에서 scrypt를 돌릴 수 없었어요. 열쇠를 그대로 저장하면 DB를 본 사람이 로그인할 수 있어서 한 번 더 해시해요.
const hashKey = (key, salt = randomBytes(16).toString('hex')) => `key1$${salt}$${digest(`${salt}:${key}`)}`;
const keyMatches = (key, stored) =>
  Boolean(stored) && timingSafeEqual(Buffer.from(hashKey(key, stored.split('$')[1])), Buffer.from(stored));
function readKey(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value))
    fail('INVALID_KEY', '앱을 새로 열고 다시 해 주세요.');
  return value;
}

function readEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/.test(email))
    fail('INVALID_EMAIL', '이메일 주소를 확인해 주세요.');
  return email;
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const newRecoveryCode = () =>
  Array.from(randomBytes(20), (byte) => ALPHABET[byte % 32]).join('').match(/.{5}/g).join('-');
const recoveryDigest = (value) =>
  digest(typeof value === 'string' ? value.slice(0, 64).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1') : '');

// ---- 시도 제한: 실패도 DB에 남아야 해서 거래(transaction) 밖에서 세요 -----------------------

// shortcut: 전체 분당 60회는 모두가 나눠 써요. 공개 출시 때는 접속 주소별 제한을 앞단에 더해요.
function spend(game, key, max, windowMs) {
  const time = game.now();
  game.run('DELETE FROM account_attempts WHERE until<=?', time);
  game.run(
    'INSERT INTO account_attempts(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',
    key,
    time + windowMs,
  );
  if (game.one('SELECT count FROM account_attempts WHERE key=?', key).count > max)
    fail('TOO_MANY_ATTEMPTS', '시도가 많아요. 잠시 뒤에 다시 해 주세요.', 429);
}
export const emailDigest = (value) => digest(readEmail(value));
const emailKey = (email) => 'email:' + digest(email);
function spendFor(game, email) {
  spend(game, 'all', 60, 60_000);
  spend(game, emailKey(email), 8, 15 * 60_000);
}
const forgive = (game, email) => game.run('DELETE FROM account_attempts WHERE key=?', emailKey(email));

// ---- 세션 ---------------------------------------------------------------------------------

function openSession(game, playerId) {
  const token = randomBytes(32).toString('hex'), time = game.now();
  game.run('DELETE FROM account_sessions WHERE expires_at<=?', time);
  game.run('INSERT INTO account_sessions VALUES(?,?,?,?)', digest(token), playerId, time, time + SESSION_LIFE);
  game.run(
    `DELETE FROM account_sessions WHERE player_id=? AND token_hash NOT IN(
      SELECT token_hash FROM account_sessions WHERE player_id=? ORDER BY created_at DESC,rowid DESC LIMIT ?)`,
    playerId,
    playerId,
    MAX_SESSIONS,
  );
  return token;
}
export const accountSession = (game, token) =>
  game.one('SELECT player_id FROM account_sessions WHERE token_hash=? AND expires_at>?', digest(token), game.now())
    ?.player_id ?? null;

// 손님 쿠키로는 더 못 들어오게 해요(가입 뒤에는 세션으로만).
const retireGuestToken = (game, playerId) =>
  game.run('UPDATE players SET token_hash=? WHERE id=?', digest(randomBytes(32)), playerId);
function revokeAll(game, playerId) {
  game.run('DELETE FROM account_sessions WHERE player_id=?', playerId);
  game.run('DELETE FROM record_recovery_claims WHERE player_id=?', playerId);
  game.run('DELETE FROM record_recovery_keys WHERE player_id=?', playerId);
  retireGuestToken(game, playerId);
}

const accountOf = (game, playerId) => game.one('SELECT * FROM accounts WHERE player_id=?', playerId);
const requireAccount = (game, playerId) =>
  accountOf(game, playerId) ?? fail('SIGN_IN_REQUIRED', '로그인한 뒤에 할 수 있어요.', 401);
export function accountStatus(game, playerId) {
  const row = accountOf(game, playerId);
  return { account: row ? { email: row.email, createdAt: row.created_at } : null };
}

export const visitorFacts = (game, playerId) => ({
  signedIn: Boolean(accountOf(game, playerId)),
  cards: game.one('SELECT COUNT(*) AS n FROM explore_cards WHERE player_id=?', playerId).n,
});
// 이 기기에 손님으로 모은 카드가 있으면, 다른 계정으로 바꾸기 전에 꼭 물어봐요.
function confirmLeavingGuest(game, playerId, targetId, body) {
  if (playerId === targetId || body.leaveGuest === true) return;
  const { signedIn, cards: n } = game.visitor ?? visitorFacts(game, playerId); // 호스팅: 손님 기록은 다른 저장소에 있어요.
  if (signedIn) return;
  if (n)
    fail(
      'GUEST_RECORDS',
      `이 기기에서 모은 카드 ${n}장은 계정으로 옮겨지지 않아요. 로그인하면 이 기기에서 다시 볼 수 없어요.`,
      409,
    );
}

// ---- 요청 ---------------------------------------------------------------------------------
// 돌려주는 session: 문자열이면 새 쿠키, null이면 쿠키 지우기.

export function signUp(game, playerId, body) {
  const email = readEmail(body.email), key = readKey(body.key);
  if (body.agree !== true) fail('CONSENT_REQUIRED', '만 14세 이상 확인과 개인정보 안내에 동의해 주세요.');
  if (accountOf(game, playerId)) fail('ALREADY_SIGNED_UP', '이미 계정에 연결된 기록이에요.', 409);
  spendFor(game, email);
  const recoveryCode = newRecoveryCode(), passwordHash = hashKey(key);
  return game.transaction(() => {
    if (game.emailTaken || game.one('SELECT 1 FROM accounts WHERE email=?', email))
      fail('EMAIL_TAKEN', '이미 가입한 이메일이에요. 로그인해 주세요.', 409);
    game.run(
      'INSERT INTO accounts(player_id,email,password_hash,recovery_hash,consented_at,created_at) VALUES(?,?,?,?,?,?)',
      playerId,
      email,
      passwordHash,
      recoveryDigest(recoveryCode),
      game.now(),
      game.now(),
    );
    revokeAll(game, playerId);
    return { value: { ...accountStatus(game, playerId), recoveryCode }, session: openSession(game, playerId) };
  });
}

export function logIn(game, playerId, body) {
  const email = readEmail(body.email), key = readKey(body.key);
  spendFor(game, email);
  const row = game.one('SELECT player_id,password_hash FROM accounts WHERE email=?', email);
  if (!keyMatches(key, row?.password_hash))
    fail('LOGIN_FAILED', '이메일이나 비밀번호가 맞지 않아요.', 401);
  forgive(game, email);
  confirmLeavingGuest(game, playerId, row.player_id, body);
  return { value: accountStatus(game, row.player_id), session: openSession(game, row.player_id) };
}

export function logOut(game, playerId, token) {
  // 손님은 로그아웃하면 기록을 되찾을 길이 없어서 막아요.
  requireAccount(game, playerId);
  game.run('DELETE FROM account_sessions WHERE token_hash=?', digest(token));
  // 옛 복구키로 들어온 쿠키는 players에 있어서 함께 끊어요.
  if (game.one('SELECT 1 FROM players WHERE id=? AND token_hash=?', playerId, digest(token)))
    retireGuestToken(game, playerId);
  return { value: { signedOut: true }, session: null };
}

// 비밀번호가 바뀌면 다른 기기는 모두 로그아웃되고, 복구 코드도 새로 나와요.
function replacePassword(game, playerId, key) {
  const recoveryCode = newRecoveryCode(), passwordHash = hashKey(key);
  return game.transaction(() => {
    game.run(
      'UPDATE accounts SET password_hash=?,recovery_hash=? WHERE player_id=?',
      passwordHash,
      recoveryDigest(recoveryCode),
      playerId,
    );
    revokeAll(game, playerId);
    return { value: { ...accountStatus(game, playerId), recoveryCode }, session: openSession(game, playerId) };
  });
}
function verifyOwner(game, playerId, value) {
  const row = requireAccount(game, playerId), key = readKey(value);
  spendFor(game, row.email);
  if (!keyMatches(key, row.password_hash))
    fail('WRONG_PASSWORD', '지금 비밀번호가 맞지 않아요.', 403);
  forgive(game, row.email);
}
export function changePassword(game, playerId, body) {
  requireAccount(game, playerId);
  const next = readKey(body.nextKey);
  verifyOwner(game, playerId, body.key);
  return replacePassword(game, playerId, next);
}
export function resetPassword(game, playerId, body) {
  const email = readEmail(body.email), next = readKey(body.nextKey);
  spendFor(game, email);
  const row = game.one(
    'SELECT player_id FROM accounts WHERE email=? AND recovery_hash=?',
    email,
    recoveryDigest(body.code),
  );
  if (!row) fail('RESET_FAILED', '이메일이나 복구 코드가 맞지 않아요.', 401);
  forgive(game, email);
  confirmLeavingGuest(game, playerId, row.player_id, body);
  return replacePassword(game, row.player_id, next);
}

// 계정과 학습 기록을 모두 지워요. player_id가 있는 표를 찾아서 지우니 새 표가 생겨도 빠지지 않아요.
export function deleteAccount(game, playerId, body) {
  if (body.confirm !== true) fail('CONFIRM_REQUIRED', '지우면 되돌릴 수 없다는 안내를 확인해 주세요.');
  verifyOwner(game, playerId, body.key);
  return game.transaction(() => {
    game.db.exec('PRAGMA defer_foreign_keys=ON');
    game.run('DELETE FROM edition_round_items WHERE round_id IN(SELECT id FROM edition_rounds WHERE player_id=?)', playerId);
    for (const { name } of game.all("SELECT name FROM sqlite_master WHERE type='table'"))
      if (game.all(`PRAGMA table_info("${name}")`).some((column) => column.name === 'player_id'))
        game.run(`DELETE FROM "${name}" WHERE player_id=?`, playerId);
    game.run('DELETE FROM players WHERE id=?', playerId);
    return { value: { deleted: true }, session: null };
  });
}
