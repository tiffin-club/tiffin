-- What one person last saw of one page: the keys of its items when it came on stage (src/page/fresh.ts). Items not
-- among them are fresh for that person the next time the page is served.
CREATE TABLE page_seen (
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  items TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (page_id, person_id)
);
