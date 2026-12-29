-- The version of the work that answered a comment, as the agent that made the change said it (src/marks/answered.ts); NULL until one has.
ALTER TABLE comments ADD COLUMN answered_in INTEGER;
