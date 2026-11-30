CREATE TABLE IF NOT EXISTS vereum_hosted_state (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  payload BLOB NOT NULL,
  checksum TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS vereum_hosted_backups (
  revision INTEGER PRIMARY KEY NOT NULL,
  payload BLOB NOT NULL,
  checksum TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS vereum_hosted_limits (
  bucket INTEGER PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL
);
