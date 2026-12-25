/*
 * What the admin reads from staging's D1 (tiffin-staging, the same database staging.tiffin.club and hermes.tiffin.club
 * run on): the whole page catalog with its counts, the review queues, the run-time knobs, the system beat and the
 * C-Side day. Queries only here; every change is in actions.js and audited there.
 */
import { adminEmailsOf } from './auth.js';

export const CATEGORIES = [
  { id: 'news', label: 'News' }, { id: 'sports', label: 'Sports' }, { id: 'style', label: 'Style' },
  { id: 'travel', label: 'Travel' }, { id: 'food', label: 'Food' }, { id: 'science', label: 'Science' },
  { id: 'tech', label: 'Tech' }, { id: 'money', label: 'Money' }, { id: 'culture', label: 'Culture' },
  { id: 'games', label: 'Games' }, { id: 'learning', label: 'Learning' }, { id: 'life', label: 'Life' },
];
const CAT_IDS = new Set(CATEGORIES.map((c) => c.id));
const STATUSES = new Set(['all', 'lounge', 'out', 'pinned', 'starter', 'hidden', 'trash', 'disabled']);
const SORTS = {
  made: 'p.made_at DESC, p.rowid DESC',
  title: 'p.title COLLATE NOCASE ASC, p.made_at DESC',
  views: 'views DESC, p.made_at DESC',
  remixes: 'remixes DESC, p.made_at DESC',
  reports: 'reports DESC, p.made_at DESC',
};

/** The page's category kept in feat (src/page/tags.ts), or ''. */
export function categoryOf(feat) {
  try {
    const f = typeof feat === 'string' ? JSON.parse(feat) : feat;
    return f && typeof f.cat === 'string' && CAT_IDS.has(f.cat) ? f.cat : '';
  } catch {
    return '';
  }
}

export function parseFeat(feat) {
  try {
    const f = typeof feat === 'string' ? JSON.parse(feat) : feat;
    return f && typeof f === 'object' ? f : null;
  } catch {
    return null;
  }
}

const likeOf = (s) => '%' + s.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
const intOr = (v, dflt, min, max) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : dflt;
};

