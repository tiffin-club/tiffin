-- AI apps connected to tiffin through its MCP server (src/connector): the apps that registered themselves, and the
-- tokens a person allowed one of them to hold. Tokens are kept only as SHA-256; codes and consent forms live in `held`.
CREATE TABLE apps (
  id TEXT PRIMARY KEY,              -- 'c_' + random
  name TEXT NOT NULL,
  redirects TEXT NOT NULL,          -- JSON: the return addresses it registered
  made_at INTEGER NOT NULL
);
CREATE TABLE app_tokens (
  hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL,               -- 'access' (1 h) or 'refresh' (90 days, rotated on use)
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX app_tokens_person ON app_tokens(person_id, app_id);
