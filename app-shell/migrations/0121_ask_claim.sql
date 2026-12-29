-- Which taking of an ask stands (src/ask/asks.ts takeAsk): its number, and four letters of its own where a session went on with what
-- another left unfinished ('1', '2kqfm'). What the session before still sends is told apart by it, and changes nothing.
ALTER TABLE asks ADD COLUMN claim TEXT;
