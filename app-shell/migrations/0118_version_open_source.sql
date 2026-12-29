-- The open source a version of a page stands on (src/page/terms.ts), as its maker said it: the list of page_terms, as JSON, kept
-- with each version. '[]' where none was said; NULL for a version from before this, where it is not known.
ALTER TABLE page_versions ADD COLUMN open_source TEXT;
