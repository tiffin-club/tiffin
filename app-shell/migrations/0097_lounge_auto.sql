-- A work that goes to the Lounge by itself ten minutes after it is up, unless its maker stops it, and one kept in Mine for
-- something in it that may be somebody's own (src/page/byitself.ts). One row a page; a page with none goes nowhere by itself.
CREATE TABLE lounge_auto (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  due_at INTEGER,
  kinds TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX lounge_auto_due ON lounge_auto (due_at) WHERE state = 'goes';
-- 1 where the person said that their works stay in Mine: none of theirs goes by itself.
ALTER TABLE people ADD COLUMN only_me INTEGER NOT NULL DEFAULT 0;
