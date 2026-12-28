-- The repository on GitHub a page is built from, as its maker says it (src/page/repo.ts): https://github.com/owner/name.
ALTER TABLE page_terms ADD COLUMN repo TEXT;
