import { DurableObject } from 'cloudflare:workers';
import { ExplorationGame } from '../../server/exploration.mjs';
import { GameError } from '../../server/game.mjs';
import { dispatchApi } from '../../server/api-routes.mjs';
import { visitorFacts } from '../../server/accounts.mjs';
import { rateOf } from '../../server/edition.mjs';
import { recordScopeFor } from '../../server/record-scope.mjs';
import { emailKey, findPlayer, keysOf } from './directory.mjs';

const RESERVED_MS = 60_000;
const missing = () => new GameError('NOT_FOUND', '이 기록을 찾을 수 없어요.', 404);

// 한 사람의 기록 전체. 같은 사람의 요청은 여기서 차례대로 처리돼서, 첫 답과 보상이 두 번 들어가지 않아요.
export class PlayerRecord extends DurableObject {
  game = null;
  syncing = Promise.resolve();

  async open(movedId) {
    this.game ??= new ExplorationGame(this.ctx.storage);
    if (movedId && !this.game.one('SELECT 1 FROM players LIMIT 1')) await this.importMoved(movedId);
    return this.game;
  }

  // 예전 한 덩어리 저장소에서 옮겨 둔 기록(scripts/move-hosted-records.mjs)을 처음 찾아왔을 때 한 번 들여와요.
  async importMoved(playerId) {
    const { results } = await this.env.DB.prepare('SELECT payload FROM vereum_moves WHERE player_id=? ORDER BY part')
      .bind(playerId)
      .all();
    const { game } = this;
    if (!results.length || game.one('SELECT 1 FROM players LIMIT 1')) return;
    game.transaction(() => {
      game.db.exec('PRAGMA defer_foreign_keys=ON');
      for (const [table, rows] of Object.entries(JSON.parse(results.map((row) => row.payload).join(''))))
        for (const row of rows) {
          const columns = Object.keys(row);
          game.run(
            `INSERT INTO "${table}"(${columns.join(',')}) VALUES(${columns.map(() => '?').join(',')})`,
            ...Object.values(row),
          );
        }
      game.db.setMeta('keys', JSON.stringify(keysOf(game, playerId)));
    });
    await this.env.DB.prepare('DELETE FROM vereum_moves WHERE player_id=?').bind(playerId).run();
  }

  /** 다른 계정으로 로그인하기 전에, 지금 기기의 기록이 누구 것이고 카드가 몇 장인지. */
  async visitor(playerId, token) {
    const game = await this.open(playerId);
    const id = game.identify(token, { create: false });
    await this.syncKeys();
    return id ? { id, ...visitorFacts(game, id) } : null;
  }

  async ownsEmail(playerId, key) {
    const game = await this.open(playerId);
    return keysOf(game, playerId).includes(key);
  }

  respond(game, call) {
    try {
      if (call.path === '/api/records/recover')
        return { status: 200, value: { recovered: true }, session: game.recoverRecordKey(call.body).token };
      const id = call.visitor?.id ?? game.identify(call.token, { create: call.create === true, id: call.playerId });
      if (!id) return { missing: true };
      if (call.method === 'POST' && call.scope !== null && call.scope !== recordScopeFor(id))
        throw new GameError('RECORD_CHANGED', '연결된 기록이 바뀌었어요. 새로 확인한 뒤 저장해주세요.', 409);
      const { value, session, headers } = dispatchApi({ ...call, game, id });
      return { status: 200, value, session, headers };
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      return { status: error.status, value: { error: { code: error.code, message: error.message } } };
    }
  }

  /** 아직 저장할 것이 없는 손님에게 화면만 보여줘요. 끝나면 모두 되돌려서 아무것도 남지 않아요. */
  async preview(call) {
    const game = await this.open();
    const undo = {};
    let result;
    try {
      game.visitor = call.visitor;
      game.transaction(() => {
        result = this.respond(game, { ...call, create: true });
        result = { ...result, value: JSON.stringify(result.value) };
        throw undo;
      });
    } catch (error) {
      if (error !== undo) throw error;
    } finally {
      game.visitor = null;
    }
    return result;
  }

