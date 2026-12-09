-- A tiffin is the curator's board for one track (owner 12-09: like a channel, and its pages like threads). A page the
-- curator makes belongs to one tiffin and is shared on its own. Its files and data are kept in R2 under pages/{id}/
-- (index.html, assets/, data.json); D1 keeps what a feed card needs, and what was said and done on it.

-- How the curator keeps this tiffin, as agreed with the person: the upkeep contract as JSON (src/track/upkeep.ts).
ALTER TABLE tracks ADD COLUMN upkeep TEXT;
-- Who kept it last ('tiffin', 'app:{name}', 'person') and when (ms): tiffin's agent keeps it a cadence after that.
ALTER TABLE tracks ADD COLUMN kept_by TEXT;
ALTER TABLE tracks ADD COLUMN kept_at INTEGER;

CREATE TABLE pages (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
  made_by TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subtitle TEXT,
  cover TEXT,                          -- the asset its card shows, by name
  color TEXT NOT NULL DEFAULT '#121110',
  made_at INTEGER NOT NULL,            -- ms
  updated_at INTEGER NOT NULL          -- ms, the last time its data changed
);
CREATE INDEX pages_track ON pages (track_id, made_at);
CREATE INDEX pages_made_by ON pages (made_by, made_at);

-- What one person did on one page, kept between visits: a small JSON object the page writes key by key.
CREATE TABLE page_state (
  page_id TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (page_id, person_id)
);

-- The alignment of one tiffin: the curator and the person, about how it is kept and what they want to see. The
-- curator asks or tells; the person answers in the app, or from inside a page (then page_id and where it stood).
CREATE TABLE alignment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  track_id TEXT NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
  who TEXT NOT NULL CHECK (who IN ('curator', 'person')),
  text TEXT NOT NULL,
  page_id TEXT REFERENCES pages (id) ON DELETE SET NULL,
  state TEXT,
  made_at INTEGER NOT NULL
);
CREATE INDEX alignment_track ON alignment (track_id, id);
