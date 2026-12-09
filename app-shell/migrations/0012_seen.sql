-- What tiffin's keeper saw of each source the last time it kept the tiffin (src/track/sources.ts, Seen): its etag,
-- last-modified, a hash of what it said and the feed items it already read. Nothing changed: no model is asked.
ALTER TABLE tracks ADD COLUMN seen TEXT;
