-- Hide from Mine (owner 2026-12-21, D3): its owner takes a page out of Mine alone; it stays in the Lounge and on its link,
-- and comes back with one tap. `hidden_at` stays what a page made again leaves behind (src/page/make.ts), out of everywhere.
ALTER TABLE pages ADD COLUMN mine_hidden_at INTEGER;
