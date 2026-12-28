-- The open source a page stands on, as its maker says it (src/page/terms.ts): JSON, [{name, url, license?}], url https://github.com/owner/name.
ALTER TABLE page_terms ADD COLUMN open_source TEXT;
