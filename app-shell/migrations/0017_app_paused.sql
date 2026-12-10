-- An app a person switched off (src/connector/connections.ts): it stays connected, its tokens kept, but its calls are
-- refused until they switch it back on. A row is a pause.
CREATE TABLE app_paused (
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  PRIMARY KEY (person_id, app_id)
);
