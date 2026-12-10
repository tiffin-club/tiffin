-- The maker of a Lounge page's tiffin can heart a comment under it (owner 12-11: the comment sheet as YouTube's), and
-- anyone can report a comment, as a page is reported: it stays, one per person and comment (src/marks/comments.ts).
ALTER TABLE comments ADD COLUMN hearted INTEGER NOT NULL DEFAULT 0;
CREATE TABLE comment_reports (
  comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (comment_id, person_id)
);
