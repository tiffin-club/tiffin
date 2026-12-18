-- A checkout handoff (CONTEXT.md): a tap on Buy on a store tiffin's page that sent the person to the store (owner 12-18,
-- VC Lounge D4). It keeps who brought the person there: the store tiffin, the curator who published it, and the fork
-- the tap came through and whose it is. A matched order is attributed from these; nothing is paid out from here.
CREATE TABLE handoffs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL,   -- t-{tiffin}.{n} or f-{fork}.{n}: the page Buy was tapped on
  tiffin_id TEXT NOT NULL, -- the store tiffin
  publisher_id TEXT REFERENCES people (id) ON DELETE SET NULL, -- who published the store tiffin, at the tap
  fork_id TEXT,            -- the fork the tap came through, if any
  fork_by TEXT REFERENCES people (id) ON DELETE SET NULL,      -- whose fork it is
  person_id TEXT REFERENCES people (id) ON DELETE SET NULL,    -- who tapped, if signed in
  url TEXT NOT NULL,       -- where they were sent: on the store's own site
  at INTEGER NOT NULL      -- ms
);
CREATE INDEX handoffs_tiffin ON handoffs (tiffin_id, at);
CREATE INDEX handoffs_publisher ON handoffs (publisher_id, at);
