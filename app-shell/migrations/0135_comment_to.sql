-- The reply a reply answers, where it is not the comment at the head of its thread (src/marks/comments.ts): whom it is said to.
ALTER TABLE comments ADD COLUMN to_id TEXT;
