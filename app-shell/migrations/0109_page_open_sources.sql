-- The open source a page stands on, one row a project by its address (owner 2026-12-28, src/page/opensource.ts): the list
-- itself is JSON in page_terms.open_source (0108), said in the page's Details; this is the same list normalised, so a
-- page is found by what it is built with whatever its maker called the project (the reverse index:
-- SELECT page_id FROM page_open_sources WHERE url = ?). A spin-off keeps its original's list, merged by address.
CREATE TABLE page_open_sources (
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  url TEXT NOT NULL, -- https://github.com/owner/name in lower case: a project is one whatever case it was written in
  name TEXT NOT NULL, -- as its maker called it
  license TEXT, -- as the work states it; NULL where its maker did not say
  pos INTEGER NOT NULL, -- its place in the page's list, from 0
  at INTEGER NOT NULL, -- ms
  PRIMARY KEY (page_id, url)
);
CREATE INDEX page_open_sources_url ON page_open_sources(url);
