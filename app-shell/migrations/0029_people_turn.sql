-- How a person's pages turn up and down (web/src/turning.ts): one of the six, kept on the account. NULL: the device's own.
ALTER TABLE people ADD COLUMN turn TEXT;
