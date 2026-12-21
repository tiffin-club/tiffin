-- Datasets (P1-1, Moonwalk adoption 2026-12-21): a person's named table of rows, outside any page, that several of their
-- pages read. Rows are written only by the person's agents (MCP); a page names the datasets it reads (pages.datasets) and
-- gets them from its first frame, read-only. Of a place, as pages are: staging and Hermes share one D1.
CREATE TABLE datasets (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'link')),
  row_count INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (person_id, place, name)
);
CREATE TABLE dataset_rows (
  dataset_id TEXT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  row_key TEXT NOT NULL,
  data_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (dataset_id, row_key)
);
-- The names of the datasets a page reads, as JSON, in the order given; NULL for a page that reads none (most).
ALTER TABLE pages ADD COLUMN datasets TEXT;
