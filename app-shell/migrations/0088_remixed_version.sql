-- The version of its original a page was made from (src/page/line.ts), beside remixed_from. NULL: not known.
ALTER TABLE pages ADD COLUMN remixed_version INTEGER;
-- What was made from a page is asked for by the page, and so is its Lounge copy.
CREATE INDEX pages_remixed_from ON pages (remixed_from) WHERE remixed_from IS NOT NULL;
CREATE INDEX pages_copy_of ON pages (copy_of) WHERE copy_of IS NOT NULL;
