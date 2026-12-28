-- Requests to take a page down that the law gives a time for (src/page/legal.ts): sent by anyone, signed in or not, and
-- answered by a person. The id is the receipt: who holds it reads how the request stands, and nothing else of it.
CREATE TABLE legal_requests (
  id TEXT PRIMARY KEY, -- 'lr_' and 24 letters and digits
  kind TEXT NOT NULL CHECK (kind IN ('intimate', 'copyright', 'child')),
  page_id TEXT NOT NULL, -- kept when the page goes: no reference
  url TEXT NOT NULL, -- the link as it was given
  says TEXT NOT NULL, -- what in the page, and where
  work TEXT, -- copyright: the work that was used
  acting TEXT CHECK (acting IN ('self', 'for')), -- the person or owner, or someone acting for them
  name TEXT, -- their signature; a child's safety may be reported without one
  email TEXT,
  at INTEGER NOT NULL,
  due_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'removed', 'refused')),
  decided_at INTEGER,
  decided_by TEXT,
  why TEXT, -- refused: the reason, as its sender reads it
  pages TEXT -- removed: JSON of every page taken down for it, copies with it
);
CREATE INDEX legal_requests_open ON legal_requests (due_at) WHERE state = 'open';
