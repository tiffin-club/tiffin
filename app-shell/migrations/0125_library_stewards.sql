-- Who runs an open source project, as GitHub said when they asked (src/page/steward.ts): one row a person an address.
CREATE TABLE library_stewards (
  url TEXT NOT NULL,          -- the project's address as page_open_sources has it: https://github.com/owner/name in lower case
  person_id TEXT NOT NULL,
  repo_id INTEGER NOT NULL,   -- GitHub's number of the repository: an address can pass to another
  owner_id INTEGER NOT NULL,  -- GitHub's number of whoever the repository is under
  github_id INTEGER NOT NULL, -- GitHub's number of the person
  login TEXT NOT NULL,        -- their name on GitHub
  role TEXT NOT NULL,         -- owner, admin or maintain
  at INTEGER NOT NULL,        -- ms
  until INTEGER NOT NULL,     -- ms: from then on it is as if never said
  PRIMARY KEY (url, person_id)
);
