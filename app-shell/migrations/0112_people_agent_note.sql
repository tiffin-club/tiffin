-- What tiffin's operator tells a Featured account's connected agents, beside the guidance every such account reads
-- (src/page/featured.ts noteOf). NULL where there is nothing to tell. No screen, tool or call sets it.
ALTER TABLE people ADD COLUMN agent_note TEXT;
