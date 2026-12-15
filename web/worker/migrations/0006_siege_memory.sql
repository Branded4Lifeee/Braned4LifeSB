-- Siege's memory for signed-in people: short facts they chose to keep, and
-- their conversations (the list here; each conversation is a file in R2 at
-- siege/<user>/conv/<id>.json). Deleted with the account.
CREATE TABLE siege_memory (
  id TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  text TEXT NOT NULL,
  kind TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending',
  made INTEGER NOT NULL,
  used INTEGER
);
CREATE INDEX siege_memory_user ON siege_memory(user, state);
CREATE TABLE siege_conv (
  id TEXT NOT NULL,
  user TEXT NOT NULL,
  title TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user, id)
);
CREATE INDEX siege_conv_at ON siege_conv(user, at);
