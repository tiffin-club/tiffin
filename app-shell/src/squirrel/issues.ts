import { checkDraft, type Numbered } from './decide.js';
import { idOf, seoulIso, sha256 } from './day.js';
import type { Fault, InboxItem, Kind } from './types.js';

/*
 * One issue a day (spec §3-1-6). Compiling numbers the day's new items once, in the order they were taken, and never
 * numbers them again: a correction or a second draft keeps #03 as #03. An issue holds at most SQUIRREL_ITEMS_MAX items;
 * the rest wait, held, for the next day's issue. A draft is checked whole (decide.ts) and kept only when it passes.
 */
export const ITEMS_MAX = 24;
const OPEN = ['collecting', 'drafted', 'awaiting_approval'];

type ItemRow = { id: string; kind: Kind; source: string; day: string; captured_at: number; received_at: number; caption: string | null; text: string | null; path: string | null; media_bytes: number | null; sha256: string; status: InboxItem['status']; issue_id: string | null; number: number | null; error: string | null };
export type IssueRow = { id: string; person_id: string; day: string; number: number; state: string; revision: number; title: string; subtitle: string | null; essay_draft: string; essay_lang: string };

/** An item as an agent may see it: its words and when, never its file. */
export const inboxOf = (r: ItemRow): InboxItem => ({
  id: r.id, kind: r.kind, source: r.source, capturedAt: seoulIso(r.captured_at), receivedAt: seoulIso(r.received_at), day: r.day,
  ...(r.caption ? { caption: r.caption } : {}), ...(r.text ? { text: r.text } : {}), ...(r.path ? { path: r.path } : {}), ...(r.media_bytes ? { bytes: r.media_bytes } : {}),
  sha256: r.sha256, status: r.status, ...(r.issue_id ? { issueId: r.issue_id } : {}), ...(r.number ? { number: r.number } : {}), ...(r.error ? { error: r.error } : {}),
});

/** The day's issue, made when first asked for. */
export async function issueOf(db: D1Database, person: string, day: string, now = Date.now()): Promise<IssueRow> {
  const had = await db.prepare('SELECT id, person_id, day, number, state, revision, title, subtitle, essay_draft, essay_lang FROM squirrel_issues WHERE person_id = ? AND day = ?').bind(person, day).first<IssueRow>();
  if (had) return had;
  const n = ((await db.prepare('SELECT MAX(number) AS n FROM squirrel_issues WHERE person_id = ?').bind(person).first<{ n: number | null }>())?.n ?? 0) + 1;
  // A new issue shows on the person's journal page, where they have one (src/squirrel/page.ts).
  await db.prepare(`INSERT INTO squirrel_issues (id, person_id, page_id, day, number, created_at, updated_at) VALUES (?, ?, (SELECT id FROM pages WHERE made_by = ? AND origin = 'journal' AND disabled_at IS NULL AND deleted_at IS NULL ORDER BY made_at DESC LIMIT 1), ?, ?, ?, ?) ON CONFLICT (person_id, day) DO NOTHING`)
    .bind(idOf('sqi_'), person, person, day, n, now, now).run();
  return (await db.prepare('SELECT id, person_id, day, number, state, revision, title, subtitle, essay_draft, essay_lang FROM squirrel_issues WHERE person_id = ? AND day = ?').bind(person, day).first<IssueRow>())!;
}

const COLS = 'id, kind, source, day, captured_at, received_at, caption, text, path, media_bytes, sha256, status, issue_id, number, error';

/** The items in an issue, by number. */
export async function itemsIn(db: D1Database, issueId: string): Promise<ItemRow[]> {
  return (await db.prepare(`SELECT ${COLS} FROM squirrel_items WHERE issue_id = ? ORDER BY number`).bind(issueId).all<ItemRow>()).results;
}

/** A day's items as they stand, by when they were taken; at most 60. */
export async function itemsOfDay(db: D1Database, person: string, day: string): Promise<ItemRow[]> {
  return (await db.prepare(`SELECT ${COLS} FROM squirrel_items WHERE person_id = ? AND (day = ? OR (status = 'held' AND day < ?)) AND status != 'deleted' ORDER BY captured_at, received_at, id LIMIT 60`).bind(person, day, day).all<ItemRow>()).results;
}

/**
 * Numbers the day's new items, and the held ones of days before, after the issue's last number: in the order taken, then
 * received, then by id. What is over the most waits, held. An issue already approved takes no more.
 */
