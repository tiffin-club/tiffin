-- Which group of a person's Mine a tiffin stands in, as their agent put it there (src/connector/mcp.ts group_tiffins): one group
-- a tiffin, named on each of its rows; `pos` is where the group stands among the others.
CREATE TABLE mine_groups (
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  pos INTEGER NOT NULL,
  at INTEGER NOT NULL, -- ms, when it was put there
  PRIMARY KEY (person_id, track_id)
);
