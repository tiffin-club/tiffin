-- A page's link lives until its owner stops it (the upload pivot, D4; src/page/link.ts). link_gen is the number its key
-- is signed with: Stop link makes it negative (nothing opens), New link counts it on (the old key stays shut).
ALTER TABLE pages ADD COLUMN link_gen INTEGER NOT NULL DEFAULT 1;
