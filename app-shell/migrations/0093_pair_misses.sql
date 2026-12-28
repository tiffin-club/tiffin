-- One-tap pairing (src/connector/pair.ts) tells a refused agent why. A code a newer one took the place of is kept, marked,
-- until its day is over, so it is told apart from one tiffin never made.
ALTER TABLE app_pairs ADD COLUMN replaced_at INTEGER;
-- A code that let nobody in: when, why (one of tiffin's own words), whose where the code was theirs, the name the agent gave,
-- and its network as a hash for a day, by which guessing is held. Never the code, nor any part of it. Kept 30 days.
CREATE TABLE pair_misses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  reason TEXT NOT NULL,
  person_id TEXT,
  app TEXT NOT NULL DEFAULT '',
  caller TEXT NOT NULL DEFAULT ''
);
CREATE INDEX pair_misses_reason ON pair_misses (reason, at);
CREATE INDEX pair_misses_caller ON pair_misses (caller, reason, at);
