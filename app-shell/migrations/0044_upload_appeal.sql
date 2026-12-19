-- An upload refused by the static purpose check (S3, src/make/purpose.ts) and appealed by its uploader: a person reads
-- the appeal line and either allows this exact upload (by the hash of its html and scripts) or upholds the refusal.
-- One appeal per person and upload; the answer is read when the same upload is sent again (src/page/appeal.ts).
CREATE TABLE upload_appeals (
  sha TEXT NOT NULL,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  says TEXT NOT NULL,
  note TEXT NOT NULL,
  at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'allowed', 'upheld')),
  decided_by TEXT,
  decided_at INTEGER,
  PRIMARY KEY (sha, person_id)
);
CREATE INDEX upload_appeals_waiting ON upload_appeals(state, at);
