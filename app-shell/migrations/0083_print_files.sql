-- A print's sample is a file (R2 prints/<page>/<digest>); its row says which, and is found by its keys (src/page/origin.ts).
-- NULL: the sample is still in the row. '': the page is too small to print, and there is no file.
ALTER TABLE page_prints ADD COLUMN digest TEXT;
