ALTER TABLE posts ADD COLUMN closed_at INTEGER;
ALTER TABLE posts ADD COLUMN item_name TEXT;
ALTER TABLE posts ADD COLUMN event_place TEXT;
ALTER TABLE posts ADD COLUMN event_time TEXT;
ALTER TABLE post_reports ADD COLUMN details TEXT NOT NULL DEFAULT '';

CREATE TABLE conversations (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id),
  participant_id TEXT NOT NULL REFERENCES accounts(id),
  created_at INTEGER NOT NULL,
  UNIQUE (post_id, participant_id),
  UNIQUE (id, post_id, participant_id)
);
CREATE INDEX conversations_participant ON conversations (participant_id);

CREATE TABLE private_messages (
  id INTEGER PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  sender_id TEXT REFERENCES accounts(id),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX private_messages_conversation ON private_messages (conversation_id, id DESC);

CREATE TABLE transactions (
  post_id TEXT PRIMARY KEY NOT NULL REFERENCES posts(id),
  conversation_id TEXT NOT NULL UNIQUE,
  buyer_id TEXT NOT NULL REFERENCES accounts(id),
  amount_cents INTEGER,
  created_at INTEGER NOT NULL,
  completed_at INTEGER,
  FOREIGN KEY (conversation_id, post_id, buyer_id) REFERENCES conversations (id, post_id, participant_id)
);
CREATE INDEX transactions_buyer ON transactions (buyer_id, created_at DESC);

CREATE TABLE trade_plans (
  id INTEGER PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES transactions(post_id),
  meeting_time TEXT NOT NULL,
  meeting_place TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX trade_plans_post ON trade_plans (post_id, id);

CREATE TABLE trade_reviews (
  post_id TEXT PRIMARY KEY NOT NULL REFERENCES transactions(post_id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE saved_posts (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  post_id TEXT NOT NULL REFERENCES posts(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, post_id)
);
CREATE INDEX saved_posts_recent ON saved_posts (account_id, created_at DESC);

CREATE TABLE viewed_posts (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  post_id TEXT NOT NULL REFERENCES posts(id),
  viewed_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, post_id)
);
CREATE INDEX viewed_posts_recent ON viewed_posts (account_id, viewed_at DESC);

CREATE TABLE notification_preferences (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id),
  chat INTEGER NOT NULL CHECK (chat IN (0,1)),
  trade INTEGER NOT NULL CHECK (trade IN (0,1)),
  system INTEGER NOT NULL CHECK (system IN (0,1))
);

CREATE TRIGGER record_transaction_message AFTER INSERT ON transactions BEGIN
  INSERT INTO private_messages (conversation_id, body, created_at)
  VALUES (NEW.conversation_id, (CASE (SELECT kind FROM posts WHERE id=NEW.post_id)
    WHEN 'gift' THEN '领取者已领取赠品'
    WHEN 'rent' THEN '租用者已租用物品'
    WHEN 'lend' THEN '借用者已借用物品'
    ELSE '买家已买下商品'
  END) || '，等待发布者填写交易安排。', NEW.created_at);
END;

CREATE TRIGGER record_plan_message AFTER INSERT ON trade_plans BEGIN
  INSERT INTO private_messages (conversation_id, body, created_at)
  SELECT conversation_id, '发布者已更新交易安排。', NEW.created_at FROM transactions WHERE post_id=NEW.post_id;
END;

CREATE TRIGGER record_completion_message AFTER UPDATE OF completed_at ON transactions
WHEN OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL BEGIN
  INSERT INTO private_messages (conversation_id, body, created_at)
  VALUES (NEW.conversation_id, '发布者确认交接完成。', NEW.completed_at);
END;
