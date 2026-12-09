-- tiffin as a gateway for a person's own Hermes Agent (src/hermes/gateway.ts, from Campsite #306/#309). Hermes runs on
-- their machine and asks: a long poll for the person's words, a POST for each answer or page.
CREATE TABLE hermes_seats (
  hash TEXT PRIMARY KEY,            -- sha256 of the seat's token (tf_...): the token itself is never kept
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  name TEXT NOT NULL,               -- the machine that asked for it, as the phone showed it before the tap
  seen_at INTEGER NOT NULL DEFAULT 0,   -- ms: its last poll (connected when recent)
  typing_at INTEGER NOT NULL DEFAULT 0, -- ms: it said it is working (0 once it answers)
  made_at INTEGER NOT NULL
);
CREATE INDEX hermes_seats_person ON hermes_seats (person_id);
CREATE TABLE hermes_lines (
  n INTEGER PRIMARY KEY AUTOINCREMENT, -- the cursor Hermes reads after
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  who TEXT NOT NULL,                -- 'me' (the person) | 'hermes'
  seat TEXT,                        -- which Hermes answered
  text TEXT NOT NULL DEFAULT '',
  page_id TEXT,                     -- a page it sent, in the person's Hermes tiffin
  next TEXT,                        -- JSON: what the person might say next, as taps
  at INTEGER NOT NULL
);
CREATE INDEX hermes_lines_person ON hermes_lines (person_id, n);
