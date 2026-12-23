// 새 화면(edition)에 보이는 범주예요(2026-12-22 창업자 결정). 여기 없는 문항(생활경제·발견·조선)은
// 새 화면에서 안 보이지만, 카탈로그와 이미 모은 기록은 그대로 남아요.
export const EDITION_CATEGORIES = Object.freeze([
  { id: 'economics', topic: '경제학' },
  { id: 'finance', topic: '금융' },
  { id: 'investment', topic: '투자' },
  { id: 'civil-law', topic: '민법' },
  { id: 'psychology', topic: '심리학' },
  { id: 'korean-history', topic: '한국사' },
  { id: 'world-history', topic: '세계사' },
  { id: 'world-geography', topic: '세계지리' },
  { id: 'astronomy', topic: '천문학' },
  { id: 'biology', topic: '생명과학' },
]);
const BY_TOPIC = new Map(EDITION_CATEGORIES.map((c) => [c.topic, c.id]));
export const categoryOf = (question) => BY_TOPIC.get(question?.topic) ?? null;
