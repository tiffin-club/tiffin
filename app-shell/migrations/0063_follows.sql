-- A person follows a maker from their @name page (owner 12-21, after the profile benchmark): the maker's page counts who
-- follows, and the Lounge brings a followed maker's unread works first (src/page/maker.ts). Asked by a work, never by an id.
CREATE TABLE follows (
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  maker_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  at INTEGER NOT NULL, -- ms, when they began to follow
  PRIMARY KEY (person_id, maker_id)
);
CREATE INDEX follows_maker ON follows (maker_id);
