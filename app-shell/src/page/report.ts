import { bake, cookieOf, personOf } from '../account/auth.js';
import { framesDraft } from '../carried/visit.js';
import { canSee, type LinkEnv } from './link.js';
import { VISITOR } from './views.js';
import { audit } from '../admin/audit.js';

/*
 * Reporting a page, the review queue and the appeal (docs/UPLOAD_CHECK.md, Reports, review, appeal). Anyone a page plays
 * for reports it with a reason, signed in or not, once a page, a few a day. Reports land in one queue, worked
 * by people: keep the page, or take it down (pages.disabled_at) with a reason. Until someone decides, a page with three
 * open reports by signed-in people is held out of the Lounge and plays by its link alone; one a signed-in person reported
 * as endangering a child plays nowhere (childHeld). A report by nobody signed in is read by the same people and by itself
 * holds and stops nothing (COUNTED). Its
 * owner reads the decision and appeals once, through their agent (page_status); another person reads the appeal
 * where there is one. A change to what is refused or taken down is written in POLICY_CHANGELOG.md.
 */
export const REASONS = ['phishing', 'harm', 'illegal', 'hate', 'sexual', 'child', 'copyright', 'other'] as const;
export type Reason = (typeof REASONS)[number];
/** What each reason means, as the report sheet and the owner's agent read it. */
export const RULE: Record<Reason, string> = {
  phishing: 'a fake sign-in or payment screen',
  harm: 'harmful or dangerous content',
  illegal: 'illegal goods or services',
  hate: 'hate or harassment',
  sexual: 'sexual content',
  child: 'content that endangers a child',
  copyright: 'someone else\'s work used without permission',
  other: 'something else against the terms',
};
/** A reporter's reports a day, and one network's: enough for a person, too few to bury a page. */
export const REPORTS_A_DAY = 10, REPORTS_A_NETWORK = 30;
/** Open reports that hold a page out of the Lounge until a person decides. */
export const HELD_AT = 3;
const NOTE_MAX = 300;
/** House pages anyone can report (src/marks/marks.ts), and uploads (pg_…). */
const PAGE = /^(?:weather|[tf]-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?|pg_[a-z0-9]{12,32})$/;

/** Reports a decision has not answered yet: those after the page's last decision. */
const OPEN = 'r.at > COALESCE((SELECT MAX(d.at) FROM page_decisions d WHERE d.page_id = r.page_id), 0)';
/**
 * The reports that act before a person decides: a signed-in person's. A visitor's ('v:' and a cookie anyone leaves out)
 * cost nothing to send, so one request stopped any page for everyone and three hid it (attack test 12-24).
 */
const COUNTED = "r.reporter NOT LIKE 'v:%'";
/** SQL for `p.id NOT IN (...)`: pages held out of the Lounge while their reports wait for a person. */
export const HELD = `SELECT r.page_id FROM page_reports r WHERE ${OPEN} AND ${COUNTED} GROUP BY r.page_id HAVING COUNT(*) >= ${HELD_AT} OR SUM(r.reason = 'child') > 0`;
/** SQL for what the Lounge lists, `p` a page: sent there since ?, in the place ?, and neither hidden, taken down, in the Trash, another take nor held. */
export const LISTED = `p.lounge_at IS NOT NULL AND p.lounge_at >= ? AND p.place = ? AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.take_of IS NULL AND p.id NOT IN (${HELD})`;

/**
 * A page a signed-in person reported as endangering a child stops playing at once, everywhere and for everyone, its owner too, until
 * a person decides (review 12-21, S10). Nothing of it is deleted: a decision to keep it plays it again. The legal report
 * and matching against known material are not here: they wait on the owner's legal review.
 */
export async function childHeld(db: D1Database, page: string): Promise<boolean> {
  return Boolean(await db.prepare(REPORTED_CHILD('?')).bind(page).first());
}
/**
 * SQL for `p.id IN (...)`: pages someone says endanger a child, by a report or a request the law gives a time for
 * (src/page/legal.ts), that no person has decided yet. Until one has, nobody erases them: not their maker, not the clock.
 */
export const UNDECIDED_CHILD = `SELECT r.page_id FROM page_reports r WHERE r.reason = 'child' AND ${COUNTED} AND ${OPEN} UNION SELECT q.page_id FROM legal_requests q WHERE q.kind = 'child' AND q.state = 'open'`;
/**
 * SQL for one row where a person is wanted for a report, asked before the time ?: of an intimate picture or a copied work, which the law gives a
 * time for however it is told (src/page/legal.ts), or, at any time, of a child's safety.
 */
