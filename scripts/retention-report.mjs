// 돌아오는 비율(D1·D7·D30)과 플레이한 날수 분포를 익명 집계로 보여 줘요. 데이터베이스는 읽기만 해요.
// 사용: node scripts/retention-report.mjs [DB 경로]  (기본 .data/aneun-island.sqlite. 복사본을 쓸 땐 -wal 파일도 같이 복사해요)
import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serviceDay } from '../server/content.mjs';
import { dayNumber } from '../server/edition.mjs';

// rows: [{ player, day }] 끝까지 푼 문제가 있는 날. today: 'YYYY-MM-DD'.
// cards: [{ player, day }] 새 카드를 얻은 날. 핵심 지표 '주간 카드 수집자'(최근 7일에 새 카드를 1장 이상 얻은 사람 수)에 써요.
export function retentionReport(rows, today, cards = []) {
  const byPlayer = new Map();
  for (const { player, day } of rows) {
    if (!byPlayer.has(player)) byPlayer.set(player, new Set());
    byPlayer.get(player).add(dayNumber(day));
  }
  const now = dayNumber(today);
  const back = (n) => {
    let eligible = 0, returned = 0;
    for (const days of byPlayer.values()) {
      const first = Math.min(...days);
      if (first + n > now) continue; // 아직 n일이 지나지 않은 사람은 빼요
      eligible++;
      if (days.has(first + n)) returned++;
    }
    return { eligible, returned, rate: eligible ? Math.round((1000 * returned) / eligible) / 10 : null };
  };
  const buckets = { '1일': 0, '2-6일': 0, '7-29일': 0, '30일+': 0 };
  for (const days of byPlayer.values()) {
    const n = days.size;
    buckets[n === 1 ? '1일' : n < 7 ? '2-6일' : n < 30 ? '7-29일' : '30일+']++;
  }
  const weeklyCollectors = new Set(cards.filter((c) => now - dayNumber(c.day) < 7 && dayNumber(c.day) <= now).map((c) => c.player)).size;
  return { today, players: byPlayer.size, weeklyCollectors, d1: back(1), d7: back(7), d30: back(30), daysPlayed: buckets };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = new DatabaseSync(resolve(process.argv[2] ?? '.data/aneun-island.sqlite'), { readOnly: true });
  const rows = db
    .prepare("SELECT DISTINCT player_id AS player, day FROM explore_encounters WHERE phase IN ('won','lost','revealed')")
    .all();
  const cards = db.prepare('SELECT player_id AS player, acquired_at FROM explore_cards').all().map((c) => ({ player: c.player, day: serviceDay(c.acquired_at) }));
  db.close();
  console.log(JSON.stringify(retentionReport(rows, serviceDay(Date.now()), cards), null, 2));
}
