-- A work of slides (src/page/slides.ts): slides is what its upload says of them, {count, width, height} as JSON. slides_at is the
-- page's updated_at its slides were last shot for, and slides_ok whether each opened by its number then. Only then is it shown as slides.
ALTER TABLE page_terms ADD COLUMN slides TEXT;
ALTER TABLE page_terms ADD COLUMN slides_at INTEGER;
ALTER TABLE page_terms ADD COLUMN slides_ok INTEGER NOT NULL DEFAULT 0;
