-- How long a work holds an iPhone's one thread as it starts, in ms (src/page/starts.ts): the app starts one that holds it long only once it is on the
-- screen. NULL: nobody has timed it since it last changed.
ALTER TABLE pages ADD COLUMN start_ms INTEGER;