export async function compileDay(db: D1Database, person: string, day: string, most = ITEMS_MAX, now = Date.now()): Promise<{ issue: IssueRow; numbered: number }> {
  const issue = await issueOf(db, person, day, now);
  if (!OPEN.includes(issue.state)) return { issue, numbered: 0 };
  const waiting = (await db.prepare(`SELECT id FROM squirrel_items WHERE person_id = ? AND issue_id IS NULL AND ((day = ? AND status IN ('new', 'held')) OR (day < ? AND status = 'held')) ORDER BY captured_at, received_at, id`)
    .bind(person, day, day).all<{ id: string }>()).results;
  const last = (await db.prepare('SELECT COUNT(*) AS c, MAX(number) AS n FROM squirrel_items WHERE issue_id = ?').bind(issue.id).first<{ c: number; n: number | null }>())!;
  const room = Math.max(0, most - last.c), take = waiting.slice(0, room), wait = waiting.slice(room);
  const ss = [
    ...take.map((w, i) => db.prepare(`UPDATE squirrel_items SET status = 'in_issue', issue_id = ?, number = ? WHERE id = ? AND issue_id IS NULL`).bind(issue.id, (last.n ?? 0) + i + 1, w.id)),
    ...wait.map((w) => db.prepare(`UPDATE squirrel_items SET status = 'held' WHERE id = ?`).bind(w.id)),
  ];
  if (issue.state === 'collecting') ss.push(db.prepare(`UPDATE squirrel_issues SET state = 'drafted', updated_at = ? WHERE id = ? AND state = 'collecting'`).bind(now, issue.id));
  if (take.length) ss.push(db.prepare(`INSERT INTO squirrel_events (issue_id, person_id, op, actor, payload, at) VALUES (?, ?, 'compile', 'worker', ?, ?)`).bind(issue.id, person, JSON.stringify({ numbered: take.length, held: wait.length }), now));
  if (ss.length) await db.batch(ss);
  return { issue: { ...issue, state: issue.state === 'collecting' ? 'drafted' : issue.state }, numbered: take.length };
}

export type Drafted = { ok: true; issueId: string; state: 'awaiting_approval'; rev: number; unchanged?: true } | { error: string; status: number; faults?: Fault[]; rev?: number };

/**
 * An agent's draft for a day: the day is compiled first, the draft checked against its numbered items, and kept whole
 * or not at all. The same draft sent again changes nothing. A noise item leaves the issue's list but keeps its number.
 */
export async function submitDraft(db: D1Database, person: string, day: string, raw: unknown, actor: 'agent' | 'person' = 'agent', most = ITEMS_MAX, now = Date.now()): Promise<Drafted> {
  const { issue } = await compileDay(db, person, day, most, now);
  if (!OPEN.includes(issue.state)) return { error: 'NOT_OPEN', status: 409, rev: issue.revision };
  const rev = (raw as { rev?: unknown } | null)?.rev;
  if (rev !== undefined && rev !== issue.revision) return { error: 'STALE', status: 409, rev: issue.revision };
  const items = await itemsIn(db, issue.id);
  if (!items.length) return { error: 'NO_ITEMS', status: 422 };
  const numbered: Numbered[] = items.map((r) => ({ id: r.id, kind: r.kind, number: r.number!, caption: r.caption }));
  const checked = checkDraft(raw, numbered);
  if ('faults' in checked) return { error: checked.faults[0]!.code, status: 422, faults: checked.faults };
  const d = checked.draft, sha = (await sha256(JSON.stringify({ t: d.title, s: d.subtitle ?? null, e: d.essay, d: d.decisions }))).slice(0, 16);
  const lastDraft = await db.prepare(`SELECT payload FROM squirrel_events WHERE issue_id = ? AND op = 'draft' ORDER BY n DESC LIMIT 1`).bind(issue.id).first<{ payload: string }>();
  if (issue.state === 'awaiting_approval' && lastDraft && (JSON.parse(lastDraft.payload) as { sha?: string }).sha === sha) return { ok: true, issueId: issue.id, state: 'awaiting_approval', rev: issue.revision, unchanged: true };
  const next = issue.revision + 1;
  await db.batch([
    db.prepare(`UPDATE squirrel_issues SET state = 'awaiting_approval', revision = ?, title = ?, subtitle = ?, essay_draft = ?, essay_lang = ?, updated_at = ? WHERE id = ? AND revision = ?`)
      .bind(next, d.title, d.subtitle ?? null, d.essay.draft, d.essay.lang, now, issue.id, issue.revision),
    ...d.decisions.map((x) => db.prepare(`INSERT INTO squirrel_decisions (issue_id, item_id, intent, category, reason, confidence, insight, source_refs, decided_by, decided_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (issue_id, item_id) DO UPDATE SET intent = excluded.intent, category = excluded.category, reason = excluded.reason, confidence = excluded.confidence, insight = excluded.insight, source_refs = excluded.source_refs, decided_by = excluded.decided_by, decided_at = excluded.decided_at
      WHERE squirrel_decisions.decided_by != 'human'`)
      .bind(issue.id, x.itemId, x.intent, x.category, x.reason, x.confidence, x.insight ?? null, JSON.stringify(x.sourceRefs), actor === 'person' ? 'human' : 'agent', now)),
    ...d.decisions.map((x) => db.prepare(`UPDATE squirrel_items SET status = ? WHERE id = ? AND issue_id = ?`).bind(x.intent === 'noise' ? 'skipped' : 'in_issue', x.itemId, issue.id)),
    db.prepare(`INSERT INTO squirrel_events (issue_id, person_id, op, actor, payload, at) VALUES (?, ?, 'draft', ?, ?, ?)`).bind(issue.id, person, actor, JSON.stringify({ sha, rev: next, items: d.decisions.length }), now),
  ]);
  return { ok: true, issueId: issue.id, state: 'awaiting_approval', rev: next };
}
