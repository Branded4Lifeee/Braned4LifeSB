-- The public gallery of studies (worker/public.ts). A study shared by link
-- (shares/<id>.json in R2) is listed here when its maker publishes it; the
-- study itself stays in R2. Three reports from different people hide it
-- until an admin looks.
CREATE TABLE public_studies (
  id TEXT PRIMARY KEY,          -- the share's id
  title TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  steps INTEGER NOT NULL,
  books TEXT NOT NULL DEFAULT '', -- the book codes it walks through, in order, space separated
  published INTEGER NOT NULL,
  changed INTEGER NOT NULL,
  follows INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX public_studies_new ON public_studies (published DESC);
CREATE TABLE public_marks (
  id TEXT NOT NULL REFERENCES public_studies(id) ON DELETE CASCADE,
  what TEXT NOT NULL,            -- 'follow' or 'report'
  who TEXT NOT NULL,             -- a hash of the address it came from
  PRIMARY KEY (id, what, who)
);
