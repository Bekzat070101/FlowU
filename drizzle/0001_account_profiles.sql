CREATE TABLE account_profiles (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  campus TEXT NOT NULL,
  bio TEXT NOT NULL,
  show_campus INTEGER NOT NULL CHECK (show_campus IN (0,1))
);
