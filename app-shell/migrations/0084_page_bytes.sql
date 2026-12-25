-- What a page's html and files weigh together, and when that was read (src/page/weight.ts): the app fetches a heavy page
-- only once it is on screen. NULL: not read yet.
ALTER TABLE pages ADD COLUMN bytes INTEGER;
ALTER TABLE pages ADD COLUMN bytes_at INTEGER;
