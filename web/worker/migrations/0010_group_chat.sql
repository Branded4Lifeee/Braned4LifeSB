-- The chat of a reading group (worker/chat.ts). A group is a plan shared by
-- link (groups/<id>/plan.json in R2); its members talk here. No accounts: each
-- device posts under a random token, kept only as a hash. The newest 500
-- messages of a group are kept.
CREATE TABLE group_chat (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  grp TEXT NOT NULL,             -- the group's id
  who TEXT NOT NULL,             -- a hash of the poster's device token
  name TEXT NOT NULL,            -- the first name they gave the group
  text TEXT NOT NULL,
  prayer INTEGER NOT NULL DEFAULT 0, -- 1 for a prayer request
  at INTEGER NOT NULL
);
CREATE INDEX group_chat_grp ON group_chat (grp, n);
-- "Praying" taps on a prayer request, one per device.
CREATE TABLE group_chat_praying (
  n INTEGER NOT NULL REFERENCES group_chat(n) ON DELETE CASCADE,
  who TEXT NOT NULL,
  PRIMARY KEY (n, who)
);
