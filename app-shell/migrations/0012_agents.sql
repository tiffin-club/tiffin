-- A person's own agent their tiffin agent runs on (src/model/agent.ts): Hermes Agent's API server, or any gateway that
-- speaks OpenAI's chat completions. The key is sealed per person (src/model/vault.ts) and never shown again.
CREATE TABLE agents (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  base TEXT NOT NULL,               -- the /v1 address it answers at, https only
  key_enc TEXT NOT NULL,            -- JSON Sealed
  model TEXT NOT NULL,              -- the model it said it serves, first of its list
  use INTEGER NOT NULL DEFAULT 1,   -- the agent runs on it (1) or not (0)
  connected_at INTEGER NOT NULL
);
