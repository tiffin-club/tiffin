-- What a page cost to make and how fast (owner 12-11, for the comparison of the in-app agent with a connected one): one row
-- a page, beside it and additive (src/page/meta.ts). Made in the app, tiffin measured it from the run's ledger; made by a
-- connected app, the numbers are what that app said of its own work (reported = 1), so they are never mixed.
CREATE TABLE page_meta (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  run_id TEXT,
  models TEXT NOT NULL DEFAULT '[]',
  turns INTEGER,
  tokens_in INTEGER,
  tokens_out INTEGER,
  cache_read INTEGER,
  cache_write INTEGER,
  cost_micros INTEGER,
  list_micros INTEGER,
  ms INTEGER,
  first_ms INTEGER,
  enriched INTEGER,
  reported INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
