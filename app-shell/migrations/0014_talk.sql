-- The talk with the tiffin agent, kept (owner 12-09): every window and device a person has open reads the same talk,
-- and what was said is on record (src/model/lines.ts).
CREATE TABLE talk_lines (
  n INTEGER PRIMARY KEY AUTOINCREMENT, -- the cursor a window reads after
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  win TEXT NOT NULL DEFAULT '',     -- the window it was said in, which already shows it
  who TEXT NOT NULL,                -- 'me' (the person) | 'agent'
  text TEXT NOT NULL DEFAULT '',
  att INTEGER NOT NULL DEFAULT 0,   -- how many things the person attached (never the files themselves)
  tap INTEGER NOT NULL DEFAULT 0,   -- 1: tapped from an offer
  shows TEXT,                       -- JSON, the agent's: offers, the way out, a store, a visual
  at INTEGER NOT NULL
);
CREATE INDEX talk_lines_person ON talk_lines (person_id, n);
-- The window a line to Hermes was said in, so that window does not show it twice.
ALTER TABLE hermes_lines ADD COLUMN win TEXT NOT NULL DEFAULT '';
