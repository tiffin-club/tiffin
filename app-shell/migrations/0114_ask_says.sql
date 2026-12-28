-- What was said back and forth over an ask after its first words (src/ask/says.ts): the lines of the AI that has it, and the
-- person's own answers and further words, in the order they came. What the AI said last stays in asks.working too.
CREATE TABLE ask_says (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ask_id TEXT NOT NULL REFERENCES asks (id) ON DELETE CASCADE,
  app TEXT,                  -- the AI that said it; NULL where the person did
  said TEXT NOT NULL,
  at INTEGER NOT NULL        -- ms
);
CREATE INDEX ask_says_ask ON ask_says (ask_id, id);
-- What was given with the words of an ask: its bytes are in R2 at asks/{ask_id}/{n}, and `key` opens it to the AI that takes the ask.
CREATE TABLE ask_files (
  ask_id TEXT NOT NULL REFERENCES asks (id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  say_id INTEGER,            -- the later words it came with (ask_says.id); NULL: the first ones
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (ask_id, n)
);
-- What the AI that took it asks back, as JSON {said, answers, at}, till the person answers; NULL where it asks nothing.
ALTER TABLE asks ADD COLUMN asking TEXT;
-- When the person last said more to it, till the AI has read that; NULL once it has.
ALTER TABLE asks ADD COLUMN more_at INTEGER;
