-- What an upload says of a page beside the page itself (owner 2026-12-24, src/page/terms.ts): what it sells, whose work
-- and money is in it, and the brief it was made to. A table of its own, so no read of `pages` can carry the brief out.
CREATE TABLE page_terms (
  page_id TEXT PRIMARY KEY,
  commerce TEXT,
  provenance TEXT,
  for_whom TEXT,
  at INTEGER NOT NULL
);
