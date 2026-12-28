-- The model an AI of theirs said it was as it took an ask, or as it sent what came of it, and its thinking level (src/ask/asks.ts); NULL where it did not say.
ALTER TABLE asks ADD COLUMN model TEXT;
ALTER TABLE asks ADD COLUMN thinking TEXT;
