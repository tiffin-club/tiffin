-- What a keeping changed while the person was away, one row per change, in order (src/run/runs.ts logActs). The
-- keeper is the one place a model's answer changes something without the person's tap, so the run says what it did.
CREATE TABLE run_acts (
  run_id TEXT NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  n INTEGER NOT NULL,                  -- the order it happened in, from 0
  what TEXT NOT NULL CHECK (what IN ('patch', 'add', 'ask', 'refused')),
  page_id TEXT,                        -- the page it changed, added or was refused on
  code TEXT NOT NULL DEFAULT '',       -- why the checks refused it
  at INTEGER NOT NULL,
  PRIMARY KEY (run_id, n)
);
