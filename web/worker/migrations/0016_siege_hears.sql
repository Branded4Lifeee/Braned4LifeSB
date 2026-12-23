-- Questions spoken to Siege, turned into words (worker/siege/hear.ts): how
-- many each person sent today. The recordings themselves are never kept.
ALTER TABLE siege_use ADD COLUMN hears INTEGER NOT NULL DEFAULT 0;
-- Turns taken against Siege playing the skeptic (worker/siege/studio.ts).
ALTER TABLE siege_use ADD COLUMN spars INTEGER NOT NULL DEFAULT 0;
