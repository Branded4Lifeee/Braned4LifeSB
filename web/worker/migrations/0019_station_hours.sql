-- Radio Branded's listeners, counted by the hour with no names (worker/station/heard.ts).
CREATE TABLE station_hours (
  hour INTEGER PRIMARY KEY,      -- hours since 1970
  starts INTEGER NOT NULL,       -- times someone tuned in and stayed
  minutes REAL NOT NULL          -- minutes heard, all listeners together
);
