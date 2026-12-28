-- One-tap pairing (src/connector/pair.ts): a code a person hands to an agent that cannot open a sign-in page. Only its
-- SHA-256 is kept. It lives five minutes and works once (`used_at`); a new one takes the place of the unused one before.
CREATE TABLE app_pairs (
  hash TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX app_pairs_person ON app_pairs(person_id);
