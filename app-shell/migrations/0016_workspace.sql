-- A person's Google Workspace, connected so their agent can read their Calendar (and Gmail where it is on). Read-only
-- grants only; the refresh and access tokens are sealed per person (src/model/vault.ts) and never leave the Worker.
CREATE TABLE workspaces (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  email TEXT NOT NULL,              -- the Google account; it is the person's own, another one is refused
  scopes TEXT NOT NULL,             -- JSON: the scopes Google actually granted
  refresh_enc TEXT NOT NULL,        -- JSON Sealed
  access_enc TEXT,                  -- JSON Sealed, until it expires
  expires_at INTEGER NOT NULL DEFAULT 0, -- ms: the access token's end
  client TEXT NOT NULL,             -- 'agent' | 'login': a refresh token only works with the client that made it
  connected_at INTEGER NOT NULL
);
