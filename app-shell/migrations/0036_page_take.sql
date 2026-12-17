-- A take (CONTEXT.md): a page that is another take of a subject, the page it names (owner 12-17: the Sagrada Família in
-- 1926, today, complete, in plaster). NULL for a page that is a subject's first, or stands alone. Always the first page,
-- never a take of a take; always in the same tiffin and by the same maker (src/page/bundle.ts publishPage).
ALTER TABLE pages ADD COLUMN take_of TEXT;
CREATE INDEX pages_take_of ON pages (take_of);
