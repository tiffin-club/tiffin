-- A thumb up or down on a comment (owner 12-11: the comment sheet as YouTube's). One vote per person and comment; taking
-- it back deletes the row. The comment's likes are its up votes.
CREATE TABLE comment_votes (
  comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  vote TEXT NOT NULL CHECK (vote IN ('up', 'down')),
  PRIMARY KEY (comment_id, person_id)
);
