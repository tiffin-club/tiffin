-- Proof of origin (owner 2026-12-24, src/page/origin.ts): a sample of what each upload is made of and when it first
-- appeared, so a near copy of someone else's work is caught. like_of: the private work it matched, told to nobody.
CREATE TABLE page_prints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  mod INTEGER NOT NULL,
  sample TEXT NOT NULL,
  like_of TEXT
);
CREATE INDEX page_prints_page ON page_prints (page_id);
CREATE TABLE page_print_keys (
  h INTEGER NOT NULL,
  print_id INTEGER NOT NULL
);
CREATE INDEX page_print_keys_h ON page_print_keys (h);
CREATE INDEX page_print_keys_print ON page_print_keys (print_id);
