-- People who joined tiffin, their sign-ins, and short-lived answers held on a device (sign-in state, the account
-- waiting on the birth date and the agreement, the birth date's verdict). Nothing here is shared with Campsite.
CREATE TABLE people (
  id TEXT PRIMARY KEY,              -- 'g_' + Google's subject
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  picture TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,      -- ms
  agreed_at INTEGER,                -- when the Terms and the Privacy Policy were agreed to
  personal INTEGER NOT NULL DEFAULT 0, -- whether what they tell may shape their first pages
  about TEXT                        -- JSON: topics they chose
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,      -- SHA-256 of the cookie's token; the token itself is never kept
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_person ON sessions(person_id);
CREATE TABLE held (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX held_expiry ON held(expires_at);
