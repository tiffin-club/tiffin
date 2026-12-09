-- A model call's input read from and written to the prompt cache, beside what it read fresh (src/run/runs.ts costOf):
-- a page made with search reads its turn again at each step, and what it cost is only right with these.
ALTER TABLE run_cost ADD COLUMN cache_read INTEGER NOT NULL DEFAULT 0;
ALTER TABLE run_cost ADD COLUMN cache_write INTEGER NOT NULL DEFAULT 0;
