// Private read model. Joining ownership is required even if a stale journal row exists.
export function knowledgeNotebook(game, playerId) {
  game.player(playerId);
  const rows = game.all(
    `SELECT p.card_id,p.note,p.updated_at FROM personal_cards p
    INNER JOIN explore_cards c ON c.player_id=p.player_id AND c.card_id=p.card_id
    WHERE p.player_id=? AND trim(p.note)<>''
    ORDER BY p.updated_at DESC,p.rowid DESC`,
    playerId,
  );
  return {
    entries: rows.flatMap((row) => {
      const card = game.explorationCatalog.byId.get(row.card_id);
      if (!card || !row.note.trim()) return [];
      return [
        {
          id: card.id,
          title: card.title,
          regionId: card.regionId,
          difficulty: card.difficulty,
          summary: card.learning?.oneLine ?? card.summary ?? '',
          note: row.note,
          updatedAt: row.updated_at,
          archived: !game.explorationCatalog.activeIds.has(card.id),
        },
      ];
    }),
  };
}
