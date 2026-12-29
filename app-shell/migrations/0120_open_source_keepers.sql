-- Who keeps an open source project (src/page/keeper.ts): the person of tiffin whom GitHub said administers or maintains it.
CREATE TABLE open_source_keepers (
  url TEXT PRIMARY KEY, -- as page_open_sources.url: https://github.com/owner/name in lower case
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  github_id INTEGER NOT NULL, -- their account's number there: a name can change hands
  login TEXT NOT NULL, -- their name there
  repo_id INTEGER NOT NULL, -- the repository's number there
  says TEXT, -- what they say of it, up to 200 letters
  at INTEGER NOT NULL, -- ms: since when
  asked_at INTEGER NOT NULL -- ms: when GitHub last said so
);
CREATE INDEX open_source_keepers_person ON open_source_keepers(person_id);
