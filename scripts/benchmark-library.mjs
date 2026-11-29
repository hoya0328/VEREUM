import { performance } from 'node:perf_hooks';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { ExplorationGame } from '../server/exploration.mjs';

// A deliberately full, synthetic library. Never opens a user database.
const now = Date.parse('2026-11-29T12:00:00+09:00');
const game = new ExplorationGame(
  ':memory:',
  () => now,
  () => 0,
);
let report;
try {
  const player = game.identify('a'.repeat(64));
  game.setAvatar(player, 'female', 'harbor');
  const cards = [...game.explorationCatalog.active, ...game.explorationCatalog.archived];
  game.transaction(() => {
    for (const [index, card] of cards.entries()) {
      const acquired = now - index * 86400000;
      game.run(
        'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
        player,
        card.id,
        acquired,
      );
      game.run(
        'INSERT INTO personal_cards(player_id,card_id,saved,note,revision,updated_at) VALUES(?,?,1,?,1,?)',
        player,
        card.id,
        '다시 꺼내 쓰는 지식에 대한 합성 메모. '.repeat(20),
        acquired,
      );
      game.run(
        "INSERT INTO explore_encounters(id,player_id,card_id,region_id,mode,day,phase,question_json,created_at,finished_at) VALUES(?,?,?,?,?,'2026-11-29','won',?,?,?)",
        randomUUID(),
        player,
        card.id,
        card.regionId,
        'node',
        JSON.stringify(card),
        acquired,
        acquired,
      );
    }
  });
  for (let index = 0; index < 5; index++) game.explorationState(player);
  global.gc?.();
  const before = process.memoryUsage(),
    samples = [];
  let bytes = 0;
  for (let index = 0; index < 100; index++) {
    const start = performance.now();
    const state = game.explorationState(player);
    assert.equal(state.personal.totalCollected, cards.length);
    assert.equal(state.personal.savedCount, cards.length);
    bytes = Buffer.byteLength(JSON.stringify(state));
    samples.push(performance.now() - start);
  }
  global.gc?.();
  const after = process.memoryUsage();
  samples.sort((a, b) => a - b);
  assert.equal(game.player(player).points, 0);
  assert.equal(game.lives(player).available, 3);
  const encoded = gzipSync(Buffer.from(JSON.stringify(game.explorationState(player))));
  report = {
    checkedAt: new Date().toISOString(),
    runtime: process.version,
    environment: 'synthetic in-memory engine; serialization included; network excluded',
    userDatabaseOpened: false,
    cards: cards.length,
    notes: cards.length,
    requests: samples.length,
    p50Ms: Number(samples[49].toFixed(2)),
    p95Ms: Number(samples[94].toFixed(2)),
    maxMs: Number(samples.at(-1).toFixed(2)),
    responseBytes: bytes,
    gzipBytes: encoded.length,
    rssBeforeMiB: Number((before.rss / 1048576).toFixed(1)),
    rssAfterMiB: Number((after.rss / 1048576).toFixed(1)),
    heapBeforeMiB: Number((before.heapUsed / 1048576).toFixed(1)),
    heapAfterMiB: Number((after.heapUsed / 1048576).toFixed(1)),
    forcedGcAvailable: Boolean(global.gc),
    status: 'PASS',
  };
} finally {
  game.close();
}
await mkdir('.tmp/library-benchmark', { recursive: true });
await writeFile(
  '.tmp/library-benchmark/latest-result.json',
  JSON.stringify(report, null, 2) + '\n',
);
console.log(JSON.stringify(report, null, 2));
