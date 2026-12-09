-- What a person keeps coming back to (owner 12-09): tiffin's core. One row per person and subject, however written.
CREATE TABLE tracks (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  key TEXT NOT NULL,                   -- the subject folded: case, width and spacing do not make a new track
  subject TEXT NOT NULL,               -- as the person first put it
  field TEXT,                          -- what it belongs to, such as baseball for a team
  cadence TEXT NOT NULL DEFAULT 'daily', -- how often its tiffin brings pages: daily | weekly
  asked INTEGER NOT NULL DEFAULT 1,    -- how many times it was asked for
  made_at INTEGER NOT NULL,            -- ms
  asked_at INTEGER NOT NULL,           -- ms, the last time
  UNIQUE (person_id, key)
);
CREATE INDEX tracks_person ON tracks (person_id, asked_at);
