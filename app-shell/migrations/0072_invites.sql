-- Who asked, from a twin's closed sign-in, to be let in, and what the owner answered on admin.tiffin.club
-- (src/account/auth.ts, admin-worker/). One row an address, so asking again adds nothing. TWIN_PEOPLE stays beside it.
CREATE TABLE invites (
  email TEXT PRIMARY KEY,   -- Google's verified address, lowercased
  name TEXT NOT NULL,
  asked_at INTEGER NOT NULL,
  state TEXT NOT NULL,      -- 'asked' | 'approved' | 'rejected'
  decided_at INTEGER,
  decided_by TEXT
);
