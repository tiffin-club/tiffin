-- The beat (src/beat/beat.ts): each tick the system does one real piece of the daily work end to end (the cron, the
-- queue, a source read, a write) and leaves its last beat here; /api/health reads it.
CREATE TABLE beats (
  name TEXT PRIMARY KEY,   -- what beat: 'weather'
  ok INTEGER NOT NULL,     -- 1 when the source answered and the row was written
  code TEXT NOT NULL DEFAULT '',
  release TEXT,
  at INTEGER NOT NULL      -- ms
);
