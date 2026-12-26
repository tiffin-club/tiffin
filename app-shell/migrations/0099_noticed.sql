-- What an AI of a person's noticed in a page of theirs (CONTEXT.md Notice, src/ask/notice.ts): a mark on the work with the words of
-- what it would do, and nothing of the page changed. One an AI a page: its next takes the place of its last.
CREATE TABLE noticed (
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,  -- the page itself, never its Lounge copy
  app TEXT NOT NULL,         -- the AI, by the name it connected with
  words TEXT NOT NULL,       -- what it would do, as the person would say it
  x INTEGER, y INTEGER,      -- the point on the page, in px of the screen it was seen on; NULL: of the whole page
  w INTEGER, h INTEGER,      -- that screen
  seen TEXT NOT NULL,        -- the page as it stood then: a change by its name, or when its row last moved. It is shown while that stands
  at INTEGER NOT NULL,       -- ms
  put_at INTEGER,            -- when the person put it away
  PRIMARY KEY (page_id, app)
);
