-- The owner sent the page to the Lounge: everyone sees it there, newest sent first (NULL: Mine alone).
ALTER TABLE pages ADD COLUMN lounge_at INTEGER;
CREATE INDEX pages_lounge ON pages (lounge_at);
