-- Remix only where the maker allows it (owner 2026-12-24): off until they turn it on, for every page, old and new.
ALTER TABLE pages ADD COLUMN remix_ok INTEGER NOT NULL DEFAULT 0;
