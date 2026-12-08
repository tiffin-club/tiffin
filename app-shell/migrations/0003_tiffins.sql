-- A tiffin made from a store: one per store, refreshed whenever anyone makes it again. Its products are the store's own
-- answer (JSON-LD on its pages), kept as read. `verified` is set only when the brand proves the store is theirs; only a
-- verified tiffin will take people to checkout (docs/MARKETS.md).
CREATE TABLE tiffins (
  id TEXT PRIMARY KEY,
  origin TEXT NOT NULL,
  name TEXT NOT NULL,
  made_by TEXT REFERENCES people(id) ON DELETE SET NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  made_at INTEGER NOT NULL
);
CREATE INDEX tiffins_made_by ON tiffins(made_by, made_at);
CREATE INDEX tiffins_made_at ON tiffins(made_at);
