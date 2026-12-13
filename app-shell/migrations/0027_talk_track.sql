-- Each tiffin keeps its own talk: the tiffin a line was said in (NULL: Home, and every line kept before this).
ALTER TABLE talk_lines ADD COLUMN track_id TEXT;
ALTER TABLE hermes_lines ADD COLUMN track_id TEXT;
CREATE INDEX talk_lines_track ON talk_lines (person_id, track_id, n);
CREATE INDEX hermes_lines_track ON hermes_lines (person_id, track_id, n);
