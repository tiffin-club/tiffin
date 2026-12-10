-- A run: one piece of model work for a person, made outside the request that asked for it (docs/ERD.md; Campsite
-- #160, #263, #314). The request writes the row and hands its id to the queue; a queue consumer does the work, tells
-- each step on the row, and ends it. The app reads the row, so closing the app loses nothing.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,                 -- run_…
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('make', 'keep')),
  lock TEXT NOT NULL,                  -- what one open run holds: make:{person} or keep:{track}
  track_id TEXT REFERENCES tracks (id) ON DELETE CASCADE,
  asked TEXT NOT NULL DEFAULT '{}',    -- what it was asked, as JSON (a make: brief, into, talk, name, likes)
  state TEXT NOT NULL DEFAULT 'making' CHECK (state IN ('making', 'made', 'failed', 'stopped')),
  stop INTEGER NOT NULL DEFAULT 0,     -- the person asked it to stop: it does at its next look (every few seconds)
  steps TEXT NOT NULL DEFAULT '[]',    -- the last steps it told, as JSON
  tiffin TEXT,                         -- the tiffin it makes into, as JSON {id, name, fresh}, once known
  page_id TEXT REFERENCES pages (id) ON DELETE SET NULL,
  code TEXT NOT NULL DEFAULT '',       -- why it failed or stopped
  rules TEXT NOT NULL,                 -- the instructions it ran under: the first 12 hex of their sha256
  release TEXT,                        -- the commit that ran it
  started_at INTEGER NOT NULL,         -- ms
  ended_at INTEGER                     -- ms
);
-- One open run per lock: a second tap gets the open run; a run open past 20 minutes is closed as STALE first.
CREATE UNIQUE INDEX runs_open ON runs (lock) WHERE state = 'making';
CREATE INDEX runs_person ON runs (person_id, started_at);

-- What each model call of a run cost tiffin (Campsite #315: cost transparency first). A call on the person's own plan
-- is kept with its tokens and costs tiffin nothing.
CREATE TABLE run_cost (
  run_id TEXT NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  rail TEXT NOT NULL CHECK (rail IN ('plan', 'house')),
  model TEXT NOT NULL DEFAULT '',
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  searches INTEGER NOT NULL DEFAULT 0,
  cost_micros INTEGER NOT NULL DEFAULT 0, -- US dollars × 1,000,000
  at INTEGER NOT NULL
);
CREATE INDEX run_cost_run ON run_cost (run_id);

-- A page's data as it changed, each version kept in R2 by its content hash (pages/{id}/data/{sha}.json; Campsite
-- #205). The keeper changes data while the person is away: what it was is never lost.
CREATE TABLE page_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  sha TEXT NOT NULL,                   -- sha256 of the data, hex
  by TEXT NOT NULL,                    -- 'person', 'tiffin' or 'app:{name}'
  at INTEGER NOT NULL
);
CREATE INDEX page_revisions_page ON page_revisions (page_id, id);

-- A tiffin's brand kit (src/page/kit.ts): set by the first page made into it, as JSON.
ALTER TABLE tracks ADD COLUMN kit TEXT;
