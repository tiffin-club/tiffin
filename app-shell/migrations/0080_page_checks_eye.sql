-- A page no browser of tiffin's could play, looked at by a person instead (src/page/checks.ts). `view`: the key that opens it
-- to that person alone while it is stuck. `eye`: what they said, "plays" or "fails", until the clock acts on it.
ALTER TABLE page_checks ADD COLUMN view TEXT;
ALTER TABLE page_checks ADD COLUMN eye TEXT;
