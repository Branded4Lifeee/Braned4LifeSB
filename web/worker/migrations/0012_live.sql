-- Live together (worker/push.ts, worker/things.ts, notes/LIVE.md).

-- Keys the server makes for itself, such as the one that signs web push.
CREATE TABLE server_keys (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Where each account wants its notifications: a browser or a phone's app.
CREATE TABLE push_devices (
  id TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  kind TEXT NOT NULL,            -- 'web' or 'fcm'
  address TEXT NOT NULL UNIQUE,  -- the browser's push address, or the app's token
  p256dh TEXT,
  auth TEXT,
  made INTEGER NOT NULL
);
CREATE INDEX push_devices_user ON push_devices (user);

CREATE TABLE push_prefs (
  user TEXT PRIMARY KEY,
  messages INTEGER NOT NULL DEFAULT 1,
  groups INTEGER NOT NULL DEFAULT 1,   -- a live room, the relay, the serve board
  nudges INTEGER NOT NULL DEFAULT 1,   -- a friend has gone quiet
  hour INTEGER NOT NULL DEFAULT 0,     -- the prayer hour, at noon
  zone INTEGER NOT NULL DEFAULT 0      -- minutes ahead of UTC
);

-- Notifications past the first few of a big group, sent by the clock.
CREATE TABLE push_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device TEXT NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  at INTEGER NOT NULL
);

-- What a group or a person makes together: needs, relays, seasons, stories,
-- Bibles handed down, churches. What each holds is checked in things.ts.
CREATE TABLE things (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  convo TEXT REFERENCES convos(id) ON DELETE CASCADE,
  user TEXT NOT NULL,
  data TEXT NOT NULL,
  at INTEGER NOT NULL,
  until INTEGER                  -- when it may be cleared away; NULL keeps it
);
CREATE INDEX things_convo ON things (convo, kind);
CREATE INDEX things_user ON things (user, kind);

-- What people do with them: a need taken, a chapter read, a verse passed on.
CREATE TABLE thing_marks (
  thing TEXT NOT NULL REFERENCES things(id) ON DELETE CASCADE,
  user TEXT NOT NULL,            -- an account, or a device's random token
  slot TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  PRIMARY KEY (thing, slot, user)
);
CREATE INDEX thing_marks_user ON thing_marks (user);

-- Voice notes (the sound is in R2 under voice/), and prayers answered.
ALTER TABLE convo_messages ADD COLUMN voice TEXT;
ALTER TABLE convo_messages ADD COLUMN seconds INTEGER;
ALTER TABLE convo_messages ADD COLUMN answered INTEGER;
