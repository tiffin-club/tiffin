-- A maker pins up to three of their Lounge works to the top of their @name page (owner 12-21, after the Claude profile
-- benchmark). When it was pinned: the latest pin leads, and a fourth lets the oldest go (src/page/maker.ts pinOf).
ALTER TABLE pages ADD COLUMN pinned_at INTEGER;