/** The catalog: search, filter, sort and paginate the pages table. */
export async function catalogOf(db, raw = {}) {
  const q = typeof raw.q === 'string' ? raw.q.trim().slice(0, 120) : '';
  const status = STATUSES.has(raw.status) ? raw.status : 'all';
  const cat = CAT_IDS.has(raw.cat) ? raw.cat : '';
  const place = raw.place === undefined || raw.place === null || raw.place === 'all' ? 'all' : String(raw.place).slice(0, 40);
  const maker = typeof raw.maker === 'string' ? raw.maker.trim().slice(0, 120) : '';
  const sort = Object.hasOwn(SORTS, raw.sort) ? raw.sort : 'made';
  const size = intOr(raw.size, 40, 10, 100);
  const page = intOr(raw.page, 1, 1, 1_000_000);

  const where = [];
  const params = [];
  if (q) {
    const w = likeOf(q);
    where.push("(p.title LIKE ? ESCAPE '\\' OR p.id LIKE ? ESCAPE '\\' OR COALESCE(pe.email, '') LIKE ? ESCAPE '\\' OR COALESCE(pe.shown_name, pe.name, '') LIKE ? ESCAPE '\\' OR COALESCE(t.subject, '') LIKE ? ESCAPE '\\')");
    params.push(w, w, w, w, w);
  }
  if (maker) {
    const w = likeOf(maker);
    where.push("(COALESCE(pe.email, '') LIKE ? ESCAPE '\\' OR p.made_by LIKE ? ESCAPE '\\' OR COALESCE(pe.shown_name, pe.name, '') LIKE ? ESCAPE '\\')");
    params.push(w, w, w);
  }
  if (status === 'lounge') where.push('p.lounge_at IS NOT NULL AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL');
  else if (status === 'out') where.push('p.lounge_at IS NULL');
  else if (status === 'pinned') where.push('p.pinned_at IS NOT NULL');
  else if (status === 'starter') where.push('s.page_id IS NOT NULL');
  else if (status === 'hidden') where.push('p.hidden_at IS NOT NULL');
  else if (status === 'trash') where.push('p.deleted_at IS NOT NULL');
  else if (status === 'disabled') where.push('p.disabled_at IS NOT NULL');
  if (cat) {
    where.push("json_extract(p.feat, '$.cat') = ?");
    params.push(cat);
  }
  if (place !== 'all') {
    where.push('p.place = ?');
    params.push(place);
  }

  const from = 'FROM pages p JOIN tracks t ON t.id = p.track_id LEFT JOIN people pe ON pe.id = p.made_by LEFT JOIN starter_pages s ON s.page_id = p.id';
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const totalRow = await db.prepare('SELECT COUNT(*) AS n ' + from + ' ' + whereSql).bind(...params).first();
  const total = totalRow?.n ?? 0;
  const rows = (await db.prepare(
    'SELECT p.id, p.title, p.subtitle, p.track_id, t.subject AS tiffin, p.made_by, pe.email AS maker_email, ' +
    "COALESCE(NULLIF(pe.shown_name, ''), pe.name, '') AS maker_name, p.color, p.cover, p.lounge_at, p.hidden_at, " +
    'p.disabled_at, p.deleted_at, p.deleted_by, p.pinned_at, p.mine_hidden_at, p.made_at, p.updated_at, p.place, ' +
    'p.origin, p.feat, p.remixed_from, p.link_gen, s.rank AS starter_rank, ' +
    '(SELECT COUNT(*) FROM page_views v WHERE v.page_id = p.id) AS views, ' +
    '(SELECT COUNT(*) FROM kept_pages k WHERE k.page_id = p.id) AS remixes, ' +
    '(SELECT COUNT(*) FROM page_reports r WHERE r.page_id = p.id AND r.at > COALESCE((SELECT MAX(d.at) FROM page_decisions d WHERE d.page_id = r.page_id), 0)) AS reports ' +
    from + ' ' + whereSql + ' ORDER BY ' + SORTS[sort] + ' LIMIT ? OFFSET ?'
  ).bind(...params, size, (page - 1) * size).all()).results ?? [];

  const items = rows.map((r) => ({
    id: r.id,
    title: r.title ?? '',
    subtitle: r.subtitle ?? null,
    track: r.track_id ?? null,
    tiffin: r.tiffin ?? null,
    makerId: r.made_by ?? null,
    makerEmail: r.maker_email ?? null,
    makerName: r.maker_name ?? '',
    color: r.color ?? '#121110',
    loungeAt: r.lounge_at ?? null,
    hiddenAt: r.hidden_at ?? null,
    disabledAt: r.disabled_at ?? null,
    deletedAt: r.deleted_at ?? null,
    deletedBy: r.deleted_by ?? null,
    pinnedAt: r.pinned_at ?? null,
    starter: r.starter_rank !== null && r.starter_rank !== undefined,
    starterRank: r.starter_rank ?? null,
    mineHiddenAt: r.mine_hidden_at ?? null,
    madeAt: r.made_at,
    updatedAt: r.updated_at,
    place: r.place ?? '',
    origin: r.origin ?? 'tiffin',
    category: categoryOf(r.feat),
    feat: parseFeat(r.feat),
    remixedFrom: r.remixed_from ?? null,
    linkGen: r.link_gen ?? 1,
    views: r.views ?? 0,
    remixes: r.remixes ?? 0,
    reports: r.reports ?? 0,
    inLounge: r.lounge_at != null && r.hidden_at == null && r.disabled_at == null && r.deleted_at == null,
  }));

  return { items, total, page, size, pages: Math.max(1, Math.ceil(total / size)), filters: { q, status, cat, place, maker, sort } };
}

/** Counts across the whole catalog for the page header. */
export async function summaryOf(db) {
  const row = await db.prepare(
    'SELECT COUNT(*) AS total, ' +
    'SUM(CASE WHEN lounge_at IS NOT NULL AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL THEN 1 ELSE 0 END) AS lounge, ' +
    'SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS trash, ' +
    'SUM(CASE WHEN disabled_at IS NOT NULL THEN 1 ELSE 0 END) AS disabled, ' +
    'SUM(CASE WHEN hidden_at IS NOT NULL THEN 1 ELSE 0 END) AS hidden, ' +
    'SUM(CASE WHEN pinned_at IS NOT NULL THEN 1 ELSE 0 END) AS pinned, ' +
    '(SELECT COUNT(*) FROM starter_pages) AS starters ' +
    'FROM pages'
  ).first();
  return {
    total: row?.total ?? 0,
    lounge: row?.lounge ?? 0,
    trash: row?.trash ?? 0,
    disabled: row?.disabled ?? 0,
    hidden: row?.hidden ?? 0,
    pinned: row?.pinned ?? 0,
    starters: row?.starters ?? 0,
  };
}

