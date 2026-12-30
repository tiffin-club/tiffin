-- The last good news each person has been shown (src/page/goodnews.ts): nothing of it or before is brought again.
CREATE TABLE news_seen (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  at INTEGER NOT NULL
);
