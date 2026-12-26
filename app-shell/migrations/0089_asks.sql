-- What a person said to a work while it played (src/ask/asks.ts), and what came of it: kept until an AI of theirs takes it,
-- and after. page_id is the work itself, never its Lounge copy. One row an ask, so two people asking of one work, or one
-- person twice, stand beside each other.
CREATE TABLE asks (
  id TEXT PRIMARY KEY,       -- ak_...
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE, -- who said it
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,    -- the work it was said to
  seen_id TEXT NOT NULL,     -- the page they played it as: itself, or its Lounge copy; what an AI of theirs reads
  gen INTEGER,               -- the number of the link they played it by (pages.link_gen); NULL where it needed none
  version INTEGER,           -- the version it is about: what played as it was said, then as it was taken; NULL not known
  words TEXT NOT NULL,       -- what they said
  at INTEGER NOT NULL,       -- ms
  state TEXT NOT NULL CHECK (state IN ('waiting', 'taken', 'done', 'failed', 'stopped')),
  app TEXT,                  -- the AI of theirs that took it, by the name it connected with
  taken_at INTEGER,
  heard_at INTEGER,          -- when that AI last called tiffin
  made_id TEXT,              -- the page that came of it: the same page, changed, or a spin-off
  made_version INTEGER,
  said TEXT,                 -- what changed, or why it could not be, in the AI's line
  ended_at INTEGER
);
CREATE INDEX asks_page ON asks (page_id, at);
CREATE INDEX asks_person ON asks (person_id, state, at);
CREATE INDEX asks_made ON asks (made_id) WHERE made_id IS NOT NULL;