/** Category counts for the filter's menu. */
export async function categoryCountsOf(db) {
  const rows = (await db.prepare("SELECT json_extract(feat, '$.cat') AS cat, COUNT(*) AS n FROM pages WHERE feat IS NOT NULL GROUP BY 1").all()).results ?? [];
  const by = new Map(rows.map((r) => [r.cat, r.n]));
  return CATEGORIES.map((c) => ({ ...c, count: by.get(c.id) ?? 0 }));
}

/* ---------- Review: reports, take-down appeals, refused upload appeals (src/page/report.ts) ---------- */

const OPEN = 'r.at > COALESCE((SELECT MAX(d.at) FROM page_decisions d WHERE d.page_id = r.page_id), 0)';
export const HELD_AT = 3;

/** The place a page plays at: hermes.tiffin.club shares the twin's data. */
const originOf = (origin, place) => (place === 'hermes' ? 'https://hermes.tiffin.club' : origin);

export async function reviewOf(db, r2, origin = '') {
  const [reportRows, appeals, uploads, looks, failed] = await Promise.all([
    db.prepare('SELECT r.page_id, r.reason, r.note, r.at, r.reporter, p.title, p.made_by, p.disabled_at FROM page_reports r LEFT JOIN pages p ON p.id = r.page_id WHERE ' + OPEN + ' ORDER BY r.at DESC LIMIT 500').all(),
    db.prepare("SELECT d.page_id AS page, p.title, d.reason, d.by, d.appeal_note AS note, d.appeal_at AS at FROM page_decisions d LEFT JOIN pages p ON p.id = d.page_id WHERE d.appeal_state = 'waiting' ORDER BY d.appeal_at LIMIT 100").all(),
    db.prepare("SELECT sha, person_id AS person, code, says, note, at FROM upload_appeals WHERE state = 'waiting' ORDER BY at LIMIT 100").all(),
    // What no browser of tiffin's could play and is to go to the Lounge, or is a change of a work there: a person says (app-shell/src/page/checks.ts).
    db.prepare("SELECT c.page_id AS page, c.at, c.next_at AS since, c.view, c.next IS NOT NULL AS change, p.title, p.place FROM page_checks c JOIN pages p ON p.id = c.page_id WHERE c.state = 'stuck' AND c.view IS NOT NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND (c.lounge = 1 OR (c.next IS NOT NULL AND p.lounge_at IS NOT NULL)) ORDER BY c.next_at LIMIT 100").all(),
    db.prepare("SELECT c.page_id AS page, c.found, p.title, p.place FROM page_checks c JOIN pages p ON p.id = c.page_id WHERE c.state = 'failed' AND c.next IS NULL AND p.lounge_at IS NOT NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL ORDER BY p.lounge_at DESC LIMIT 100").all(),
  ]);
  // Held or stopped now: counted in signed-in people, as the app counts (app-shell/src/page/report.ts COUNTED).
  const by = new Map(), people = new Map(), stopped = new Set();
  for (const r of reportRows.results ?? []) {
    const q = by.get(r.page_id) ?? { page: r.page_id, title: r.title ?? null, owner: r.made_by ?? null, up: r.disabled_at === null, reports: 0, reasons: {}, notes: [], last: r.at, held: false };
    q.reports++;
    q.reasons[r.reason] = (q.reasons[r.reason] ?? 0) + 1;
    if (!String(r.reporter ?? '').startsWith('v:')) { people.set(r.page_id, (people.get(r.page_id) ?? 0) + 1); if (r.reason === 'child') stopped.add(r.page_id); }
    if (r.note && q.notes.length < 5) q.notes.push(r.note);
    by.set(r.page_id, q);
  }
  const queue = [...by.values()].map((q) => ({ ...q, held: (people.get(q.page) ?? 0) >= HELD_AT || stopped.has(q.page) }))
    .sort((a, b) => Number(!!b.reasons.child) - Number(!!a.reasons.child) || b.reports - a.reports || a.last - b.last);

  const sent = await Promise.all((uploads.results ?? []).map(async (u) => {
    try {
      const o = await r2?.get('appeals/' + u.sha + '.txt');
      return o ? (await o.text()).slice(0, 4000) : '';
    } catch {
      return '';
    }
  }));
  return {
    queue,
    looks: (looks.results ?? []).map((l) => ({ page: l.page, title: l.title, at: l.at, since: l.since, change: l.change === 1, url: `${originOf(origin, l.place)}/play/${l.page}?review=${l.view}` })),
    failed: (failed.results ?? []).map((f) => ({ page: f.page, title: f.title, says: JSON.parse(f.found ?? '{}').says ?? [], url: `${originOf(origin, f.place)}/?p=${f.page}` })),
    appeals: appeals.results ?? [],
    uploads: (uploads.results ?? []).map((u, i) => ({ ...u, sent: sent[i] ?? '' })),
  };
}

