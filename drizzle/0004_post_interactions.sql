CREATE TABLE post_comments (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES accounts(id),
  parent_id TEXT,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (post_id,id),
  FOREIGN KEY (post_id,parent_id) REFERENCES post_comments(post_id,id)
);
--> statement-breakpoint
CREATE INDEX post_comments_thread ON post_comments (post_id,created_at,id);
--> statement-breakpoint
CREATE TABLE post_reports (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES accounts(id),
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id,reporter_id)
);
