-- A change an app sent to a work someone else can reach waits for its owner's word (src/page/confirm.ts): `yours` 1 until they
-- keep it. `back`: the change they undid last, which they may bring back until another comes.
ALTER TABLE page_checks ADD COLUMN yours INTEGER NOT NULL DEFAULT 0;
ALTER TABLE page_checks ADD COLUMN back TEXT;
-- What an ask came to while that waits: the change itself, which has no version yet. `apart`: the change that stood when the ask was taken.
ALTER TABLE asks ADD COLUMN made_next TEXT;
ALTER TABLE asks ADD COLUMN apart TEXT;
