-- What came of an ask, shown by the one who said it to the maker of the work it was made from (src/ask/asks.ts), and to no
-- one else: their words, what changed, and the page, which plays for that person and may be answered with a spin-off
-- while it stays shown.
ALTER TABLE asks ADD COLUMN shown_to TEXT REFERENCES people (id) ON DELETE SET NULL; -- that maker; kept once taken back, so what they put away stays away
ALTER TABLE asks ADD COLUMN shown_at INTEGER; -- NULL: not shown, or taken back
ALTER TABLE asks ADD COLUMN met_at INTEGER;   -- when that maker had it on the stage
ALTER TABLE asks ADD COLUMN put_at INTEGER;   -- when that maker put it away
CREATE INDEX asks_shown ON asks (shown_to, shown_at) WHERE shown_to IS NOT NULL;
