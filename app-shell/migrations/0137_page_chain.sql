-- What a page asks for as it starts, read in its code as it goes up or changes (src/play/chain.ts): JSON {of, files}. NULL for
-- one not read yet.
ALTER TABLE pages ADD COLUMN chain TEXT;
