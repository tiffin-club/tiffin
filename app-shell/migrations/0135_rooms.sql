-- What a version of a page says it needs of tiffin beyond playing by itself (src/room/limits.ts): a list of names, as JSON.
-- NULL for one that said nothing, and for every version from before: it plays by itself, as it always did.
ALTER TABLE page_versions ADD COLUMN capabilities TEXT;
-- A room people play one page in together (src/room/limits.ts). No player is named here, and nothing said in it is kept.
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,         -- random, and never told to the page
  page_id TEXT NOT NULL,       -- the work; a Lounge copy's room is its original's
  version INTEGER NOT NULL,    -- the version everyone in it plays
  person_id TEXT NOT NULL,     -- whose membership its minutes count on
  people INTEGER NOT NULL,     -- the most who may be in it at once
  pace TEXT NOT NULL,          -- turns | moving: how often one player may send (PACES)
  purse TEXT NOT NULL,         -- free | own: whether its minutes are also counted on what Free people share
  opened_at INTEGER NOT NULL,  -- ms
  until INTEGER NOT NULL,      -- ms: over by then, whoever is still in it
  closed_at INTEGER            -- ms: when it was over; null while it is open
);
CREATE INDEX rooms_person ON rooms(person_id, until);
CREATE INDEX rooms_page ON rooms(page_id, until);
