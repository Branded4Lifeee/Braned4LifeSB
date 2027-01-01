-- Churches from OpenStreetMap (worker/churches.ts, notes/CHURCHES.md) that an
-- admin, or someone verified as speaking for them, took off the list.
CREATE TABLE churches_off (
  id TEXT PRIMARY KEY,           -- its number on OpenStreetMap: n, w or r, then digits
  tile TEXT NOT NULL,            -- empty when its own people took it off
  name TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX churches_off_tile ON churches_off (tile);
-- Which page speaks for which church, once the owner said yes to it.
CREATE TABLE church_heads (
  sheet TEXT PRIMARY KEY,
  osm TEXT NOT NULL
);
