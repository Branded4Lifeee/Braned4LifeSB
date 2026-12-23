-- Full unlock (worker/siege/access.ts): no daily limit. Only an admin can set
-- it, on the admin page; a gift on Ko-fi never does. 0 is an ordinary unlock.
ALTER TABLE siege_access ADD COLUMN full INTEGER NOT NULL DEFAULT 0;
