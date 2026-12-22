-- What a person's own use of pages leaves, one row a person a page (src/marks/signals.ts), so it follows them from device
-- to device. The device works each value out and sends it; the server keeps only these numbers, and the person can wipe them.
-- read_at: when the page was first read (in Focus as long as a view). used: the plays of their own page they have seen.
-- w: the signal, a signed weight as of w_at, which the device fades with time. h: the hour of day (0 to 23, theirs) it was last given.
-- left_at: when they last left the page; done: 1 when they stayed with it to the end, so it is not offered to resume.
CREATE TABLE signals (
  person_id TEXT NOT NULL,
  page_id TEXT NOT NULL,
  read_at INTEGER,
  used INTEGER,
  w REAL NOT NULL DEFAULT 0,
  w_at INTEGER,
  h INTEGER,
  left_at INTEGER,
  done INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (person_id, page_id)
);
CREATE INDEX signals_left ON signals(person_id, left_at);
