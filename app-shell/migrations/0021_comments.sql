-- What a signed-in person says under a page in the Lounge (owner 12-11: "라운지는 댓글 만들어야"; Campsite's grammar:
-- a comment, replies folded under it, your own can go). A reply has its comment's id in parent_id; there is no reply
-- to a reply. Deleting a comment deletes its replies (src/marks/comments.ts).
CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  parent_id TEXT,
  text TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX comments_page ON comments(page_id, at);
