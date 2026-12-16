-- The house took the page down (abuse, a rights claim): from that moment it plays nowhere, no file of it is served and
-- no feed, link or agent shows it, its maker included. NULL: up. Nothing is deleted, so it can be put back.
-- Set by hand: wrangler d1 execute DB --remote --command "UPDATE pages SET disabled_at = unixepoch() * 1000 WHERE id = '<id>'".
ALTER TABLE pages ADD COLUMN disabled_at INTEGER;
