-- A page the curator made as a bundle (owner 12-09: the page runtime). Its files and its data are kept in R2 under
-- pages/{id}/ (index.html, assets/, data.json); D1 keeps what a feed card needs, who made it, and what people did on it.
CREATE TABLE pages (
  id TEXT PRIMARY KEY,
  made_by TEXT REFERENCES people (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  cover TEXT,                          -- the asset its card shows, by name
  color TEXT NOT NULL DEFAULT '#121110',
  made_at INTEGER NOT NULL,            -- ms
  updated_at INTEGER NOT NULL          -- ms, the last time its data changed
);
CREATE INDEX pages_made_by ON pages (made_by, made_at);

-- What one person did on one page, kept between visits: a small JSON object the page writes key by key.
CREATE TABLE page_state (
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (page_id, person_id)
);

-- What a person told the curator from inside a page, with where the page stood: the next page is made from it.
CREATE TABLE page_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  state TEXT,
  made_at INTEGER NOT NULL
);
CREATE INDEX page_feedback_page ON page_feedback (page_id, made_at);
