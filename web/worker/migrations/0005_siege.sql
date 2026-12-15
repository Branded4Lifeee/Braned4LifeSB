-- Siege's fair-use counts: questions and sermons per person per day (the
-- person is an account id, or a hash of the connection for signed-out use),
-- and what the whole site used each day. Kept a week and two months.
CREATE TABLE siege_use (
  who TEXT NOT NULL,
  day TEXT NOT NULL,
  asks INTEGER NOT NULL DEFAULT 0,
  sermons INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (who, day)
);
CREATE TABLE siege_day (
  day TEXT PRIMARY KEY,
  neurons INTEGER NOT NULL DEFAULT 0,
  cents REAL NOT NULL DEFAULT 0
);
