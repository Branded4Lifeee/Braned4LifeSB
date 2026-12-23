-- Coins: one wallet for each account, earned in the app and spent on unlocks,
-- never bought with money (worker/coins.ts, notes/COINS.md).

CREATE TABLE purses (
  user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,            -- the purse, as src/games/run/rules.ts makes it
  rev INTEGER NOT NULL,          -- goes up with every change, so two devices cannot overwrite each other
  coins INTEGER NOT NULL,
  runner_name TEXT NOT NULL,     -- the made-up name others see on the board, never the account's
  shown INTEGER NOT NULL DEFAULT 1,
  time_left INTEGER NOT NULL,    -- seconds of running that can still be true (see runs() in coins.ts)
  at INTEGER NOT NULL
);
-- The furthest run of each account in each week.
CREATE TABLE run_board (
  game TEXT NOT NULL,
  week INTEGER NOT NULL,
  user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  steps INTEGER NOT NULL,
  runner TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (game, week, user)
);
CREATE INDEX run_board_top ON run_board (game, week, steps DESC);
