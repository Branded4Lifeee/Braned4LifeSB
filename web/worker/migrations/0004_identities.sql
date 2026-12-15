-- Sign in with Google, Facebook or Apple (notes/ACCOUNTS_DESIGN.md). Each way
-- in from another site is one row: the site, its id for the person, and the
-- email it gave, all tied to one account here.
CREATE TABLE identities (
  provider TEXT NOT NULL,       -- 'google', 'facebook' or 'apple'
  subject TEXT NOT NULL,        -- that site's id for the person
  user TEXT NOT NULL,
  email TEXT,                   -- as that site gave it, lower case
  created INTEGER NOT NULL,
  used INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX identities_user ON identities(user);

-- A sign-in that went to the other site and has not come back yet: 10 minutes.
CREATE TABLE oauth_states (
  id TEXT PRIMARY KEY,          -- the state sent along
  provider TEXT NOT NULL,
  verifier TEXT NOT NULL,       -- PKCE
  nonce TEXT NOT NULL,
  user TEXT,                    -- set when adding a way in to this account
  app_challenge TEXT,           -- the app's SHA-256 of its own secret
  label TEXT,                   -- the device's name, for the website
  expires INTEGER NOT NULL
);

-- What came back, waiting for the app to collect it, or for a new account's
-- name and age tick: 10 minutes, used once.
CREATE TABLE oauth_pending (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  email TEXT,
  email_verified INTEGER NOT NULL,
  name TEXT,
  user TEXT,                    -- the account signed in to or added to; null for a new one
  linked INTEGER NOT NULL,      -- 1 when a way in was added
  app_challenge TEXT,
  expires INTEGER NOT NULL
);
