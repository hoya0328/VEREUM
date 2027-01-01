// 예전 한 덩어리 저장소(vereum_hosted_state)의 기록을 사람마다 나눠, 새 저장소가 읽을 D1 SQL로 만들어요.
// 쓰는 법: node scripts/move-hosted-records.mjs <내려받은 스냅샷.sqlite> <만들 파일.sql>
// 원본은 읽기만 해요. 만든 파일에는 사용자 기록이 있으니 .tmp 안에만 두고, 적용한 뒤 지워요. 절차: docs/HOSTING_STORAGE_20270101.md
import { DatabaseSync } from 'node:sqlite';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { keysOf } from '../deployment/sites/directory.mjs';

const PART = 25_000; // D1은 한 문장 100KB까지예요. 한글은 한 글자가 3바이트예요.
const text = (value) => `'${String(value).replaceAll("'", "''")}'`;

export function moveStatements(file, now = Date.now()) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const game = { all: (sql, ...values) => db.prepare(sql).all(...values) };
    const owned = game
      .all("SELECT name FROM sqlite_master WHERE type='table'")
      .map((row) => row.name)
      .filter((name) => game.all(`PRAGMA table_info("${name}")`).some((column) => column.name === 'player_id'));
    const statements = [];
    for (const player of game.all('SELECT * FROM players')) {
      const tables = { players: [player] };
      for (const name of owned) tables[name] = game.all(`SELECT * FROM "${name}" WHERE player_id=?`, player.id);
      tables.edition_round_items = game.all(
        'SELECT * FROM edition_round_items WHERE round_id IN(SELECT id FROM edition_rounds WHERE player_id=?)',
        player.id,
      );
      const payload = JSON.stringify(tables);
      for (let part = 0; part * PART < payload.length; part++)
        statements.push(
          `INSERT INTO vereum_moves(player_id,part,payload) VALUES(${text(player.id)},${part},${text(payload.slice(part * PART, (part + 1) * PART))});`,
        );
      for (const key of keysOf(game, player.id))
        statements.push(`INSERT INTO vereum_keys(key,player_id,created_at) VALUES(${text(key)},${text(player.id)},${now});`);
    }
    // 정답률: 사람마다 그 카드를 처음 끝낸 결과 하나씩.
    const firsts = new Map();
    for (const e of game.all(
      "SELECT player_id,card_id,phase,answers_json FROM explore_encounters WHERE phase IN('won','lost','revealed') ORDER BY created_at,rowid",
    )) {
      const key = e.player_id + e.card_id;
      if (!firsts.has(key)) firsts.set(key, { cardId: e.card_id, ok: e.phase === 'won' && JSON.parse(e.answers_json).length === 1 });
    }
    const stats = new Map();
    for (const { cardId, ok } of firsts.values()) {
      const row = stats.get(cardId) ?? { n: 0, ok: 0 };
      stats.set(cardId, { n: row.n + 1, ok: row.ok + (ok ? 1 : 0) });
    }
    for (const [cardId, { n, ok }] of stats)
      statements.push(`INSERT INTO vereum_card_stats(card_id,n,ok) VALUES(${text(cardId)},${n},${ok});`);
    return statements;
  } finally {
    db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error('Usage: move-hosted-records.mjs <snapshot.sqlite> <output.sql>');
  const statements = moveStatements(input);
  writeFileSync(output, statements.join('\n') + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ statements: statements.length, players: statements.filter((s) => s.includes(',0,') && s.includes('vereum_moves')).length }));
}
