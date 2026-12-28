-- 1 where the work proposed the words with tiffin.ask() and the person sent them (src/ask/proposed.ts); NULL where the person said them.
ALTER TABLE asks ADD COLUMN proposed INTEGER;
