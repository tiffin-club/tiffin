-- A page opened by its own maker (src/page/views.ts opened): once a day, apart from its views, which are other people's.
-- page_id is the original's; its maker is the page's. home: 1 where the app was on a Home Screen that day.
CREATE TABLE own_opens (
  page_id TEXT NOT NULL,
  day INTEGER NOT NULL, -- days since 1970, UTC
  home INTEGER NOT NULL DEFAULT 0 CHECK (home IN (0, 1)),
  at INTEGER NOT NULL, -- ms, the last that day
  PRIMARY KEY (page_id, day)
);
