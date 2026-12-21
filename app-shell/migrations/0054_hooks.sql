-- Hooks (P1-2, Moonwalk adoption 2026-12-21): a public JSON API read with no model into a page's data or a dataset's rows,
-- on a schedule (every 30 minutes at the most) or when the hook's secret address is called. The target is a page or a
-- dataset, never both, and goes with it. What each run did is kept, the last 50 a hook.
CREATE TABLE hooks (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('schedule', 'webhook')),
  page_id TEXT REFERENCES pages(id) ON DELETE CASCADE,
  dataset_id TEXT REFERENCES datasets(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  pick_json TEXT NOT NULL,
  into_json TEXT NOT NULL,
  every_s INTEGER,
  secret_hash TEXT,
  mark_json TEXT,
  fails INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  next_at INTEGER,
  last_at INTEGER,
  last_status TEXT,
  created_at INTEGER NOT NULL,
  CHECK ((page_id IS NULL) <> (dataset_id IS NULL)),
  UNIQUE (person_id, place, name)
);
CREATE INDEX hooks_due ON hooks (next_at) WHERE kind = 'schedule' AND active = 1;
CREATE TABLE hook_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hook_id TEXT NOT NULL REFERENCES hooks(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  bytes INTEGER,
  ms INTEGER,
  error TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX hook_runs_hook ON hook_runs (hook_id, id);
