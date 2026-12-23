ALTER TABLE accounts ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0,1));
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN demo_key TEXT;
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN demo_photo TEXT;
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN demo_status TEXT;
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN demo_schedule TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX posts_demo_key ON posts (demo_key);
