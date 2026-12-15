-- Accounts the owner has unlocked Siege for (worker/siege/access.ts), for
-- example people who donated. Unlocked accounts get the heavy models, "go
-- deeper" and sermon plans; everyone else asks on the quick model.
CREATE TABLE siege_access (
  user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '', -- why, for the owner: "donated in December"
  granted INTEGER NOT NULL       -- milliseconds since 1970
);
