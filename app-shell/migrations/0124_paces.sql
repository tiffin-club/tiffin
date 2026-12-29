-- How fast the app answered a hand on a device (src/beat/pace.ts): on a twin alone, kept 30 days. Nobody's name, and no work's.
CREATE TABLE paces (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL, -- ms
  release TEXT,        -- the commit that took it
  build TEXT NOT NULL, -- the app's own file it ran
  device TEXT NOT NULL,
  moves TEXT NOT NULL  -- JSON, [{m, d, p, g, s, f, w, n}]
);
CREATE INDEX paces_at ON paces (at);
