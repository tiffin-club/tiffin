-- What a person pays for, as whoever sells it for tiffin says (src/membership/tier.ts): one row a subscription. A person with no row
-- that holds is Free, or Pro as the steward of a library (library_stewards). Nothing here is a card, an address or an amount.
CREATE TABLE memberships (
  id TEXT PRIMARY KEY,       -- the seller's own id of the subscription
  person_id TEXT NOT NULL,
  seller TEXT NOT NULL,      -- who sells it for tiffin
  tier TEXT NOT NULL,        -- pro, max or team
  state TEXT NOT NULL,       -- active; late: a payment did not go through; ending: it stops at `until`; ended
  until INTEGER,             -- ms: paid for up to then; null where the seller named no time
  said_at INTEGER NOT NULL,  -- ms: when the seller says it became so: an older word never takes the place of a newer
  at INTEGER NOT NULL        -- ms: when it was written here
);
CREATE INDEX memberships_person ON memberships(person_id);