/* ---------- System: beat and C-Side meter (src/beat/beat.ts, src/make/meter.ts) ---------- */

export const BEAT_STALE_MS = 75 * 60_000;

export async function beatOf(db, now = Date.now()) {
  const r = await db.prepare('SELECT ok, code, release, at FROM beats WHERE name = ?').bind('weather').first();
  if (!r) return { ok: false, code: 'NEVER', at: null, release: null };
  if (now - r.at > BEAT_STALE_MS) return { ok: false, code: 'STALE', at: r.at, release: r.release ?? null };
  return { ok: r.ok === 1, code: r.code ?? '', at: r.at, release: r.release ?? null };
}

export const METER_KEY = 'cside:all';
const USES = ['make', 'keep', 'covers', 'eyes', 'preview'];
const dayOf = (t) => new Date(t).toISOString().slice(0, 10);

/** The day's C-Side box seconds, in all and by use. */
export async function meterOf(db, now = Date.now()) {
  const d = dayOf(now);
  const keys = [METER_KEY, ...USES.map((u) => 'cside:' + u)];
  const rows = (await db.prepare('SELECT key, n FROM spend WHERE day = ? AND key IN (' + keys.map(() => '?').join(', ') + ')').bind(d, ...keys).all()).results ?? [];
  const at = (k) => rows.find((r) => r.key === k)?.n ?? 0;
  return { day: d, used: at(METER_KEY), by: Object.fromEntries(USES.map((u) => [u, at('cside:' + u)])) };
}

/* ---------- Knobs (src/admin/settings.ts) ---------- */

const MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'];
export const KNOBS = [
  { key: 'model_top', env: 'HOUSE_MODEL_TOP', group: 'model', label: 'House model · making a page', kind: 'choice', choices: MODELS, dflt: MODELS[0] },
  { key: 'model_write', env: 'HOUSE_MODEL_WRITE', group: 'model', label: 'House model · writing', kind: 'choice', choices: MODELS, dflt: MODELS[1] },
  { key: 'model_data', env: 'HOUSE_MODEL_DATA', group: 'model', label: 'House model · quick answers', kind: 'choice', choices: MODELS, dflt: MODELS[2] },
  { key: 'sight', env: 'HOUSE_SIGHT', group: 'model', label: 'The builder sees its own page before it is kept', kind: 'choice', choices: ['off', 'on'], dflt: 'off' },
  { key: 'turn_default', env: 'HOUSE_TURN', group: 'motion', label: 'Page turn for someone who never chose one', kind: 'choice', choices: ['push', 'paper', 'cube', 'fade'], dflt: 'push' },
  { key: 'makes_per_day', env: 'MAKES_PER_DAY', group: 'limits', label: 'Makes a person a day', kind: 'int', min: 1, max: 1000, dflt: 12, twin: true },
  { key: 'pages_per_day', env: 'PAGES_PER_DAY', group: 'limits', label: 'Pages a person a day', kind: 'int', min: 1, max: 1000, dflt: 40, twin: true },
  { key: 'uploads_per_day', env: 'UPLOADS_PER_DAY', group: 'limits', label: 'Own uploads a person a day', kind: 'int', min: 1, max: 1000, dflt: 20, twin: true },
  { key: 'changes_per_day', env: 'CHANGES_PER_DAY', group: 'limits', label: 'Changes of one page a day', kind: 'int', min: 1, max: 10_000, dflt: 100 },
  { key: 'upload_wait_s', env: 'UPLOAD_WAIT_S', group: 'limits', label: 'Seconds an upload waits for its check · 0 waits for all of it', kind: 'int', min: 0, max: 60, dflt: 25 },
  { key: 'tts_micros_per_char', env: 'TTS_MICROS_PER_CHAR', group: 'limits', label: 'Journal voice · micro dollars a character', kind: 'int', min: 1, max: 10_000, dflt: 11 },
  { key: 'tts_month_micros', env: 'TTS_MONTH_MICROS', group: 'limits', label: 'Journal voice · micro dollars a person a month', kind: 'int', min: 0, max: 1_000_000_000, dflt: 5_000_000 },
  { key: 'squirrel_items_max', env: 'SQUIRREL_ITEMS_MAX', group: 'limits', label: 'Journal · items in one issue', kind: 'int', min: 1, max: 60, dflt: 24 },
];
const PRODUCTION_ORIGIN = 'https://app.tiffin.club';
export const isTwin = (env) => Boolean(env?.APP_ORIGIN) && env.APP_ORIGIN !== PRODUCTION_ORIGIN;
export const knobKey = (env, key) => (env?.PLACE === 'hermes' ? 'hermes:' + key : key);

