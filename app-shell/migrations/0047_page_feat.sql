-- What a page is like, read once from its own html at upload (src/page/feat.ts): JSON {kind, hue, dark, motion}. The
-- Lounge's order for a person is worked out on their device from these and their own signals (web/src/rank.ts).
ALTER TABLE pages ADD COLUMN feat TEXT;
