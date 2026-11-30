export const MAX_SNAPSHOT_BYTES = 1_500_000;
const key = 'vereum-private-v1';

export class SnapshotError extends Error {
  constructor(code, message, status = 503) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function bytes(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (Array.isArray(value)) return new Uint8Array(value);
  throw new SnapshotError('STORAGE_FORMAT', '저장된 기록을 확인할 수 없어요.');
}
async function checksum(data) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest, (value) => value.toString(16).padStart(2, '0')).join('');
}

/** Compare-and-swap protects the complete native game transaction across isolates.
 * This bounded adapter is for the owner-private pilot, not an unbounded public DB.
 */
export async function withSnapshot(storage, createGame, operation, { attempts = 4 } = {}) {
  if (!storage?.prepare || !storage?.batch)
    throw new SnapshotError('STORAGE_UNAVAILABLE', '기록 저장소에 연결하지 못했어요.');
  // A primary read avoids showing stale private records after a write or recovery.
  const database =
    typeof storage.withSession === 'function' ? storage.withSession('first-primary') : storage;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const previous = await database
      .prepare('SELECT revision,payload,checksum FROM vereum_hosted_state WHERE id=?')
      .bind(key)
      .first();
    const input = previous ? bytes(previous.payload) : undefined;
    if (input && (await checksum(input)) !== previous.checksum)
      throw new SnapshotError('STORAGE_INTEGRITY', '기록 무결성 확인이 필요해요.');
    let game;
    let next;
    let result;
    let unchanged = false;
    try {
      game = createGame(input);
      result = operation(game);
      if (result && typeof result.then === 'function')
        throw new TypeError('Hosted game operations must finish synchronously');
      unchanged = Boolean(previous) && game.db.hasChanges?.() === false;
      if (!unchanged) next = game.db.snapshot();
    } finally {
      game?.close();
    }
    if (unchanged) return result;
    if (next.length > MAX_SNAPSHOT_BYTES)
      throw new SnapshotError('STORAGE_CAPACITY', '검증 배포의 기록 용량에 도달했어요.', 507);
    const digest = await checksum(next);
    if (previous && digest === previous.checksum) return result;
    const revision = previous ? previous.revision + 1 : 1;
    const time = Date.now();
    const write = previous
      ? database
          .prepare(
            'UPDATE vereum_hosted_state SET revision=?,payload=?,checksum=?,updated_at=? WHERE id=? AND revision=?',
          )
          .bind(revision, next, digest, time, key, previous.revision)
      : database
          .prepare(
            'INSERT OR IGNORE INTO vereum_hosted_state(id,revision,payload,checksum,updated_at) VALUES(?,?,?,?,?)',
          )
          .bind(key, revision, next, digest, time);
    const snapshot = database
      .prepare(
        'INSERT OR IGNORE INTO vereum_hosted_backups(revision,payload,checksum,created_at) SELECT revision,payload,checksum,updated_at FROM vereum_hosted_state WHERE id=? AND revision=? AND changes()=1',
      )
      .bind(key, revision);
    const prune = database.prepare(
      'DELETE FROM vereum_hosted_backups WHERE revision NOT IN (SELECT revision FROM vereum_hosted_backups ORDER BY revision DESC LIMIT 8)',
    );
    const committed = await database.batch([write, snapshot, prune]);
    if (committed[0]?.success && committed[0]?.meta?.changes === 1) return result;
  }
  throw new SnapshotError('STORAGE_CONFLICT', '다른 요청이 저장 중이에요. 다시 시도해주세요.', 409);
}
