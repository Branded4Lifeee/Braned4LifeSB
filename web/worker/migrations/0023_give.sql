-- Give back (notes/GIVEBACK.md): the open books, what people send in to be
-- looked at, and which language they would like next.
CREATE TABLE books (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,             -- 2027-01-31
  way TEXT NOT NULL,             -- in, out
  cents INTEGER NOT NULL,
  what TEXT NOT NULL,
  bibles INTEGER NOT NULL DEFAULT 0, -- Bibles sent with this money
  receipt INTEGER NOT NULL DEFAULT 0, -- a picture of it is kept
  at INTEGER NOT NULL
);
CREATE TABLE sent_in (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,            -- photo, voice
  data TEXT NOT NULL,            -- JSON
  owner TEXT NOT NULL,           -- SHA-256 of the sender's key
  state INTEGER NOT NULL DEFAULT 0, -- 0 no file yet, 1 waits to be looked at, 2 shown
  at INTEGER NOT NULL
);
CREATE INDEX sent_in_state ON sent_in (kind, state);
CREATE TABLE tongue_votes (
  who TEXT PRIMARY KEY,          -- SHA-256 of a number the device made up
  tongue TEXT NOT NULL,
  at INTEGER NOT NULL
);
-- How many prayed along with the station's prayer hour, by the station's day.
CREATE TABLE praying (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
