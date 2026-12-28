-- The moving cover of a Lounge page whose cover tiffin shot (src/page/loop.ts): NULL not tried since its files last changed, '' none (it stands still, or
-- could not be shot), else the mark of the loop kept at pages/{id}/~loop.webp, and its address (?v=).
ALTER TABLE pages ADD COLUMN loop TEXT;
