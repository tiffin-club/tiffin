-- The translations of a page (src/tongue/keep.ts), one row a page; the words themselves are in R2 under tongues/{page}/.
-- version, engine: the version of the page, and the engine, they were last made of. state: 'making' (held until next_at), 'ready'
-- or 'waiting' (made again after next_at). asked: the tongues a page outside the Lounge was opened in, a JSON list.
-- made: by tongue, how many strings, and the page's own title and subtitle in it. goes: how often this version was tried.
CREATE TABLE page_words (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  engine TEXT NOT NULL,
  state TEXT NOT NULL,
  asked TEXT NOT NULL DEFAULT '[]',
  made TEXT NOT NULL DEFAULT '{}',
  goes INTEGER NOT NULL DEFAULT 0,
  next_at INTEGER,
  at INTEGER NOT NULL
);
CREATE INDEX page_words_due ON page_words (state, next_at);
