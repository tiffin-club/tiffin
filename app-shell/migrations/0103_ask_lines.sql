-- What is said back and forth over an ask once an AI of the person's is at it, and what that AI did for it, in order (src/ask/talk.ts).
-- `who`: `ai`, in its own words to them; `person`, what they added; `did`, one thing it did here, by its kind. `told_at`: when the AI was given what they added.
CREATE TABLE ask_lines (
  ask_id TEXT NOT NULL REFERENCES asks(id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  at INTEGER NOT NULL,
  who TEXT NOT NULL CHECK (who IN ('ai', 'person', 'did')),
  app TEXT,
  words TEXT NOT NULL,
  told_at INTEGER,
  PRIMARY KEY (ask_id, n)
);
