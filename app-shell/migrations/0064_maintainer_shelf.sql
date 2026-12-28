-- Maintainer + shelf backend (owner 2026-12-22).
-- Add-only (gradual.test.ts): no DROP/RENAME. Applied to tiffin-staging by the staging release ONLY (hermes never migrates);
-- the production promotion applies the same stream to tiffin.

-- (1) The ledger: every visible change of a page, in order. `line` is the one-line changelog a shelf shows (<=200 chars);
--     `version` links the page_versions row when the change made one, `data_sha` the page_revisions sha when data changed.
CREATE TABLE page_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  by TEXT NOT NULL,                           -- 'person' | 'tiffin' | 'hermes' | 'pipe' | 'app:<name>'
  via TEXT NOT NULL CHECK (via IN ('publish', 'update', 'data', 'pipe', 'restore', 'system')),
  version INTEGER,                            -- page_versions.version made by this change (NULL: data-only/pipe)
  data_sha TEXT,                              -- page_revisions.sha when the data changed
  line TEXT NOT NULL,                         -- the changelog_line: one line, <= 200 code points
  keys TEXT                                   -- JSON array (<= 20) of changed data paths/keys
);
CREATE INDEX page_changes_page ON page_changes (page_id, id);
CREATE INDEX page_changes_place ON page_changes (place, at);

-- (2) How a page is kept alive in place (same page_id, never a new page): data pipe only (keep), agent rewrite (agent),
--     both, or paused. `trigger` says when the agent is woken for a rewrite.
CREATE TABLE page_maintainers (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL CHECK (mode IN ('keep', 'agent', 'both', 'paused')),
  trigger TEXT NOT NULL DEFAULT 'manual' CHECK (trigger IN ('manual', 'source_changed', 'schedule')),
  every_s INTEGER NOT NULL DEFAULT 86400 CHECK (every_s >= 1800),
  cooldown_s INTEGER NOT NULL DEFAULT 21600 CHECK (cooldown_s >= 300),
  max_daily INTEGER NOT NULL DEFAULT 3 CHECK (max_daily BETWEEN 1 AND 48),
  rewrites_day INTEGER NOT NULL DEFAULT 0,
  rewrites_day_key TEXT NOT NULL DEFAULT '',  -- UTC yyyy-mm-dd of rewrites_day
  fail_streak INTEGER NOT NULL DEFAULT 0,      -- consecutive expired triggers; 3 -> state 'breaker'
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'breaker')),
  next_at INTEGER,                             -- ms: next schedule check / trigger
  last_checked_at INTEGER,
  last_rewrite_at INTEGER,
  last_rewrite_by TEXT,
  last_trigger_at INTEGER,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL
);
CREATE INDEX page_maintainers_due ON page_maintainers (next_at) WHERE mode IN ('agent', 'both') AND state = 'active';
CREATE INDEX page_maintainers_place ON page_maintainers (place, updated_at);

-- (3) The wake queue for agent rewrites: an agent (Hermes seat token or an MCP token with pages:edit) pulls one and acks it;
--     any update_page on the page also resolves its open triggers.
CREATE TABLE page_maintainer_triggers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('source_changed', 'schedule', 'manual')),
  detail TEXT,                                 -- JSON: {url, gives, keys, note}
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'delivered', 'done', 'skipped', 'expired')),
  tries INTEGER NOT NULL DEFAULT 0,
  delivered_to TEXT,
  delivered_at INTEGER,
  created_at INTEGER NOT NULL,
  done_at INTEGER,
  expires_at INTEGER NOT NULL                 -- created_at + 24h
);
CREATE INDEX page_maintainer_triggers_open ON page_maintainer_triggers (person_id, state, id) WHERE state IN ('pending', 'delivered');
CREATE INDEX page_maintainer_triggers_page ON page_maintainer_triggers (page_id, id);

-- (4) The shelf: pages a person fixed/subscribed to, with the read cursor the delta is measured from.
CREATE TABLE page_subscriptions (
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'pin' CHECK (kind IN ('pin', 'subscribe')),
  at INTEGER NOT NULL,                         -- ms when fixed
  key_gen INTEGER,                             -- pages.link_gen when fixed by a link key (private page)
  seen_change_id INTEGER NOT NULL DEFAULT 0,   -- last page_changes.id seen (the read cursor)
  seen_at INTEGER,
  active INTEGER NOT NULL DEFAULT 1,           -- 0: unfixed (kept for delta removals)
  removed_at INTEGER,
  muted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (person_id, page_id)
);
CREATE INDEX page_subscriptions_person ON page_subscriptions (person_id, place, active, at DESC);
CREATE INDEX page_subscriptions_page ON page_subscriptions (page_id);

-- (5) Hermes-only (prefix hermes_): what was handed to which Hermes seat. Staging never reads it.
CREATE TABLE hermes_wakes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trigger_id INTEGER NOT NULL REFERENCES page_maintainer_triggers(id) ON DELETE CASCADE,
  seat_hash TEXT NOT NULL,                     -- hermes_seats.hash
  seat TEXT NOT NULL,                          -- hermes_seats.name (label)
  delivered_at INTEGER NOT NULL,
  seen_at INTEGER,
  result TEXT,                                 -- 'done' | 'skipped' | 'expired' | NULL
  change_id INTEGER,                           -- page_changes.id made after the wake
  at INTEGER NOT NULL
);
CREATE INDEX hermes_wakes_trigger ON hermes_wakes (trigger_id, id);

-- (6) Isolation: which place a tiffin or a run belongs to ('' = the D1's own host: production, staging; 'hermes' = hermes.tiffin.club).
--     Existing rows stay '' (no backfill: a track may hold pages of either place). New hermes rows set 'hermes' and their
--     tracks.key is namespaced 'hermes:<key>' by src/track (trackKey) so UNIQUE(person_id, key) stays intact.
ALTER TABLE tracks ADD COLUMN place TEXT NOT NULL DEFAULT '';
ALTER TABLE runs ADD COLUMN place TEXT NOT NULL DEFAULT '';
CREATE INDEX tracks_place ON tracks (place, person_id);
CREATE INDEX runs_place ON runs (place, person_id, started_at);

-- No backfill: a page from before this has no change row until its next change, and a shelf shows it with no line, never unread.
