-- Save works from any shared link, not only the Lounge (the upload pivot, Received). gen: the link number it was saved by
-- (pages.link_gen); it stays in the person's Mine while that link lives, or while the page is in the Lounge. NULL: saved from the Lounge.
ALTER TABLE kept_pages ADD COLUMN gen INTEGER;
