-- Gifts made on Ko-fi (worker/siege/kofi.ts). Each gift unlocks Siege for the
-- account with the giver's email: at once when the account already exists,
-- otherwise the first time an account with that email asks.
CREATE TABLE donations (
  id TEXT PRIMARY KEY,           -- Ko-fi's transaction id, so a gift sent twice counts once
  email TEXT NOT NULL,           -- lower case
  name TEXT NOT NULL DEFAULT '',
  amount TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT '', -- Donation, Subscription, Shop Order, Commission
  at INTEGER NOT NULL            -- milliseconds since 1970
);
CREATE INDEX donations_email ON donations (email);
