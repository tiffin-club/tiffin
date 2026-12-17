-- Staging and Hermes are two Workers on one D1 and one R2 (wrangler.toml). A page keeps the place it was made in, and
-- is played and listed only there (src/page/bundle.ts placeOf): '' for the D1's own host (production, staging),
-- 'hermes' for hermes.tiffin.club. What Hermes made before this column is known by its maker or its Hermes thread.
ALTER TABLE pages ADD COLUMN place TEXT NOT NULL DEFAULT '';
UPDATE pages SET place = 'hermes' WHERE origin = 'hermes' OR id IN (SELECT page_id FROM hermes_lines WHERE page_id IS NOT NULL);
