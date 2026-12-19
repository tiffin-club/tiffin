-- The upload check, least cost (docs/UPLOAD_CHECK.md; src/make/looks.ts): what one look found, kept against a hash of
-- the html and every file and the gate's version, so the same upload (a take resent unchanged, a copy) spends no look.
-- result: JSON {faults, looked, gates}. ok: 1 when the page was kept, 0 when refused (a refusal is kept a day only).
CREATE TABLE looks (
  hash TEXT PRIMARY KEY,
  result TEXT NOT NULL,
  ok INTEGER NOT NULL,
  at INTEGER NOT NULL -- ms
);
-- A page kept with its look put off because the day's C-Side budget was spent: when it was put off (ms). The keeper's
-- tick looks at these the next UTC day, oldest first, and clears it once looked (src/page/due.ts). NULL otherwise.
ALTER TABLE page_meta ADD COLUMN look_due INTEGER;
