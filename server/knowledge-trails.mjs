import { GameError } from './game.mjs';

// Editorial groupings only. Membership stays server-side so a pending question
// cannot be identified by matching a public route against collectible titles.
const TRAILS = Object.freeze([
  {
    id: 'thoughtful-shopping',
    regionId: 'harbor',
    title: '장보기 전에 알아둘 말',
    description: '가격표부터 결제 버튼까지, 선택의 순간을 읽는 여섯 장.',
    cards: [
      'v1-harbor-bada97d0c3f1',
      'v1-harbor-0c07e7b5e876',
      'v1-harbor-6e87c5a64cc0',
      'v1-harbor-922e33334410',
      'v1-harbor-3526bd93cee0',
      'v1-harbor-aa3900cc718d',
    ],
  },
  {
    id: 'economic-headlines',
    regionId: 'harbor',
    title: '경제 뉴스가 읽히는 순간',
    description: '돈과 물건의 흐름을 따라, 익숙한 뉴스의 뜻을 발견해요.',
    cards: [
      'v1-harbor-36bfa1fd7ec5',
      'v1-harbor-7fc27e508213',
      'v1-harbor-818c094690a1',
      'v1-harbor-0870b30d28ad',
      'v1-harbor-20f6bda5e8bb',
      'v1-harbor-9324316b3ecc',
    ],
  },
  {
    id: 'reading-the-news',
    regionId: 'civic',
    title: '한 줄의 뉴스, 한 번 더',
    description: '누가 쓴 말인지, 무엇을 근거로 삼았는지 살펴보는 여정.',
    cards: [
      'v1-civic-2abad38d068e',
      'v1-civic-f6adabd612af',
      'v1-civic-e82bcd326bcd',
      'v1-civic-ac0a1b7fb901',
      'v1-civic-331d93470bf8',
      'v1-civic-6ad0ec9c4028',
    ],
  },
  {
    id: 'digital-boundaries',
    regionId: 'civic',
    title: '온라인에서 나를 지키는 말',
    description: '내 정보와 화면 속 이야기를 조금 더 신중하게 바라봐요.',
    cards: [
      'v1-civic-0d8de7bb3489',
      'v1-civic-42b51652593e',
      'v1-civic-e036824f43a2',
      'v1-civic-f54b028062a1',
      'v1-civic-df8608f859fc',
      'v1-civic-e055cea75a16',
    ],
  },
  {
    id: 'night-sky',
    regionId: 'science',
    title: '밤하늘에 붙이는 이름',
    description: '작은 빛 하나에서 시작해, 더 멀리 있는 우주를 만나요.',
    cards: [
      'v1-science-0438c314e76e',
      'v1-science-257a93163835',
      'v1-science-556b9bc99181',
      'v1-science-432c0ec92bac',
      'v1-science-849e4eb80e21',
      'v1-science-000edf1e3277',
    ],
  },
  {
    id: 'a-window-seat',
    regionId: 'science',
    title: '비행기 창가에서 떠오를 말',
    description: '비행기의 날개와 움직임을 새로운 눈으로 바라봐요.',
    cards: [
      'v1-science-102ae9c95bbe',
      'v1-science-d841e9aa7037',
      'v1-science-cd940a7ac4e2',
      'v1-science-b365c6d5bcae',
      'v1-science-9c46b10096fb',
      'v1-science-2ba2cb1d6692',
    ],
  },
  {
    id: 'joseon-records',
    regionId: 'history',
    title: '궁궐에서 만난 기록',
    description: '글자를 설명한 책에서 역사를 지킨 서고까지, 조선의 기록 여섯 장.',
    cards: [
      'v1-history-e8d7505b60cf',
      'v1-history-13551eb85187',
      'v1-history-5e8660ec41f6',
      'v1-history-cafa052a89ac',
      'v1-history-65f622583ff2',
      'v1-history-2025acd2f9ad',
    ],
  },
  {
    id: 'hanyang-everyday',
    regionId: 'history',
    title: '한양 사람들의 하루',
    description: '도성의 길과 배움터, 상점과 마을의 약속에서 만나는 여섯 장.',
    cards: [
      'v1-history-9e338fefaf5b',
      'v1-history-5bbf3235472f',
      'v1-history-742a94f78777',
      'v1-history-2604d274e70b',
      'v1-history-f53199991223',
      'v1-history-e79575e037ff',
    ],
  },
  {
    id: 'joseon-government',
    regionId: 'history',
    title: '조선을 움직인 약속',
    description: '외교와 감찰, 세금과 법전으로 나라의 운영을 읽는 여섯 장.',
    cards: [
      'v1-history-a72014cb391b',
      'v1-history-3bf15d1eecd6',
      'v1-history-d2b1adbd9412',
      'v1-history-1f5f51c272ac',
      'v1-history-2e06070390fc',
      'v1-history-5e21e94d663e',
    ],
  },
]);

