-- 1 for a person who has every change an app sends to a work of theirs wait for their yes (src/page/confirm.ts). Off for everyone until
-- they turn it on; a change already up is not touched.
ALTER TABLE people ADD COLUMN changes_wait INTEGER NOT NULL DEFAULT 0;
