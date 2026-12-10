-- A person's Google Workspace connection (src/connector/workspace.ts): what they allowed tiffin's agent to read in Calendar,
-- Drive and Gmail. Tokens are sealed per person (src/model/vault.ts); the account stays the Google one they signed in with.
CREATE TABLE google_grants (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  scopes TEXT NOT NULL,             -- JSON: the products Google actually granted ('calendar', 'drive', 'gmail')
  access_enc TEXT NOT NULL,         -- JSON Sealed
  refresh_enc TEXT NOT NULL,
  expires_at INTEGER NOT NULL,      -- ms: the access token's end
  status TEXT NOT NULL DEFAULT 'ok',-- 'ok' | 'reconnect' (Google ended the grant) | 'refused' (Google's MCP refuses this app)
  use INTEGER NOT NULL DEFAULT 1,   -- the agent may read (1) or not (0)
  connected_at INTEGER NOT NULL
);
