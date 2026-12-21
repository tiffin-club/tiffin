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
