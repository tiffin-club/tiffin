-- What a change of a page's data moved, beside its line (owner 2026-12-22: a row that says only that data changed says
-- nothing): JSON [[name, was, now]], at most three plain values. NULL where the change was not of data, or from before.
ALTER TABLE page_changes ADD COLUMN moved TEXT;
