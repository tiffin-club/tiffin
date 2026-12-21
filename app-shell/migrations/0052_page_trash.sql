-- A page's Trash (P0-3, Moonwalk adoption 2026-12-21): deleting a page, by its owner or an agent of theirs, puts it in the
-- Trash for 30 days, where it plays, lists and shares nowhere, and can be brought back whole under the same link. The
-- clock erases it after that; its owner alone can erase it sooner, in the app. An account's wipe still erases at once.
ALTER TABLE pages ADD COLUMN deleted_at INTEGER;
ALTER TABLE pages ADD COLUMN deleted_by TEXT;
CREATE INDEX pages_deleted ON pages (deleted_at) WHERE deleted_at IS NOT NULL;
