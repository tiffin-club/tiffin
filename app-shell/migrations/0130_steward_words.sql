-- What a project's steward says of it, on its page (src/page/steward.ts); '' for nothing. It goes with them.
ALTER TABLE library_stewards ADD COLUMN words TEXT NOT NULL DEFAULT '';
