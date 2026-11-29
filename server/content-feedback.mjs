import { randomUUID } from 'node:crypto';
import { GameError } from './game.mjs';
import { serviceDay } from './content.mjs';

export function installContentFeedback(game) {
  game.db.exec(`CREATE TABLE IF NOT EXISTS content_feedback(
    id TEXT PRIMARY KEY,player_id TEXT NOT NULL REFERENCES players(id),card_id TEXT NOT NULL,
    request_id TEXT NOT NULL,reason TEXT NOT NULL,message TEXT NOT NULL CHECK(length(message)<=600),
    day TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(player_id,request_id)
  )`);
}
export function submitContentFeedback(game, playerId, cardId, body) {
  const fail = (code, message, status = 400) => {
    throw new GameError(code, message, status);
  };
  if (
    !body ||
    !['unclear', 'correction', 'difficulty', 'other'].includes(body.reason) ||
    typeof body.message !== 'string' ||
    [...body.message].length > 600 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body.message) ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(body.requestId ?? '')
  )
    fail('INVALID_FEEDBACK', '의견의 종류를 고르고 600자 이내로 적어주세요.');
  if (!game.explorationCatalog.byId.has(cardId)) fail('NOT_FOUND', '카드를 찾을 수 없어요.', 404);
  const last = game.lastEncounter(playerId, cardId);
  if (!game.ownedCard(playerId, cardId) && !['won', 'lost', 'revealed'].includes(last?.phase))
    fail('FEEDBACK_NOT_VISIBLE', '먼저 문제와 해설을 확인한 뒤 의견을 남겨주세요.', 403);
  return game.transaction(() => {
    const previous = game.one(
      'SELECT id,card_id,reason,message FROM content_feedback WHERE player_id=? AND request_id=?',
      playerId,
      body.requestId,
    );
    const message = body.message.normalize('NFC').trim();
    if ([...message].length > 600) fail('INVALID_FEEDBACK', '의견은 600자 이내로 적어주세요.');
    if (previous) {
      if (
        previous.card_id !== cardId ||
        previous.reason !== body.reason ||
        previous.message !== message
      )
        fail('FEEDBACK_CHANGED', '이미 남긴 의견이에요. 새로운 의견은 다시 작성해주세요.', 409);
      return { accepted: true, id: previous.id };
    }
    const today = serviceDay(game.now());
    const count = game.one(
      'SELECT COUNT(*) AS n FROM content_feedback WHERE player_id=? AND day=?',
      playerId,
      today,
    ).n;
    if (count >= 10)
      fail('FEEDBACK_LIMIT', '오늘은 의견을 충분히 남겨주셨어요. 내일 다시 남길 수 있어요.', 429);
    const id = randomUUID();
    game.run(
      'INSERT INTO content_feedback(id,player_id,card_id,request_id,reason,message,day,created_at) VALUES(?,?,?,?,?,?,?,?)',
      id,
      playerId,
      cardId,
      body.requestId,
      body.reason,
      message,
      today,
      game.now(),
    );
    return { accepted: true, id };
  });
}
