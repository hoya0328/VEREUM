CREATE TABLE IF NOT EXISTS vereum_keys (
  key TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS vereum_card_stats (
  card_id TEXT PRIMARY KEY NOT NULL,
  n INTEGER NOT NULL,
  ok INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS vereum_limits (
  key TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL,
  until INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS vereum_moves (
  player_id TEXT NOT NULL,
  part INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (player_id, part)
);
