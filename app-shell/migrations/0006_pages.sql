-- Tiffins made from a person's talk, and the pages the agent made into a tiffin. A page always belongs to one tiffin:
-- a talk tiffin of the person's, or a store tiffin they hold. There is no place for pages of no tiffin.
CREATE TABLE talk_tiffins (
  id TEXT PRIMARY KEY,              -- 'm-' + 32 hex
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kit TEXT,                         -- JSON brand kit, set by its first page that carries one (src/page/kit.ts)
  made_at INTEGER NOT NULL
);
CREATE INDEX talk_tiffins_person ON talk_tiffins(person_id);
CREATE TABLE pages (
  id TEXT PRIMARY KEY,              -- 'p-' + 32 hex
  talk_id TEXT REFERENCES talk_tiffins(id) ON DELETE CASCADE,
  store_id TEXT REFERENCES tiffins(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  color TEXT NOT NULL,
  brief TEXT NOT NULL,              -- what the talk said the page would hold
  at TEXT,                          -- R2 key of the page as the model wrote it, marked by the server
  html TEXT,                        -- the same, where there is no R2 (a local run)
  rail TEXT NOT NULL,               -- 'plan' | 'house': whose cost it was
  made_at INTEGER NOT NULL,
  CHECK ((talk_id IS NULL) <> (store_id IS NULL))
);
CREATE INDEX pages_talk ON pages(talk_id, made_at);
CREATE INDEX pages_store ON pages(store_id, made_at);