export const REPORT_WANTS = `SELECT 1 FROM page_reports r JOIN pages p ON p.id = r.page_id WHERE (r.reason = 'child' OR (r.reason IN ('sexual', 'copyright') AND r.at <= ?)) AND ${COUNTED} AND ${OPEN} LIMIT 1`;
/** The question it asks, of a page named by `page` in SQL. */
export const REPORTED_CHILD = (page: string): string => `SELECT 1 FROM page_reports r WHERE r.page_id = ${page} AND r.reason = 'child' AND ${COUNTED} AND ${OPEN}`;
/** What plays in its place: tiffin's own words, nothing of the page. */
export const UNDER_REVIEW = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Under review</title></head><body style="margin:0;height:100dvh;display:grid;place-items:center;background:#111;color:#ddd;font:16px/1.4 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box"><p>This page is under review and does not play for now.</p></body></html>';

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const day = (): string => new Date().toISOString().slice(0, 10);
const newVisitor = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const hash = async (s: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
/** One more under this key today, and how many that makes. */
export const count = async (db: D1Database, key: string): Promise<number> =>
  (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(key, day()).first<{ n: number }>())?.n ?? 0;
/** The network a request comes from, as a hash; null where it does not say. */
export const networkOf = async (request: Request): Promise<string | null> => { const ip = request.headers.get('cf-connecting-ip'); return ip ? hash(ip) : null; };
const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');

export interface ReportEnv extends LinkEnv { DB?: D1Database }

/** POST /api/report {page, reason, note?, k?}: one report, by whoever the page plays for. */
export async function reports(request: Request, env: ReportEnv): Promise<Response | null> {
  if (new URL(request.url).pathname !== '/api/report') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.method !== 'POST') return json({ error: 'METHOD' }, 405);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const db = env.DB;
  const b = (await request.json().catch(() => ({}))) as { page?: unknown; reason?: unknown; note?: unknown; k?: unknown };
  const page = String(b.page ?? ''), reason = String(b.reason ?? '') as Reason;
  if (!PAGE.test(page) || !REASONS.includes(reason)) return json({ error: 'BAD_REPORT' }, 400);
  const person = await personOf(request, db);
  // An upload is reported only where it plays for the reporter, and never by its owner.
  if (page.startsWith('pg_')) {
    const row = await db.prepare('SELECT id, made_by, lounge_at, link_gen FROM pages WHERE id = ? AND disabled_at IS NULL AND deleted_at IS NULL').bind(page).first<{ id: string; made_by: string; lounge_at: number | null; link_gen: number }>();
    const k = typeof b.k === 'string' ? b.k : null;
    // A draft's address may be sent on too: whoever it plays for by its key reports it.
    if (!row || !(await canSee(env, row, person?.id ?? null, k) || await framesDraft(env, row, k))) return json({ error: 'NOT_FOUND' }, 404);
    if (row.made_by === person?.id) return json({ error: 'BAD_REPORT' }, 400);
  }
  const visitor = person ? null : cookieOf(request, VISITOR) ?? newVisitor();
  const reporter = person ? person.id : 'v:' + visitor;
  // A network's day is its visitors': many people share one address, and what they send never keeps a signed-in person from reporting.
  const net = person ? null : await networkOf(request);
  if ((await count(db, 'report:' + reporter)) > REPORTS_A_DAY || (net && (await count(db, 'reportnet:' + net)) > REPORTS_A_NETWORK)) return json({ error: 'REPORT_LIMIT' }, 429);
  const note = clean(b.note, NOTE_MAX) || null;
  await db.prepare('INSERT INTO page_reports (page_id, reporter, reason, note, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(page, reporter, reason, note, Date.now()).run();
  // A child's safety stops the page at once (childHeld): that it did is written down (A3), the reporter by their id alone.
  if (reason === 'child' && person) await audit(db, { actor: 'system', action: 'report.child_held', target: page, after: { reporter } });
  // A signed-in person's report is also their mark, so the menu shows it sent wherever they open the page (src/marks/marks.ts).
  if (person) await db.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, ?, 'report', ?) ON CONFLICT DO NOTHING").bind(page, person.id, Date.now()).run();
  const r = json({ ok: true });
  if (visitor && !cookieOf(request, VISITOR)) r.headers.append('set-cookie', bake(VISITOR, visitor, 365 * 86_400));
  return r;
}

