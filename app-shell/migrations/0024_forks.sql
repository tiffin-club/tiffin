-- A Lounge tiffin made a person's own (spec 12-11, Lounge Fork): a 1:1 copy of what was read of the store and the pages
-- it was published with, theirs alone, kept up from the store once a day (src/store/fork.ts). It names the store tiffin it
-- came from, but outlives it: the copy is never taken back.
CREATE TABLE forks (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  tiffin_id TEXT NOT NULL,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  made_at INTEGER NOT NULL,
  kept_at INTEGER NOT NULL,
  UNIQUE (person_id, tiffin_id)
);
