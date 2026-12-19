CREATE TABLE profiles (
  id TEXT PRIMARY KEY NOT NULL,
  edit_hash TEXT NOT NULL,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE publishing_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL
);