export interface Queued { page: string; title: string | null; owner: string | null; up: boolean; reports: number; reasons: Partial<Record<Reason, number>>; notes: string[]; last: number; /** Held or stopped now, by its signed-in reporters (COUNTED). */ held: boolean }
/** The review queue: pages with reports no decision has answered, a child's safety first, then the most reported. */
export async function queueOf(db: D1Database): Promise<Queued[]> {
  const rows = (await db.prepare(`SELECT r.page_id, r.reason, r.note, r.at, ${COUNTED} AS counted, p.title, p.made_by, p.disabled_at FROM page_reports r LEFT JOIN pages p ON p.id = r.page_id WHERE ${OPEN} ORDER BY r.at DESC LIMIT 500`)
    .all<{ page_id: string; reason: Reason; note: string | null; at: number; counted: number; title: string | null; made_by: string | null; disabled_at: number | null }>()).results;
  const by = new Map<string, Queued>(), people = new Map<string, number>(), stopped = new Set<string>();
  for (const r of rows) {
    const q = by.get(r.page_id) ?? { page: r.page_id, title: r.title, owner: r.made_by, up: r.disabled_at === null, reports: 0, reasons: {}, notes: [], last: r.at, held: false };
    q.reports++; q.reasons[r.reason] = (q.reasons[r.reason] ?? 0) + 1;
    if (r.counted) { people.set(r.page_id, (people.get(r.page_id) ?? 0) + 1); if (r.reason === 'child') stopped.add(r.page_id); }
    if (r.note && q.notes.length < 5) q.notes.push(r.note);
    by.set(r.page_id, q);
  }
  const all = [...by.values()].map((q) => ({ ...q, held: (people.get(q.page) ?? 0) >= HELD_AT || stopped.has(q.page) }));
  return all.sort((a, b) => Number(!!b.reasons.child) - Number(!!a.reasons.child) || b.reports - a.reports || a.last - b.last);
}

/** Keep a reported page, or take it down, with the reason it broke; it answers every report before it. */
export async function decide(db: D1Database, page: unknown, decision: unknown, reason: unknown, by: string, now = Date.now()): Promise<{ ok: true } | { error: string }> {
  const id = String(page ?? ''), why = String(reason ?? '') as Reason;
  if (!PAGE.test(id) || (decision !== 'keep' && decision !== 'disable')) return { error: 'BAD_DECISION' };
  if (decision === 'disable' && !REASONS.includes(why)) return { error: 'BAD_REASON' };
  // Only an upload can be taken down here; a house page is mended in code.
  if (decision === 'disable' && !id.startsWith('pg_')) return { error: 'NOT_AN_UPLOAD' };
  if (decision === 'disable' && !(await db.prepare('SELECT 1 FROM pages WHERE id = ?').bind(id).first())) return { error: 'NOT_FOUND' };
  await db.prepare('INSERT INTO page_decisions (page_id, at, decision, reason, by) VALUES (?, ?, ?, ?, ?)').bind(id, now, decision, decision === 'keep' ? 'kept' : why, by).run();
  if (decision === 'disable') await db.prepare('UPDATE pages SET disabled_at = ? WHERE id = ? AND disabled_at IS NULL').bind(now, id).run();
  return { ok: true };
}

type Decision = { page_id: string; at: number; decision: 'keep' | 'disable'; reason: string; by: string; appeal_note: string | null; appeal_at: number | null; appeal_state: 'waiting' | 'restored' | 'upheld' | null };
const lastOf = (db: D1Database, id: string): Promise<Decision | null> => db.prepare('SELECT page_id, at, decision, reason, by, appeal_note, appeal_at, appeal_state FROM page_decisions WHERE page_id = ? ORDER BY at DESC LIMIT 1').bind(id).first<Decision>();

/**
 * Whether a page stopped because nobody had answered in time what was asked or reported about it, and a person has still to say: it
 * broke no rule that anyone read. The admin's clock stops it, and says so by an audit row of the same moment (`clock.hold`).
 */
const waitsForWord = async (db: D1Database, id: string, stopped: number, last: Decision | null): Promise<boolean> => !(last?.decision === 'disable' && last.at >= stopped)
  && Boolean(await db.prepare("SELECT 1 FROM audit_log WHERE at = ? AND target = ? AND action = 'clock.hold'").bind(stopped, id).first());

