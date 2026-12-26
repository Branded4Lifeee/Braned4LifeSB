-- Road groups (notes/ROADGROUPS.md): sheets that tell people something, that
-- are erased sooner, and that anyone can find once the owner has looked at them.
ALTER TABLE sheets ADD COLUMN listed INTEGER NOT NULL DEFAULT 0; -- 1 waits to be looked at, 2 can be found by anyone
ALTER TABLE sheets ADD COLUMN gone INTEGER;                      -- erased after this; without it, thirty days after `ends`
ALTER TABLE sheets ADD COLUMN due INTEGER;                       -- when to ask who is not home yet; emptied once asked
ALTER TABLE sheets ADD COLUMN user TEXT;                         -- the account to tell of new lines, if its owner asked for that
ALTER TABLE sheet_lines ADD COLUMN user TEXT;                    -- the same, for a line
CREATE INDEX sheets_listed ON sheets (listed) WHERE listed > 0;
CREATE INDEX sheets_due ON sheets (due) WHERE due IS NOT NULL;
