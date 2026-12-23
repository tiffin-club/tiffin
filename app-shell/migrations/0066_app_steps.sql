-- How far a connected AI app has come, for the doctor (src/connector/doctor.ts; owner 2026-12-23: ChatGPT said it was
-- connected and had no tools, and nothing here could say whether it had ever asked for them). One row per step an app has
-- taken for a person at one origin: when last, how often, and a word (a tool's name, a scope), never what was sent.
-- person_id and app_id are '' on the one row of keys no longer known.
CREATE TABLE app_steps (
  person_id TEXT NOT NULL,
  app_id TEXT NOT NULL,
  origin TEXT NOT NULL,
  step TEXT NOT NULL,
  at INTEGER NOT NULL,
  n INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (person_id, app_id, origin, step)
);
