-- What operators and the system did that someone may need to answer for (security review 12-21, A3): every /admin act,
-- a refresh token used twice (S2) and an account deleted. Written only: no code deletes or changes a row.
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  actor TEXT NOT NULL,
  role TEXT,
  action TEXT NOT NULL,
  target TEXT,
  before TEXT,
  after TEXT,
  place TEXT NOT NULL DEFAULT ''
);
CREATE INDEX audit_log_at ON audit_log(at);

-- Hermes keeps its own knobs from now on (key 'hermes:' + knob, src/admin/settings.ts knobKey), starting from the ones it
-- read until now, so nothing it runs on changes today.
INSERT OR IGNORE INTO settings (key, value, set_by, set_at) SELECT 'hermes:' || key, value, set_by, set_at FROM settings WHERE key NOT LIKE 'hermes:%';
