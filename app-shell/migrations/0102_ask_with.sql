-- The other work a person put with the one they said it to (src/ask/second.ts), as they were shown it: its own page, or its Lounge copy. NULL where there is none.
ALTER TABLE asks ADD COLUMN with_id TEXT;
