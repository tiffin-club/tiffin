-- An upload over the connector that did not go up (src/connector/misses.ts): which app, by which tool, the reason in one of
-- tiffin's own codes, and the size where it is known; never what was sent. `place`: NULL where it is not known. `upload`: the
-- id of an upload that was started and never finished, so it is kept once. Kept 30 days.
CREATE TABLE upload_misses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  person_id TEXT NOT NULL,
  app TEXT NOT NULL DEFAULT '',
  tool TEXT NOT NULL,
  reason TEXT NOT NULL,
  size INTEGER,
  place TEXT,
  upload TEXT UNIQUE
);
CREATE INDEX upload_misses_at ON upload_misses (at);
CREATE INDEX upload_misses_person ON upload_misses (person_id, at);
