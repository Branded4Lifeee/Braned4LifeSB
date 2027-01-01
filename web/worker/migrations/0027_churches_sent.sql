-- Churches someone sent in because the public list does not have them
-- (worker/churches.ts). Nobody sees one until an admin says yes.
CREATE TABLE churches_sent (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  state INTEGER NOT NULL DEFAULT 0, -- 0 waits, 1 on the list
  tile TEXT NOT NULL,
  area TEXT NOT NULL,               -- the state, AZ
  line TEXT NOT NULL,               -- as the files in web/public/churches have it, without the number
  note TEXT NOT NULL,               -- how we can check it; only admins see it
  at INTEGER NOT NULL
);
CREATE INDEX churches_sent_tile ON churches_sent (tile, state);
CREATE INDEX churches_sent_area ON churches_sent (area, state);
