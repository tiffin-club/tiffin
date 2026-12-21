-- Templates (P1-3, Moonwalk adoption 2026-12-21): the pages someone at tiffin picked as starters, in the order picked, and
-- for a page remixed from one, which (its Details say so). A starter goes when its page is erased.
CREATE TABLE starter_pages (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
ALTER TABLE pages ADD COLUMN remixed_from TEXT;
