-- What the owner tunes at run time on /admin (src/admin/settings.ts): one row a knob, read on each request and on each
-- run (cached up to 10 s in a Worker), so a change needs no deploy. A knob with no row has its value in code.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  set_by TEXT NOT NULL,
  set_at INTEGER NOT NULL
);
