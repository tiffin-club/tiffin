-- How long each model call took and how long to its first word, in milliseconds (src/run/runs.ts metered): speed is on
-- the ledger beside cost. 0 where the rail cannot tell the first word.
ALTER TABLE run_cost ADD COLUMN ms INTEGER NOT NULL DEFAULT 0;
ALTER TABLE run_cost ADD COLUMN first_ms INTEGER NOT NULL DEFAULT 0;
