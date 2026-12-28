-- An app of a person's that asked to hear at once what they say in tiffin (src/connector/events.ts, MCP Events by webhook).
-- The address it is called at and the key it signs with are kept sealed (src/model/vault.ts), and neither is ever logged.
CREATE TABLE event_subs (
  id TEXT PRIMARY KEY,       -- sub_...: the same person, address and event make the same one
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps (id) ON DELETE CASCADE,
  name TEXT NOT NULL,        -- the event
  kid TEXT NOT NULL, iv TEXT NOT NULL, ct TEXT NOT NULL,
  made_at INTEGER NOT NULL,
  checked_at INTEGER NOT NULL, -- when the address last answered its challenge
  until INTEGER,             -- past it nothing is sent; NULL: until it is let go
  missed INTEGER NOT NULL DEFAULT 0 -- how many in a row did not reach it
);
CREATE INDEX event_subs_person ON event_subs (person_id, made_at);
-- The app an ask was sent to, and when it said it had it. It has not taken the ask by that.
ALTER TABLE asks ADD COLUMN told_app TEXT;
ALTER TABLE asks ADD COLUMN told_at INTEGER;
