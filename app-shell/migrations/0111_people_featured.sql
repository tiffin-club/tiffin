-- 1 for a Featured account: its works arrive finished, so its agent's uploads are held to what is safe and what plays, and are
-- told nothing of the craft (src/page/featured.ts). No screen, tool or call sets it.
ALTER TABLE people ADD COLUMN featured INTEGER NOT NULL DEFAULT 0;
