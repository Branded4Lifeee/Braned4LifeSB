-- Telling the admins that something waits for them (worker/admintell.ts).
ALTER TABLE push_prefs ADD COLUMN admin INTEGER NOT NULL DEFAULT 1;

-- How much of each kind was waiting when it was last looked at.
CREATE TABLE admin_told (
  what TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  at INTEGER NOT NULL            -- when the admins were last told
);
CREATE INDEX reports_open ON reports (convo) WHERE done IS NULL;
CREATE INDEX sent_in_waiting ON sent_in (at) WHERE state = 1;