export function installTrailPreferences(game) {
  game.db.exec(`CREATE TABLE IF NOT EXISTS knowledge_trail_preferences(
    player_id TEXT PRIMARY KEY NOT NULL REFERENCES players(id),
    trail_id TEXT,
    updated_at INTEGER NOT NULL
  )`);
}

function availableTrail(game, trailId) {
  const trail = TRAILS.find((item) => item.id === trailId);
  if (!trail) return false;
  return trail.cards.every((id) => game.explorationCatalog.activeIds.has(id));
}

export function trailPreference(game, playerId) {
  game.player(playerId);
  const row = game.one(
    'SELECT trail_id FROM knowledge_trail_preferences WHERE player_id=?',
    playerId,
  );
  // Preserve a preference belonging to another content edition without showing
  // a broken goal or deleting it. A later compatible edition can use it again.
  return row?.trail_id && availableTrail(game, row.trail_id) ? row.trail_id : null;
}

export function selectTrailPreference(game, playerId, body) {
  game.player(playerId);
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !Object.hasOwn(body, 'trailId') ||
    (body.trailId !== null &&
      (typeof body.trailId !== 'string' || !availableTrail(game, body.trailId)))
  )
    throw new GameError('INVALID_TRAIL', '현재 준비된 지식 여정을 선택해주세요.', 400);

  return game.transaction(() => {
    const current = game.one(
      'SELECT trail_id FROM knowledge_trail_preferences WHERE player_id=?',
      playerId,
    );
    if ((current?.trail_id ?? null) === body.trailId) return body.trailId;
    game.run(
      `INSERT INTO knowledge_trail_preferences(player_id,trail_id,updated_at)
      VALUES(?,?,?) ON CONFLICT(player_id) DO UPDATE SET
      trail_id=excluded.trail_id,updated_at=excluded.updated_at`,
      playerId,
      body.trailId,
      game.now(),
    );
    return body.trailId;
  });
}

export function knowledgeTrails(game, playerId, known) {
  // The caller may reuse the already owner-scoped discovery sets to avoid an
  // extra SQL query. Never accept browser-supplied ownership or membership.
  const owned =
    known?.owned ??
    new Map(
      game
        .all('SELECT card_id FROM explore_cards WHERE player_id=?', playerId)
        .map((row) => [row.card_id, row]),
    );
  const active = new Map(game.explorationCatalog.active.map((card) => [card.id, card]));
  return TRAILS.flatMap((trail) => {
    const cards = trail.cards.map((id) => active.get(id)).filter(Boolean);
    // Older content editions keep their existing collection rather than seeing
    // an empty or partially assembled new trail.
    if (cards.length !== trail.cards.length) return [];
    const completed = cards.filter((card) => owned.has(card.id)).length;
    const nextCard = ['bronze', 'silver', 'gold']
      .flatMap((grade) => cards.filter((card) => card.difficulty === grade))
      .find((card) => !owned.has(card.id));
    return [
      {
        id: trail.id,
        regionId: trail.regionId,
        title: trail.title,
        description: trail.description,
        total: cards.length,
        completed,
        status: completed === cards.length ? 'complete' : completed ? 'in-progress' : 'new',
        next: nextCard ? { regionId: trail.regionId, difficulty: nextCard.difficulty } : null,
        cards: cards.map((card) =>
          owned.has(card.id)
            ? {
                owned: true,
                id: card.id,
                title: card.title,
                difficulty: card.difficulty,
                regionId: card.regionId,
                number: card.number,
                summary: card.learning?.oneLine ?? card.summary,
              }
            : { owned: false, difficulty: card.difficulty },
        ),
      },
    ];
  });
}
