-- The model that made a version and the level it thought at, as its agent said them (src/page/meta.ts): page_meta has every
-- model of the page, this the one of each version. NULL where none was said, and for every version from before.
ALTER TABLE page_versions ADD COLUMN model TEXT;
ALTER TABLE page_versions ADD COLUMN thinking TEXT;