/** How one of the owner's pages stands, for their agent: up, stopped while a person has not answered, or taken down with the rule it broke and its appeal. */
export async function statusOf(db: D1Database, person: string, id: string): Promise<{ error: string } | { up: true } | { up: false; waits: true; at: number } | { up: false; waits?: undefined; reason: string; rule: string; at: number; appeal: 'none' | 'waiting' | 'restored' | 'upheld' }> {
  const row = await db.prepare('SELECT disabled_at FROM pages WHERE id = ? AND made_by = ?').bind(id, person).first<{ disabled_at: number | null }>();
  if (!row) return { error: 'NOT_FOUND' };
  if (row.disabled_at === null) return { up: true };
  const d = await lastOf(db, id);
  if (await waitsForWord(db, id, row.disabled_at, d)) return { up: false, waits: true, at: row.disabled_at };
  const reason = d?.decision === 'disable' ? d.reason : 'other';
  return { up: false, reason, rule: RULE[reason as Reason] ?? RULE.other, at: row.disabled_at, appeal: d?.appeal_state ?? 'none' };
}

/** The owner's one appeal of a take-down, with one line on why it should come back. */
export async function appealDecision(db: D1Database, person: string, id: string, note: unknown, now = Date.now()): Promise<{ ok: true } | { error: string }> {
  const line = clean(note, 500);
  if (!line) return { error: 'BAD_APPEAL' };
  const s = await statusOf(db, person, id);
  if ('error' in s) return s;
  if (s.up) return { error: 'NOT_TAKEN_DOWN' };
  if (s.waits) return { error: 'WAITS' };
  const d = await lastOf(db, id);
  if (!d || d.decision !== 'disable') return { error: 'NO_DECISION' };
  if (d.appeal_state) return { error: 'APPEALED' };
  await db.prepare("UPDATE page_decisions SET appeal_note = ?, appeal_at = ?, appeal_state = 'waiting' WHERE page_id = ? AND at = ?").bind(line, now, id, d.at).run();
  return { ok: true };
}

/** Appeals waiting for a person, oldest first. */
export async function appealsOf(db: D1Database): Promise<{ page: string; title: string | null; reason: string; by: string; note: string; at: number }[]> {
  return (await db.prepare("SELECT d.page_id AS page, p.title, d.reason, d.by, d.appeal_note AS note, d.appeal_at AS at FROM page_decisions d LEFT JOIN pages p ON p.id = d.page_id WHERE d.appeal_state = 'waiting' ORDER BY d.appeal_at LIMIT 100")
    .all<{ page: string; title: string | null; reason: string; by: string; note: string; at: number }>()).results;
}

/**
 * A person's answer to an appeal: restore the page, or uphold the take-down, which is final. Read by someone other than
 * who took it down whenever more than one person reviews (`admins`); with one, that person reads it and it is recorded.
 */
export async function answerAppeal(db: D1Database, page: unknown, outcome: unknown, by: string, admins: number, now = Date.now()): Promise<{ ok: true } | { error: string }> {
  const id = String(page ?? '');
  if (outcome !== 'restore' && outcome !== 'uphold') return { error: 'BAD_OUTCOME' };
  const d = await lastOf(db, id);
  if (!d || d.appeal_state !== 'waiting') return { error: 'NO_APPEAL' };
  if (admins > 1 && d.by === by) return { error: 'SAME_REVIEWER' };
  await db.prepare('UPDATE page_decisions SET appeal_state = ?, appeal_by = ?, appeal_decided_at = ? WHERE page_id = ? AND at = ?').bind(outcome === 'restore' ? 'restored' : 'upheld', by, now, id, d.at).run();
  if (outcome === 'restore') await db.prepare('UPDATE pages SET disabled_at = NULL WHERE id = ?').bind(id).run();
  return { ok: true };
}

/** Appeals of refused uploads waiting for a person (src/page/appeal.ts), oldest first. */
export async function uploadAppealsOf(db: D1Database): Promise<{ sha: string; person: string; code: string; says: string; note: string; at: number }[]> {
  return (await db.prepare("SELECT sha, person_id AS person, code, says, note, at FROM upload_appeals WHERE state = 'waiting' ORDER BY at LIMIT 100")
    .all<{ sha: string; person: string; code: string; says: string; note: string; at: number }>()).results;
}

/** Allow that exact upload, or uphold its refusal (final). */
export async function answerUploadAppeal(db: D1Database, sha: unknown, person: unknown, outcome: unknown, by: string, now = Date.now()): Promise<{ ok: true } | { error: string }> {
  if (outcome !== 'allow' && outcome !== 'uphold') return { error: 'BAD_OUTCOME' };
  const done = await db.prepare("UPDATE upload_appeals SET state = ?, decided_by = ?, decided_at = ? WHERE sha = ? AND person_id = ? AND state = 'waiting' RETURNING sha")
    .bind(outcome === 'allow' ? 'allowed' : 'upheld', by, now, String(sha ?? ''), String(person ?? '')).first();
  return done ? { ok: true } : { error: 'NO_APPEAL' };
}
