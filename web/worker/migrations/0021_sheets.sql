-- Sign-up sheets anyone can fill in by a link (worker/sheets.ts): sizes for a
-- group order, who serves on Sunday, who comes on a ride. No account needed;
-- only the SHA-256 of each key is kept, and a sheet erases itself.
CREATE TABLE sheets (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  about TEXT NOT NULL,           -- JSON
  owner TEXT NOT NULL,           -- SHA-256 of the key of whoever made it
  ends INTEGER NOT NULL,         -- erased thirty days after this
  made INTEGER NOT NULL
);
CREATE INDEX sheets_ends ON sheets (ends);
CREATE TABLE sheet_lines (
  sheet TEXT NOT NULL REFERENCES sheets (id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  data TEXT NOT NULL,            -- JSON
  key TEXT NOT NULL,             -- SHA-256 of the key of whoever wrote it
  at INTEGER NOT NULL,
  PRIMARY KEY (sheet, n)
);
