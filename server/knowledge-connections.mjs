import { GameError } from './game.mjs';
import { categoryOf } from './edition-categories.mjs';

// These pairs are editorial reading suggestions, not new factual explanations.
// Keep membership private: missing neighbors must not identify an open question.
export const PAIRS = Object.freeze([
  ['v1-harbor-bada97d0c3f1', 'v1-harbor-818c094690a1'], // 단위가격 / 슈링크플레이션
  ['v1-harbor-0c07e7b5e876', 'v1-harbor-d328542e5ff3'], // 자동갱신 / 디폴트 효과
  ['v1-harbor-5f6dd12989be', 'v1-harbor-922e33334410'], // 기회비용 / 매몰비용
  ['v1-harbor-440f9e61496d', 'v1-harbor-6d50bbcb3013'], // 준거가격 / 동적가격제
  ['v1-harbor-aa3900cc718d', 'v1-harbor-2b9965e5d94c'], // 정보비대칭 / 도덕적 해이
  ['v1-harbor-36bfa1fd7ec5', 'v1-harbor-20f6bda5e8bb'], // 인플레이션 / 스태그플레이션
  ['v1-civic-e036824f43a2', 'v1-civic-f54b028062a1'], // 가명정보 / 익명정보
  ['v1-civic-6ad0ec9c4028', 'v1-civic-8c97222c3b7b'], // 오정보 / 허위조작정보
  ['v1-civic-e82bcd326bcd', 'v1-civic-9018b765e7fd'], // 일차자료 / 이차자료
  ['v1-civic-1e10f1a2b2fd', 'v1-civic-b49cf9e38703'], // 정정보도 / 반론보도
  ['v1-civic-df8608f859fc', 'v1-civic-e33b86b285f2'], // 필터버블 / 에코체임버
  ['v1-civic-ac0a1b7fb901', 'v1-civic-9c1df3e0e630'], // 교차검증 / 이미지 역검색
  ['v1-science-07b592bd28f9', 'v1-science-0571458d428b'], // 유성 / 운석
  ['v1-science-0438c314e76e', 'v1-science-432c0ec92bac'], // 항성 / 외계행성
  ['v1-science-102ae9c95bbe', 'v1-science-d841e9aa7037'], // 양력 / 항력
  ['v1-science-cdd27b5caed7', 'v1-science-6bb12a478187'], // 활주로 / 유도로
  ['v1-science-3cdf2a023223', 'v1-science-2ba2cb1d6692'], // 후류 난기류 / 청천난기류
  ['v1-science-2eec3ea90f6d', 'v1-science-c72b561c3380'], // 받음각 / 실속
  ['v1-history-13551eb85187', 'v1-history-cafa052a89ac'], // 실록 / 승정원일기
  ['v1-history-65f622583ff2', 'v1-history-2025acd2f9ad'], // 사초 / 사고
  ['v1-history-d2b1adbd9412', 'v1-history-1f5f51c272ac'], // 대동법 / 균역법
  ['v1-history-742a94f78777', 'v1-history-5bbf3235472f'], // 서당 / 과거
  ['v1-history-5e8660ec41f6', 'v1-history-5e21e94d663e'], // 의궤 / 경국대전
]);

const MAX_RELATED = 4;
const autoLinks = new WeakMap();
// 범주 카드(3000장)는 손으로 짝을 짓지 않고 문항에서 이어요: 같은 범주에서 오답 보기로 나온 다른 카드(헷갈리기 쉬운 말)와
// 같은 출처 단원을 쓴 카드. 새 내용을 만들지 않고, 가진 카드만 보여 주는 규칙은 그대로예요.
function linksOf(catalog) {
  if (autoLinks.has(catalog)) return autoLinks.get(catalog);
  const cards = catalog.active.filter(categoryOf);
  const byTitle = new Map(cards.map((q) => [`${categoryOf(q)}|${q.title}`, q.id]));
  const bySource = new Map();
  for (const q of cards) {
    const key = `${categoryOf(q)}|${q.evidence?.[0]?.url ?? q.id}`;
    bySource.set(key, [...(bySource.get(key) ?? []), q.id]);
  }
  const links = new Map(cards.map((q) => [q.id, new Set()]));
  const link = (a, b) => a !== b && (links.get(a).add(b), links.get(b).add(a));
  for (const q of cards) {
    for (const choice of q.choices ?? []) {
      const other = byTitle.get(`${categoryOf(q)}|${choice}`);
      if (other) link(q.id, other);
    }
    for (const other of bySource.get(`${categoryOf(q)}|${q.evidence?.[0]?.url ?? q.id}`)) link(q.id, other);
  }
  autoLinks.set(catalog, links);
  return links;
}

export function knowledgeConnections(game, playerId, cardId) {
  game.player(playerId);
  const source = game.explorationCatalog.byId.get(cardId);
  if (!source) throw new GameError('NOT_FOUND', '카드를 찾을 수 없어요.', 404);
  if (!game.ownedCard(playerId, cardId))
    throw new GameError('CARD_NOT_OWNED', '모은 카드에서 함께 읽을 말을 찾아주세요.', 403);

  const active = new Map(game.explorationCatalog.active.map((card) => [card.id, card]));
  const owned = new Set(
    game
      .all('SELECT card_id FROM explore_cards WHERE player_id=?', playerId)
      .map((row) => row.card_id),
  );
  const neighbors = active.has(cardId)
    ? [
        ...PAIRS.flatMap(([left, right]) => (left === cardId ? [right] : right === cardId ? [left] : [])),
        ...(linksOf(game.explorationCatalog).get(cardId) ?? []),
      ]
    : [];
  return {
    sourceId: source.id,
    regionId: source.regionId,
    related: [...new Set(neighbors)].flatMap((id) => {
      const card = active.get(id);
      // A missing or other-player-owned neighbor has no placeholder, count,
      // title, ID, illustration, grade or hidden relation metadata in the reply.
      if (!card || !owned.has(id) || card.regionId !== source.regionId) return [];
      return [
        {
          id: card.id,
          title: card.title,
          summary: card.learning?.oneLine ?? card.summary ?? '',
          regionId: card.regionId,
          difficulty: card.difficulty,
        },
      ];
    }).slice(0, MAX_RELATED),
  };
}
