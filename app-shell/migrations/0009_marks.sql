-- What a signed-in person marked on a page: liked it, kept it as a favorite, or reported it (owner 12-09: the More
-- button, as Campsite's: Favorite and Report). One mark of a kind per person and page; taking a like or favorite back
-- deletes its row. A report stays.
CREATE TABLE marks (
  page_id TEXT NOT NULL,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('like', 'favorite', 'report')),
  at INTEGER NOT NULL,
  PRIMARY KEY (page_id, person_id, kind)
);
CREATE INDEX marks_person ON marks(person_id, kind, at);
