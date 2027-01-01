-- The open rooms (worker/open.ts, notes/OPENROOMS.md): public, always there,
-- written in whenever someone likes.

CREATE TABLE open_posts (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL,            -- 'prayer', 'questions', or the day of a reading, '2027-01-01'
  user TEXT NOT NULL,
  key TEXT NOT NULL,             -- made on the writer's device, so sending again never posts twice
  text TEXT NOT NULL,
  re INTEGER,                    -- the post it answers
  at INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0, -- reported by several people; waits for the owner
  UNIQUE (user, key)
);
CREATE INDEX open_posts_room ON open_posts (room, n);

CREATE TABLE open_amens (
  n INTEGER NOT NULL REFERENCES open_posts(n) ON DELETE CASCADE,
  user TEXT NOT NULL,
  PRIMARY KEY (n, user)
);
CREATE INDEX open_amens_user ON open_amens (user);

-- Who has read a day's chapter: a scrambled mark of the device, no account.
CREATE TABLE open_read (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  PRIMARY KEY (day, who)
);

-- Accounts an admin has stopped from writing in the open rooms.
CREATE TABLE open_banned (
  user TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
