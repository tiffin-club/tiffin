-- A tiffin someone saved (owner 2026-12-20, plan item 5: "마인은 구독중인 tiffin들의 전체내용"): it stands in their Mine as its
-- cover, beside their own tiffins, and opens on all its chapters in the Lounge. Saving keeps their way back; it copies nothing.
CREATE TABLE saved_tiffins (
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  track_id TEXT NOT NULL,
  at INTEGER NOT NULL, -- ms, when it was saved
  PRIMARY KEY (person_id, track_id)
);
