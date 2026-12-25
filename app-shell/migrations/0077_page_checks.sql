-- A kept page that still waits for its look (src/page/checks.ts), one row a page. state: waiting, passed, failed, or stuck
-- where no box answered after every try. next_at: when it may be played next (ms), moved ahead while one plays it. at: when
-- it was asked, so what a look finds of a page that has changed since is dropped. paid: 1 once it was counted in its maker's day.
CREATE TABLE page_checks (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  next_at INTEGER NOT NULL,
  paid INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
CREATE INDEX page_checks_due ON page_checks (next_at) WHERE state = 'waiting';
INSERT INTO page_checks (page_id, state, next_at, at) SELECT page_id, 'waiting', look_due, look_due FROM page_meta WHERE look_due IS NOT NULL;
