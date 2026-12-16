-- Where the page came from: 'tiffin' (the curator), 'hermes', 'app' (a connected AI app) or 'person' (uploaded by the
-- person as it is). A page the person uploaded says so at its foot. Pages made before this are given the maker of their
-- first revision, which publishing has always written.
ALTER TABLE pages ADD COLUMN origin TEXT NOT NULL DEFAULT 'tiffin';
UPDATE pages SET origin = COALESCE((SELECT CASE WHEN r.by LIKE 'app:%' THEN 'app' ELSE r.by END FROM page_revisions r WHERE r.page_id = pages.id ORDER BY r.id LIMIT 1), 'tiffin');
