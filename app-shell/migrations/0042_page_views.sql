-- A view (the upload pivot, D6; src/page/views.ts): the page played two seconds or more, counted once a person a day,
-- never its owner's own. viewer: a person's id, or 'v:' and the visitor cookie of someone signed out. via: 'link' (opened
-- by its key) or 'lounge'. Its owner alone sees these numbers (Details).
CREATE TABLE page_views (
  page_id TEXT NOT NULL,
  viewer TEXT NOT NULL,
  day INTEGER NOT NULL, -- days since 1970, UTC
  via TEXT NOT NULL CHECK (via IN ('link', 'lounge')),
  at INTEGER NOT NULL, -- ms
  PRIMARY KEY (page_id, viewer, day)
);
