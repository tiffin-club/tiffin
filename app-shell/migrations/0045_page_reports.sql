-- A report of a page, with a reason (src/page/report.ts): anyone the page plays for, signed in or not, once a page.
-- `reporter`: a person's id, or 'v:' and a signed-out visitor's cookie. Reports stay; a decision answers those before it.
CREATE TABLE page_reports (
  page_id TEXT NOT NULL,
  reporter TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('phishing', 'harm', 'illegal', 'hate', 'sexual', 'child', 'copyright', 'other')),
  note TEXT,
  at INTEGER NOT NULL,
  PRIMARY KEY (page_id, reporter)
);
CREATE INDEX page_reports_at ON page_reports(at);
-- What a person in /admin decided about a reported page, and its owner's one appeal of a take-down, read by another
-- person where there is one. `disable` sets pages.disabled_at; a restored appeal clears it.
CREATE TABLE page_decisions (
  page_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('keep', 'disable')),
  reason TEXT NOT NULL,
  by TEXT NOT NULL,
  appeal_note TEXT,
  appeal_at INTEGER,
  appeal_state TEXT CHECK (appeal_state IN ('waiting', 'restored', 'upheld')),
  appeal_by TEXT,
  appeal_decided_at INTEGER,
  PRIMARY KEY (page_id, at)
);
CREATE INDEX page_decisions_appeal ON page_decisions(appeal_state, appeal_at);
