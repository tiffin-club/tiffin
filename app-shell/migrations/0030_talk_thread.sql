-- Each page is a thread of its tiffin (owner spec 2026-12-13): a line is kept in the page it was said over. NULL: the
-- tiffin's own talk with no page (and Home, where track_id is NULL too). Lines kept before this have none.
ALTER TABLE talk_lines ADD COLUMN thread_page TEXT;
ALTER TABLE hermes_lines ADD COLUMN thread_page TEXT;
CREATE INDEX talk_lines_thread ON talk_lines (person_id, track_id, thread_page, n);
CREATE INDEX hermes_lines_thread ON hermes_lines (person_id, track_id, thread_page, n);
