-- Messages between accounts (worker/messages.ts, notes/MESSAGING.md): groups
-- that stand on their own, and private conversations between two people.

CREATE TABLE convos (
  id TEXT PRIMARY KEY,           -- random, 12 characters
  kind TEXT NOT NULL,            -- 'group' or 'direct'
  title TEXT NOT NULL DEFAULT '',-- groups only
  about TEXT NOT NULL DEFAULT '',
  invite TEXT UNIQUE,            -- a group's join code; NULL when the link is off
  pair TEXT UNIQUE,              -- a private conversation's two user ids, sorted, joined by ':'
  made INTEGER NOT NULL,
  last INTEGER NOT NULL          -- time of the newest message, for ordering
);

CREATE TABLE convo_members (
  convo TEXT NOT NULL REFERENCES convos(id) ON DELETE CASCADE,
  user TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member', -- 'owner', 'admin' or 'member'
  joined INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0,     -- the newest message number read
  muted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (convo, user)
);
CREATE INDEX convo_members_user ON convo_members (user);

CREATE TABLE convo_messages (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  convo TEXT NOT NULL REFERENCES convos(id) ON DELETE CASCADE,
  user TEXT NOT NULL,
  text TEXT NOT NULL,
  prayer INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
CREATE INDEX convo_messages_convo ON convo_messages (convo, n);
CREATE INDEX convo_messages_user ON convo_messages (user);

CREATE TABLE convo_praying (
  n INTEGER NOT NULL REFERENCES convo_messages(n) ON DELETE CASCADE,
  user TEXT NOT NULL,
  PRIMARY KEY (n, user)
);

-- Each account's message link: /StudyBible/messages/u/<code>.
CREATE TABLE message_links (
  user TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE
);

CREATE TABLE blocks (
  user TEXT NOT NULL,            -- who blocked
  blocked TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user, blocked)
);

-- Reported messages, for the owner to read in D1. The text is copied so a
-- report outlives the message.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter TEXT,                 -- NULL once their account is deleted
  convo TEXT NOT NULL,
  n INTEGER NOT NULL,
  author TEXT,
  text TEXT NOT NULL,
  reason TEXT NOT NULL,
  at INTEGER NOT NULL
);
