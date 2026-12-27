-- When a person's first agent was let in (src/connector/oauth.ts grant). A new account brings one before it goes on
-- (web/src/OneAgent.tsx); whoever was here already is asked nothing: 0.
ALTER TABLE people ADD COLUMN agent_at INTEGER;
UPDATE people SET agent_at = 0;
