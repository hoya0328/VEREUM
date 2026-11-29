import { GameError } from './game.mjs';

export function installPersonalLibrary(game) {
  game.db.exec(`CREATE TABLE IF NOT EXISTS personal_cards(
    player_id TEXT NOT NULL REFERENCES players(id),
    card_id TEXT NOT NULL,
    saved INTEGER NOT NULL DEFAULT 0 CHECK(saved IN(0,1)),
    note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=600),
    revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
    updated_at INTEGER NOT NULL,
    PRIMARY KEY(player_id,card_id)
  ); CREATE INDEX IF NOT EXISTS explore_finished_by_player
    ON explore_encounters(player_id,finished_at);`);
}

export function personalCards(game, playerId) {
  return new Map(
    game
      .all('SELECT * FROM personal_cards WHERE player_id=?', playerId)
      .map((row) => [row.card_id, row]),
  );
}

export function cardJournal(game, playerId, cardId) {
  if (!game.ownedCard(playerId, cardId))
    throw new GameError('CARD_NOT_OWNED', '모은 카드에만 저장과 메모를 남길 수 있어요.', 403);
  const row = game.one(
    'SELECT * FROM personal_cards WHERE player_id=? AND card_id=?',
    playerId,
    cardId,
  );
  return {
    saved: Boolean(row?.saved),
    note: row?.note ?? '',
    revision: row?.revision ?? 0,
    updatedAt: row?.updated_at ?? null,
  };
}

export function updateCardJournal(game, playerId, cardId, body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => !['saved', 'note', 'revision'].includes(key)) ||
    (!Object.hasOwn(body, 'saved') && !Object.hasOwn(body, 'note')) ||
    (Object.hasOwn(body, 'saved') && typeof body.saved !== 'boolean') ||
    (Object.hasOwn(body, 'note') &&
      (typeof body.note !== 'string' ||
        [...body.note].length > 600 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body.note))) ||
    (Object.hasOwn(body, 'note') && (!Number.isSafeInteger(body.revision) || body.revision < 0))
  )
    throw new GameError(
      'INVALID_JOURNAL',
      '메모는 600자까지, 저장 여부는 올바른 값으로 보내주세요.',
      400,
    );
  return game.transaction(() => {
    const current = cardJournal(game, playerId, cardId);
    const note = Object.hasOwn(body, 'note') ? body.note.normalize('NFC') : current.note;
    const saved = body.saved ?? current.saved;
    if ([...note].length > 600)
      throw new GameError('INVALID_JOURNAL', '메모는 600자까지 저장할 수 있어요.', 400);
    if (note === current.note && saved === current.saved) return current;
    if (Object.hasOwn(body, 'note') && body.revision !== current.revision)
      throw new GameError(
        'JOURNAL_CHANGED',
        '다른 화면에서 메모가 바뀌었어요. 작성 중인 내용은 남겨둘게요. 최신 메모를 확인한 뒤 다시 저장해주세요.',
        409,
      );
    game.run(
      `INSERT INTO personal_cards(player_id,card_id,saved,note,revision,updated_at)
      VALUES(?,?,?,?,?,?) ON CONFLICT(player_id,card_id) DO UPDATE SET
      saved=excluded.saved,note=excluded.note,revision=excluded.revision,updated_at=excluded.updated_at`,
      playerId,
      cardId,
      saved ? 1 : 0,
      note,
      current.revision + 1,
      game.now(),
    );
    return cardJournal(game, playerId, cardId);
  });
}
