import { played } from '../make/inspect.js';
import type { MeterEnv } from '../make/meter.js';
import { COVER_NAME, filesOf } from './covers.js';
import { recordGate } from './meta.js';

/*
 * The looks put off when the day's C-Side budget was spent (docs/UPLOAD_CHECK.md, a daily budget; src/make/inspect.ts
 * played): such a page went up on the static stages alone, marked unchecked, with `page_meta.look_due` set. Each tick of
 * the clock plays as many of them as fit in its time, oldest first, as soon as the day has room again (owner 12-21: the
 * looks wait no longer for the next UTC day). It is the same look an upload gets (the same hash reuse,
 * the phone first), and keeps the gates it found on the page's meta. Nothing is taken down for what this late look finds:
 * the page was kept under the rule of its day (POLICY_CHANGELOG.md), and its owner reads the gates in its Details.
 * A page the budget puts off again keeps its place; one the box does not answer is left unchecked and not tried again.
 */
export interface DueEnv extends MeterEnv { R2?: R2Bucket }
/** The most looks one tick plays, one after another in one box. */
export const DUE_PER_TICK = 12;
/**
 * No look is started this long after the tick began: the job's lease is 15 minutes (src/run/lease.ts), and a look may
 * hold 140 s (src/make/meter.ts BOX_HOLD_S), so the next tick never starts beside this one on the same pages.
 */
export const DUE_TICK_MS = 10 * 60_000;

export async function lookDue(env: DueEnv, n = DUE_PER_TICK, now = Date.now()): Promise<{ looked: string[]; left: number; deferred: boolean }> {
  const out = { looked: [] as string[], left: 0, deferred: false };
  if (!env.DB || !env.R2 || !env.CSIDE) return out;
  const rows = (await env.DB.prepare('SELECT m.page_id AS id, p.made_by AS person FROM page_meta m JOIN pages p ON p.id = m.page_id WHERE m.look_due IS NOT NULL AND m.look_due <= ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL ORDER BY m.look_due ASC LIMIT ?')
    .bind(now, n + 1).all<{ id: string; person: string }>()).results ?? [];
  out.left = Math.max(0, rows.length - n);
  const until = Date.now() + DUE_TICK_MS;
  for (const [i, r] of rows.slice(0, n).entries()) {
    if (Date.now() > until) { out.left = rows.length - i; break; }
    const html = await (await env.R2.get(`pages/${r.id}/index.html`))?.text();
    if (!html) { await env.DB.prepare('UPDATE page_meta SET look_due = NULL WHERE page_id = ?').bind(r.id).run(); continue; }
    const seen = await played(env, r.person, html, await filesOf(env.R2, r.id), false, 'publish-due');
    // Still past the day's budget: it keeps its place, and so does every page after it.
    if (seen.deferred) { out.deferred = true; break; }
    await recordGate(env.DB, r.id, seen.gates, now).catch(() => undefined);
    await env.DB.prepare('UPDATE page_meta SET look_due = NULL, unchecked = ? WHERE page_id = ?').bind(seen.looked ? null : 1, r.id).run();
    if (seen.looked) out.looked.push(r.id);
    // Put off for the budget, it had no cover shot either: the first screen this look shot is its cover, where it has none.
    if (seen.card && !(await env.DB.prepare('SELECT cover FROM pages WHERE id = ?').bind(r.id).first<{ cover: string | null }>())?.cover) {
      await env.R2.put(`pages/${r.id}/assets/${COVER_NAME}`, Uint8Array.from(atob(seen.card), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } });
      await env.DB.prepare('UPDATE pages SET cover = ? WHERE id = ? AND cover IS NULL').bind(COVER_NAME, r.id).run();
    }
  }
  return out;
}
