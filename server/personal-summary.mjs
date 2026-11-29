import { serviceDay } from './content.mjs';
import { cardMetadata } from './exploration-bank.mjs';

export function personalSummary(game, playerId) {
  const now = game.now(),
    today = serviceDay(now);
  const midnight = Date.parse(today + 'T00:00:00+09:00');
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = serviceDay(midnight - (6 - index) * 86400000);
    return {
      day,
      label: '일월화수목금토'[new Date(day + 'T00:00:00Z').getUTCDay()],
      today: day === today,
      learned: 0,
      collected: 0,
      dailyComplete: false,
    };
  });
  const byDay = new Map(days.map((day) => [day.day, day]));
  const completed = game.all(
    `SELECT card_id,mode,finished_at FROM explore_encounters
    WHERE player_id=? AND phase IN('won','lost','revealed')
    AND finished_at>=? AND finished_at<=?`,
    playerId,
    midnight - 6 * 86400000,
    now,
  );
  const seen = new Map();
  for (const event of completed) {
    const day = serviceDay(event.finished_at),
      bucket = byDay.get(day);
    if (!bucket) continue;
    const unique = seen.get(day) ?? new Set();
    unique.add(event.card_id);
    seen.set(day, unique);
    bucket.learned = unique.size;
    bucket.dailyComplete ||= event.mode.startsWith('daily');
  }
  const owned = game.all(
    'SELECT card_id,acquired_at FROM explore_cards WHERE player_id=? ORDER BY acquired_at DESC,rowid DESC',
    playerId,
  );
  for (const card of owned) {
    if (card.acquired_at < midnight - 6 * 86400000) continue;
    const bucket = byDay.get(serviceDay(card.acquired_at));
    if (bucket) bucket.collected++;
  }
  const active = owned.filter((card) => game.explorationCatalog.activeIds.has(card.card_id));
  const regionIds = [
    ...new Set(active.map((card) => game.explorationCatalog.byId.get(card.card_id).regionId)),
  ];
  const totalLearned = game.one(
    `SELECT COUNT(DISTINCT card_id) AS n FROM explore_encounters WHERE player_id=? AND phase IN('won','lost','revealed')`,
    playerId,
  ).n;
  return {
    days,
    activeDays: days.filter((day) => day.learned > 0).length,
    learnedThisWeek: days.reduce((sum, day) => sum + day.learned, 0),
    totalLearned,
    totalCollected: owned.length,
    currentCollected: active.length,
    savedCount: game.one(
      'SELECT COUNT(*) AS n FROM personal_cards p JOIN explore_cards c ON c.player_id=p.player_id AND c.card_id=p.card_id WHERE p.player_id=? AND p.saved=1',
      playerId,
    ).n,
    goal: { target: 3, completed: regionIds.length, regionIds },
    recent: owned.slice(0, 5).flatMap((card) => {
      const question = game.explorationCatalog.byId.get(card.card_id);
      return question
        ? [
            {
              ...cardMetadata(question),
              owned: true,
              acquiredAt: card.acquired_at,
              summary: question.learning?.oneLine ?? question.summary,
            },
          ]
        : [];
    }),
  };
}
