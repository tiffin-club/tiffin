-- What a person's agent runs on. A ChatGPT plan they connect (tokens sealed per person, never pooled), or the house
-- Claude key, counted per person and in all per day so it cannot run away.
CREATE TABLE plans (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  sub TEXT NOT NULL,                -- OpenAI's subject for the ChatGPT account
  email TEXT NOT NULL DEFAULT '',
  sid TEXT,                         -- OpenAI's session for this sign-in, when the ID token names one
  access_enc TEXT NOT NULL,         -- JSON Sealed (src/model/vault.ts)
  refresh_enc TEXT NOT NULL,
  expires_at INTEGER NOT NULL,      -- ms: the access token's end
  models TEXT NOT NULL DEFAULT '[]',-- JSON: what the plan serves this account, in OpenAI's order
  status TEXT NOT NULL DEFAULT 'ok',-- 'ok' | 'reconnect'
  use INTEGER NOT NULL DEFAULT 1,   -- the agent runs on the plan (1) or on the house key (0)
  connected_at INTEGER NOT NULL
);
CREATE INDEX plans_sub ON plans(sub);
CREATE INDEX plans_sid ON plans(sid);
CREATE TABLE spend (
  key TEXT NOT NULL,                -- 'p:' + person, or 'all'
  day TEXT NOT NULL,                -- UTC yyyy-mm-dd
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, day)
);
