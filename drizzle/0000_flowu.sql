CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE login_codes (
  email TEXT PRIMARY KEY,
  digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  sent_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE rate_limits (
  rate_key TEXT PRIMARY KEY,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES accounts(id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  campus TEXT NOT NULL,
  amount_cents INTEGER,
  created_at INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE post_photos (
  post_id TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  image TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX posts_board ON posts (active, created_at DESC);
--> statement-breakpoint
CREATE INDEX posts_author ON posts (author_id, created_at DESC);