  async run(call) {
    const game = await this.open(call.create ? null : call.playerId);
    const reserved = call.path === '/api/account/signup' ? emailKey(call.body.email) : null;
    const emailTaken = reserved ? !(await this.reserveEmail(reserved, call.playerId)) : false;
    const finished = [], rates = new Map();
    // 여기부터 respond가 끝날 때까지는 기다림이 없어서 다른 요청이 끼어들지 않아요.
    Object.assign(game, {
      emailTaken,
      visitor: call.visitor ?? null,
      onFinish: (cardId, solved) => finished.push({ cardId, solved }),
      sharedRate: (cardId) => {
        rates.set(cardId, null);
        return { toJSON: () => rates.get(cardId) };
      },
    });
    const result = this.respond(game, call);
    const first = finished.filter(
      ({ cardId }) =>
        game.one("SELECT COUNT(*) AS n FROM explore_encounters WHERE card_id=? AND phase IN('won','lost','revealed')", cardId).n === 1,
    );
    await this.syncKeys();
    if (reserved && !emailTaken && !keysOf(game, call.playerId).includes(reserved))
      await this.env.DB.prepare('DELETE FROM vereum_keys WHERE key=? AND player_id=?').bind(reserved, call.playerId).run();
    if (!game.one('SELECT 1 FROM players LIMIT 1') && !result.missing) {
      // 계정을 지웠어요. 빈 저장소까지 없애요.
      await this.env.DB.prepare('DELETE FROM vereum_moves WHERE player_id=?').bind(call.playerId).run();
      this.game = null;
      await this.ctx.storage.deleteAll();
    }
    await this.shareRates(first, rates);
    return { ...result, value: JSON.stringify(result.value) };
  }

  // 정답률은 곁들이는 숫자라서, 실패해도 답과 보상은 그대로 돌려줘요.
  async shareRates(first, rates) {
    const { DB } = this.env;
    try {
      for (const { cardId, solved } of first)
        await DB.prepare(
          'INSERT INTO vereum_card_stats(card_id,n,ok) VALUES(?1,1,?2) ON CONFLICT(card_id) DO UPDATE SET n=n+1,ok=ok+?2',
        ).bind(cardId, solved ? 1 : 0).run();
      for (const cardId of rates.keys()) {
        const row = await DB.prepare('SELECT n,ok FROM vereum_card_stats WHERE card_id=?').bind(cardId).first();
        if (row) rates.set(cardId, rateOf(row));
      }
    } catch {
      console.error('VEREUM solved rate unavailable');
    }
  }

  // 이메일은 모두 가운데 한 사람만 쓸 수 있어서, 가입 전에 공용 목록에 먼저 자리를 잡아요.
  async reserveEmail(key, playerId) {
    const { DB, PLAYERS } = this.env;
    const now = Date.now();
    const insert = await DB.prepare('INSERT OR IGNORE INTO vereum_keys(key,player_id,created_at) VALUES(?,?,?)')
      .bind(key, playerId, now)
      .run();
    if (insert.meta.changes === 1) return true;
    const owner = await findPlayer(DB, key);
    if (owner === playerId) return true;
    // 가입하다 끊긴 자리면 1분 뒤에 넘겨받아요.
    if (owner && (await PLAYERS.get(PLAYERS.idFromName(owner)).ownsEmail(owner, key))) return false;
    const taken = await DB.prepare('UPDATE vereum_keys SET player_id=?,created_at=? WHERE key=? AND player_id=? AND created_at<?')
      .bind(playerId, now, key, owner ?? '', now - RESERVED_MS)
      .run();
    return taken.meta.changes === 1;
  }

  // 로그인·로그아웃·복구로 바뀐 열쇠를 공용 목록에 맞춰요. 실패하면 저장된 목록이 그대로라 다음 요청이 다시 맞춰요.
  syncKeys() {
    return (this.syncing = this.syncing.catch(() => {}).then(() => this.writeKeys()));
  }
  async writeKeys() {
    const { game } = this;
    const before = new Set(JSON.parse(game?.db.meta('keys') ?? '[]'));
    const id = game?.one('SELECT id FROM players LIMIT 1')?.id ?? game?.db.meta('player');
    if (!id) return;
    const now = new Set(keysOf(game, id));
    const added = [...now].filter((key) => !before.has(key)), removed = [...before].filter((key) => !now.has(key));
    if (!added.length && !removed.length) return;
    const { DB } = this.env;
    await DB.batch([
      ...added.map((key) =>
        DB.prepare(
          'INSERT INTO vereum_keys(key,player_id,created_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET player_id=excluded.player_id',
        ).bind(key, id, Date.now()),
      ),
      // 끊긴 쿠키는 빈 주인으로 남겨서 새 손님으로 되살아나지 않게 해요. 이메일과 복구키는 지워요.
      ...removed.map((key) =>
        key.startsWith('t:')
          ? DB.prepare("UPDATE vereum_keys SET player_id='' WHERE key=?").bind(key)
          : DB.prepare('DELETE FROM vereum_keys WHERE key=? AND player_id=?').bind(key, id),
      ),
    ]);
    game.db.setMeta('player', id);
    game.db.setMeta('keys', JSON.stringify([...now]));
  }
}
