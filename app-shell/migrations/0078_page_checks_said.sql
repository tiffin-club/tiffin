-- What a page's look found, for its maker (JSON { says, devices }), and 1 where its maker asked for the Lounge as it was
-- uploaded: it goes there once its look passes (src/page/checks.ts).
ALTER TABLE page_checks ADD COLUMN found TEXT;
ALTER TABLE page_checks ADD COLUMN lounge INTEGER NOT NULL DEFAULT 0;
