-- The squirrel (owner 2026-12-20, Phase 4): a private daily journal. Photos, voice memos and notes dropped in through a
-- machine token; one issue a day numbers them, an agent decides each and drafts the essay, the person approves.
-- All additive. docs/ERD.md lists every column (tests/erd.test.ts).

-- A machine credential a person mints for a shortcut or a script; only its SHA-256 is kept.
CREATE TABLE ingest_tokens (
  id TEXT PRIMARY KEY,               -- ing_...
  hash TEXT NOT NULL UNIQUE,         -- sha256 hex of tf_ing_...
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER,
  revoked_at INTEGER
);
CREATE INDEX ingest_tokens_person ON ingest_tokens(person_id, revoked_at);

-- One thing dropped in: a photo, a voice memo, a note, a vault document.
CREATE TABLE squirrel_items (
  id TEXT PRIMARY KEY,               -- it_...
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  day TEXT NOT NULL,                 -- yyyy-mm-dd in Asia/Seoul of captured_at
  source TEXT NOT NULL CHECK (source IN ('shortcut_photo','shortcut_note','vault','manual','voice')),
  kind TEXT NOT NULL CHECK (kind IN ('photo','voice','note','doc')),
  captured_at INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  caption TEXT,
  text TEXT,                         -- a note's body, a vault document, a transcript
  path TEXT,                         -- a vault document's path in the vault
  media_key TEXT,                    -- squirrel/{person}/items/{id}/orig.*; never sent out
  media_type TEXT,
  media_bytes INTEGER,
  sha256 TEXT NOT NULL,
  idem TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','transcribing','in_issue','skipped','held','deleted')),
  issue_id TEXT,                     -- sqi_... once numbered
  number INTEGER,                    -- 1..N in its issue, never numbered again
  error TEXT,
  UNIQUE (person_id, sha256, kind, day)
);
CREATE INDEX squirrel_items_day ON squirrel_items(person_id, day, captured_at);
CREATE INDEX squirrel_items_issue ON squirrel_items(issue_id, number);
CREATE INDEX squirrel_items_idem ON squirrel_items(person_id, idem);

-- One day's issue. page_id is set when the issue page is made (M2); until then the issue lives in these rows alone.
CREATE TABLE squirrel_issues (
  id TEXT PRIMARY KEY,               -- sqi_...
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  page_id TEXT REFERENCES pages(id) ON DELETE SET NULL,
  day TEXT NOT NULL,
  number INTEGER NOT NULL,           -- issue number since the first
  state TEXT NOT NULL DEFAULT 'collecting'
    CHECK (state IN ('collecting','drafted','awaiting_approval','approved','generating','ready','held','failed')),
  revision INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT,
  cover TEXT,
  essay_draft TEXT NOT NULL DEFAULT '',
  essay_edited TEXT,
  essay_lang TEXT NOT NULL DEFAULT 'en' CHECK (essay_lang IN ('en','ko')),
  essay_edited_at INTEGER,
  cost_estimate_micros INTEGER NOT NULL DEFAULT 0,
  cost_actual_micros INTEGER,
  cost_load_tier TEXT NOT NULL DEFAULT 'full' CHECK (cost_load_tier IN ('full','trim','brief','off')),
  approved_at INTEGER,
  audio_sha TEXT,
  audio_key TEXT,
  audio_ms INTEGER,
  audio_spoken_from TEXT CHECK (audio_spoken_from IN ('draft','edited')),
  voice_id TEXT,
  tts_model TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (person_id, day)
);
CREATE INDEX squirrel_issues_person ON squirrel_issues(person_id, day DESC);

-- One item's decision in an issue: the agent's, checked by code; 'human' rows are the person's corrections.
CREATE TABLE squirrel_decisions (
  issue_id TEXT NOT NULL REFERENCES squirrel_issues(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES squirrel_items(id) ON DELETE CASCADE,
  intent TEXT NOT NULL CHECK (intent IN ('lead','support','archive','noise','edit_request','question')),
  category TEXT CHECK (category IN ('A','B','C')),
  reason TEXT NOT NULL DEFAULT '',
  confidence REAL NOT NULL DEFAULT 0,
  insight TEXT,
  source_refs TEXT NOT NULL DEFAULT '[]',
  decided_by TEXT NOT NULL CHECK (decided_by IN ('agent','human','rule')),
  decided_at INTEGER NOT NULL,
  corrected_from TEXT,
  PRIMARY KEY (issue_id, item_id)
);

-- Append-only log of what was done to an issue; n is the cursor an agent reads after.
CREATE TABLE squirrel_events (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_id TEXT NOT NULL REFERENCES squirrel_issues(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  op TEXT NOT NULL,
  actor TEXT NOT NULL CHECK (actor IN ('person','agent','worker')),
  payload TEXT NOT NULL DEFAULT '{}',
  idem TEXT,
  at INTEGER NOT NULL
);
CREATE UNIQUE INDEX squirrel_events_idem ON squirrel_events(issue_id, idem) WHERE idem IS NOT NULL;
CREATE INDEX squirrel_events_issue ON squirrel_events(issue_id, n);
