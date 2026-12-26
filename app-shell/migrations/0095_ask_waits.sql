-- An address an app of a person's waits at for what they say in tiffin (src/connector/wait.ts), where it has none of its own
-- to be called at. Only the hash of its key is kept.
CREATE TABLE ask_waits (
  hash TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  made_at INTEGER NOT NULL,
  until INTEGER NOT NULL,    -- past it, it opens nothing
  seen_at INTEGER,           -- when the app last came to it; NULL: not yet
  told TEXT                  -- the asks it was given last time, a JSON list; given again, once, where it comes back and has not taken them
);
CREATE INDEX ask_waits_person ON ask_waits (person_id, app_id);
