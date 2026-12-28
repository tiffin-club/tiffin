-- Where the look a page waits for is of a change kept apart until it passes (src/page/next.ts): the name of the change,
-- whose files stand at next/{page}/{name}/ in R2. NULL where the look is of the page as it plays.
ALTER TABLE page_checks ADD COLUMN next TEXT;
