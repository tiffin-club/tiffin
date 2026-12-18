-- A Lounge page someone made theirs (owner 12-18, "Make it mine"): it stands in their Mine as the Lounge page itself,
-- so a page kept up every day (Artemis, Claude) stays alive there. Listed in Mine while it is in the Lounge.
CREATE TABLE kept_pages (
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  page_id TEXT NOT NULL,
  at INTEGER NOT NULL, -- ms, when it was made theirs
  PRIMARY KEY (person_id, page_id)
);
