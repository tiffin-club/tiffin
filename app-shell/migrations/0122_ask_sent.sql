-- What was sent for an ask (src/ask/sent.ts), so that it comes to one work however often it is sent: `sent` the hash of the call, `sent_at`
-- when it began (NULL once it was refused), `making` the id of the page it makes, where it makes one.
ALTER TABLE asks ADD COLUMN sent TEXT;
ALTER TABLE asks ADD COLUMN sent_at INTEGER;
ALTER TABLE asks ADD COLUMN making TEXT;
