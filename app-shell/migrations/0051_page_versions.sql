-- A page's versions (P0-2, Moonwalk adoption 2026-12-21): every change an agent or its owner makes to a page is a version
-- that can be read and restored. A version names its files by content hash; the bytes of a file that was overwritten are
-- kept once at vers/{page_id}/{sha256} in R2, apart from pages/{id}/ (not copied to the Lounge, not exported, not counted).
CREATE TABLE page_versions (
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  version INTEGER NOT NULL, -- 1, 2, … for this page
  title TEXT NOT NULL,
  subtitle TEXT,
  cover TEXT,
  color TEXT NOT NULL,
  html_sha TEXT NOT NULL, -- index.html
  sent_sha TEXT, -- sent.html, when tiffin changed the page on the way in
  data_sha TEXT, -- pages/{id}/data/{sha}.json (page_revisions)
  files TEXT NOT NULL, -- JSON {path: sha256} of assets/
  by TEXT NOT NULL, -- 'person', 'app:{name}', 'hermes', 'tiffin'
  via TEXT NOT NULL CHECK (via IN ('mcp', 'http', 'app', 'system')),
  message TEXT, -- what changed, in a line the person reads
  at INTEGER NOT NULL, -- ms
  PRIMARY KEY (page_id, version)
);
CREATE INDEX page_versions_at ON page_versions (at);