export function valueOf(k, v) {
  if (k.kind === 'choice') return typeof v === 'string' && k.choices.includes(v) ? v : null;
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= k.min && n <= k.max ? String(n) : null;
}

export async function rowsOf(db) {
  return (await db.prepare('SELECT key, value, set_by, set_at FROM settings').all().catch(() => ({ results: [] }))).results ?? [];
}

export async function knobsOf(env, now = Date.now()) {
  const db = env.DB;
  const rows = db ? await rowsOf(db) : [];
  return KNOBS.map((k) => {
    const r = rows.find((x) => x.key === knobKey(env, k.key));
    const set = r ? valueOf(k, r.value) : null;
    const fromEnv = typeof env[k.env] === 'string' ? valueOf(k, env[k.env]) : null;
    const value = set ?? fromEnv ?? String(k.dflt);
    return {
      ...k,
      dflt: String(k.dflt),
      value,
      from: set !== null ? 'panel' : fromEnv !== null ? 'deploy' : 'code',
      ...(r ? { setBy: r.set_by, setAt: r.set_at } : {}),
      ...(k.kind === 'int' && k.twin && !isTwin(env) ? { applies: false } : {}),
    };
  });
}

/** Sets a knob, or takes it back to its deploy/code value (null). Same bounds as src/admin/settings.ts. */
export async function setKnob(db, key, value, by, now = Date.now(), place = '') {
  const k = KNOBS.find((x) => x.key === key);
  if (!k) return { error: 'NO_KNOB' };
  const at = knobKey({ PLACE: place }, k.key);
  const before = (await db.prepare('SELECT value FROM settings WHERE key = ?').bind(at).first())?.value ?? null;
  if (value === null) await db.prepare('DELETE FROM settings WHERE key = ?').bind(at).run();
  else {
    const v = valueOf(k, value);
    if (v === null) return { error: 'BAD_VALUE' };
    await db.prepare('INSERT INTO settings (key, value, set_by, set_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, set_by = excluded.set_by, set_at = excluded.set_at')
      .bind(at, v, by, now).run();
  }
  const after = value === null ? null : valueOf(k, value);
  console.log(JSON.stringify({ level: 'info', event: 'admin.set', key: k.key, value: after, by }));
  return { ok: true, before, after };
}

/** The operators whose addresses are on the whitelist (for the page footer and the appeal's two-person rule). */
export const adminsOf = (env) => adminEmailsOf(env);

/** Who asked to be let into the twins (app-shell/src/account/auth.ts), those waiting first. */
export async function invitesOf(db) {
  const r = await db.prepare("SELECT email, name, asked_at, state, decided_at FROM invites ORDER BY state = 'asked' DESC, COALESCE(decided_at, asked_at) DESC LIMIT 300")
    .all()
    .catch(() => null);
  return (r?.results ?? []).map((x) => ({ email: x.email, name: x.name, askedAt: x.asked_at, state: x.state, decidedAt: x.decided_at }));
}
