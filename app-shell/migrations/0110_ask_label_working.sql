-- What the work called the control the person pressed, with tiffin.ask(words, {label}): up to 60 letters; NULL where it gave none.
ALTER TABLE asks ADD COLUMN label TEXT;
-- What the AI that took the ask last said of how its work goes (take_ask with working), in one line, and when; NULL until it says.
ALTER TABLE asks ADD COLUMN working TEXT;
ALTER TABLE asks ADD COLUMN working_at INTEGER;
