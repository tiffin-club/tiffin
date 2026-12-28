-- The living original (owner 2026-12-24): a Lounge copy (origin 'share') names the page it is a copy of, so comments,
-- likes and views said under the copy are the page's. Copies made before are named the first time they are asked for.
ALTER TABLE pages ADD COLUMN copy_of TEXT;
