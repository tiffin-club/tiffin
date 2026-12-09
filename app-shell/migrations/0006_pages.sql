-- Pages the agent made from a person's talk, one row each, in that person's Mine. The page is what the model wrote,
-- kept whole: in R2 (`at` names it), or here in `html` where there is no R2 (a local run). Nothing of it is written in
-- this repository.
CREATE TABLE pages (
  id TEXT PRIMARY KEY,              -- 'p-' + 32 hex
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  color TEXT NOT NULL,
  brief TEXT NOT NULL,              -- what the talk said the page would hold
  at TEXT,                          -- R2 key
  html TEXT,
  rail TEXT NOT NULL,               -- 'plan' | 'house': whose cost it was
  made_at INTEGER NOT NULL
);
CREATE INDEX pages_person ON pages(person_id, made_at);
