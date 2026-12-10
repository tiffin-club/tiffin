-- Every time a tiffin's pages are published: who published, how many product pages, which product leads.
-- tiffin's revenue from brands follows the pages they publish (owner 2026-12-08), so this is the meter it is billed from.
CREATE TABLE published (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tiffin_id TEXT NOT NULL REFERENCES tiffins(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  pages INTEGER NOT NULL,
  lead TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX published_person ON published(person_id, at);
