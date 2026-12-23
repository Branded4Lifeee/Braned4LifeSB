-- Phase 11, people beside you (notes/BESIDE.md).

-- Something's wrong: problem reports (worker/problems.ts). No account and no
-- words from notes, prayers or messages; the picture is in R2 (reports/<id>).
CREATE TABLE problems (
  id TEXT PRIMARY KEY,
  sig TEXT NOT NULL,             -- the same problem has the same sig
  device TEXT NOT NULL,          -- a scrambled mark of the device, for the daily limit
  app TEXT NOT NULL,             -- 'app' or 'web'
  version TEXT NOT NULL,
  page TEXT NOT NULL,
  phone TEXT NOT NULL,           -- model and system
  words TEXT NOT NULL,           -- what the person wrote
  errors TEXT NOT NULL,          -- JSON list of the last errors
  shot INTEGER NOT NULL,         -- 1 with a picture
  at INTEGER NOT NULL,
  done INTEGER                   -- when an admin marked it dealt with
);
CREATE INDEX problems_open ON problems (done, sig, at);
CREATE INDEX problems_device ON problems (device, at);
ALTER TABLE reports ADD COLUMN done INTEGER;

-- Pray with me now (worker/circle.ts). A circle is a conversation of kind
-- 'circle' that is only ever rung: it shows in no list.
ALTER TABLE convos ADD COLUMN circle TEXT;   -- whose circle it is
CREATE UNIQUE INDEX convos_circle ON convos (circle) WHERE circle IS NOT NULL;
CREATE TABLE circle_asks (
  owner TEXT NOT NULL,
  friend TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (owner, friend)
);
CREATE INDEX circle_asks_friend ON circle_asks (friend);

-- Prayer pairs (worker/pairs.ts).
CREATE TABLE pair_groups (       -- groups whose owner turned pairs on
  convo TEXT PRIMARY KEY REFERENCES convos(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  week TEXT                      -- the last week pairs were made for
);
CREATE TABLE pair_members (      -- who chose to take part
  convo TEXT NOT NULL REFERENCES convos(id) ON DELETE CASCADE,
  user TEXT NOT NULL,
  PRIMARY KEY (convo, user)
);
CREATE TABLE pairs (
  id TEXT PRIMARY KEY,
  convo TEXT NOT NULL REFERENCES convos(id) ON DELETE CASCADE,
  week TEXT NOT NULL,            -- its Monday, YYYY-MM-DD
  at INTEGER NOT NULL,
  told INTEGER NOT NULL DEFAULT 0 -- 1 after Wednesday's nudge, 2 after Friday's question
);
CREATE INDEX pairs_week ON pairs (week, told);
CREATE INDEX pairs_convo ON pairs (convo, week);
CREATE TABLE pair_people (
  pair TEXT NOT NULL REFERENCES pairs(id) ON DELETE CASCADE,
  user TEXT NOT NULL,
  request TEXT NOT NULL DEFAULT '',
  prayed INTEGER,                -- when they last prayed for the other
  changed TEXT NOT NULL DEFAULT '', -- Friday: what changed
  PRIMARY KEY (pair, user)
);
CREATE INDEX pair_people_user ON pair_people (user);

-- Ask a real person: a Siege answer sent in a conversation, JSON {key, q, a, refs},
-- and the message a reply answers, with its quick reply.
ALTER TABLE convo_messages ADD COLUMN ask TEXT;
ALTER TABLE convo_messages ADD COLUMN re INTEGER;
ALTER TABLE convo_messages ADD COLUMN re_kind TEXT; -- 'agree', 'add' or 'talk'
CREATE INDEX convo_messages_re ON convo_messages (re) WHERE re IS NOT NULL;
