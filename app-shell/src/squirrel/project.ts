import { patchData } from '../page/bundle.js';
import { seoulIso } from './day.js';
import type { Category, IssueState, Kind, SourceRef } from './types.js';
import { maxCharsOf, readSeconds, TTS_MODEL, wordsOf, type Tier } from './voice.js';

/*
 * An issue as its page draws it (spec §3-2-2 DailyIssue): read from the rows, never kept anywhere but the page's data.
 * Pictures go only as small data: URIs; no file of the journal is ever a page's asset (spec §3-6-3).
 */
export type Ref = { kind: Kind; itemId: string; number: number; label: string; at: string; quote: string | null; ts: number | null; line: number | null };
/** Every key is always there, null where it has nothing: a page's data keeps its shape (src/track/character.ts shapeFaults). */
export interface IssueItem { number: number; itemId: string; kind: Kind; capturedAt: string; label: string; caption: string | null; insight: string; category: Category | null; intent: string; sourceRefs: Ref[]; thumb: string | null; quote: string | null; humanCorrected: boolean; skipped: boolean; waiting: boolean }
export interface DailyIssue {
  schema: 1; id: string; number: number; day: string; title: string; subtitle: string | null;
  cover: { kind: 'photo' | 'type'; title: string; kicker: string; thumb: string | null; color: string };
  items: IssueItem[];
  essay: { draft: string; edited: string | null; lang: 'en' | 'ko'; text: string; words: number; readSeconds: number; editedAt: string | null; maxChars: number };
  audio: { state: 'none' | 'estimated' | 'approved' | 'generating' | 'ready' | 'failed' | 'budget_off'; url: string | null; durationSec: number | null; generatedAt: string | null; model: typeof TTS_MODEL; voiceId: string | null; costUsd: number | null; error: string | null };
  costEstimateUsd: number; costActualUsd: number | null; costLoadTier: Tier;
  state: IssueState; revision: number; approvedAt: string | null; createdAt: string; updatedAt: string;
}

export type IssueFull = { id: string; person_id: string; page_id: string | null; day: string; number: number; state: IssueState; revision: number; title: string; subtitle: string | null; essay_draft: string; essay_edited: string | null; essay_lang: 'en' | 'ko'; essay_edited_at: number | null; cost_estimate_micros: number; cost_actual_micros: number | null; cost_load_tier: Tier; approved_at: number | null; audio_sha: string | null; audio_key: string | null; audio_ms: number | null; voice_id: string | null; error: string | null; created_at: number; updated_at: number };
export const issueRow = (db: D1Database, id: string): Promise<IssueFull | null> => db.prepare('SELECT * FROM squirrel_issues WHERE id = ?').bind(id).first<IssueFull>();

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const kickerOf = (n: number, day: string): string => { const d = new Date(day + 'T00:00:00Z'); return `№ ${n} · ${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const THUMB = /^image\/(jpeg|png|webp)$/, THUMB_MAX = 30_000;

type Joined = { id: string; kind: Kind; number: number; captured_at: number; caption: string | null; text: string | null; status: string; error: string | null; media_key: string | null; media_type: string | null; media_bytes: number | null; intent: string | null; category: Category | null; insight: string | null; source_refs: string | null; decided_by: string | null };

/** The issue as its page reads it. */
export async function issueData(db: D1Database, r2: R2Bucket | undefined, row: IssueFull): Promise<DailyIssue> {
  const rows = (await db.prepare(`SELECT i.id, i.kind, i.number, i.captured_at, i.caption, i.text, i.status, i.error, i.media_key, i.media_type, i.media_bytes, d.intent, d.category, d.insight, d.source_refs, d.decided_by
    FROM squirrel_items i LEFT JOIN squirrel_decisions d ON d.issue_id = i.issue_id AND d.item_id = i.id WHERE i.issue_id = ? ORDER BY i.number`).bind(row.id).all<Joined>()).results;
  const items: IssueItem[] = [];
  for (const r of rows) {
    const at = seoulIso(r.captured_at), hm = at.slice(11, 16), refs = (JSON.parse(r.source_refs ?? '[]') as SourceRef[]).map((x) => ({ kind: x.kind, itemId: x.itemId, number: x.number, label: x.label, at: x.at, quote: x.quote ?? null, ts: x.ts ?? null, line: x.line ?? null }));
    let thumb: string | undefined;
    // A picture small enough goes in as data: (the shortcut sends them made small); a larger one is drawn as its words.
    // Its card's copy where one was made (the journal page sends one), else the picture itself when it is that small.
    const small = r2 && r.kind === 'photo' ? await r2.get(`squirrel/${r.media_key?.split('/')[1]}/items/${r.id}/thumb.jpg`) : null;
    if (small) { const b = new Uint8Array(await small.arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); thumb = `data:image/jpeg;base64,${btoa(s)}`; }
    else if (r2 && r.kind === 'photo' && r.media_key && r.media_type && THUMB.test(r.media_type) && (r.media_bytes ?? Infinity) <= THUMB_MAX) {
      const o = await r2.get(r.media_key);
      if (o) { const b = new Uint8Array(await o.arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); thumb = `data:${r.media_type};base64,${btoa(s)}`; }
    }
    items.push({
      number: r.number, itemId: r.id, kind: r.kind, capturedAt: at, label: `#${String(r.number).padStart(2, '0')} · ${r.kind} · ${hm}`,
      caption: r.caption, insight: r.insight ?? (r.kind === 'voice' && r.error ? 'Voice memo, waiting for its words' : r.caption ?? (r.text ? r.text.slice(0, 120) : '')),
      category: r.category, intent: r.intent ?? 'undecided', sourceRefs: refs, thumb: thumb ?? null, quote: refs[0]?.quote ?? null,
      humanCorrected: r.decided_by === 'human', skipped: r.status === 'skipped', waiting: r.kind === 'voice' && !r.text,
    });
  }
  const text = row.essay_edited ?? row.essay_draft, lead = items.find((i) => i.category === 'A' && i.thumb);
  const audio: DailyIssue['audio'] = { model: TTS_MODEL, state: row.cost_load_tier === 'off' && row.state !== 'ready' ? 'budget_off' : row.state === 'ready' ? 'ready' : row.state === 'generating' ? 'generating' : row.state === 'approved' ? 'approved' : row.state === 'failed' ? 'failed' : text ? 'estimated' : 'none',
    url: row.state === 'ready' && row.audio_sha ? `/api/issues/${row.id}/audio?v=${row.audio_sha.slice(0, 16)}` : null,
    durationSec: row.state === 'ready' && row.audio_ms ? Math.round(row.audio_ms / 1000) : null, generatedAt: row.state === 'ready' ? seoulIso(row.updated_at) : null,
    voiceId: row.voice_id, costUsd: row.cost_actual_micros !== null ? row.cost_actual_micros / 1e6 : null, error: row.error };
  return {
    schema: 1, id: row.id, number: row.number, day: row.day, title: row.title, subtitle: row.subtitle,
    cover: { kind: lead ? 'photo' : 'type', title: row.title, kicker: kickerOf(row.number, row.day), thumb: lead?.thumb ?? null, color: '#1b1917' },
    items,
    essay: { draft: row.essay_draft, edited: row.essay_edited, lang: row.essay_lang, text, words: wordsOf(text), readSeconds: row.audio_ms ? Math.round(row.audio_ms / 1000) : readSeconds(text), editedAt: row.essay_edited_at ? seoulIso(row.essay_edited_at) : null, maxChars: maxCharsOf(row.cost_load_tier) },
    audio, costEstimateUsd: row.cost_estimate_micros / 1e6, costActualUsd: row.cost_actual_micros !== null ? row.cost_actual_micros / 1e6 : null, costLoadTier: row.cost_load_tier,
    state: row.state, revision: row.revision, approvedAt: row.approved_at ? seoulIso(row.approved_at) : null, createdAt: seoulIso(row.created_at), updatedAt: seoulIso(row.updated_at),
  };
}

/** The issue drawn, and given to its page where it has one (set_page_data's path, as the person's own write). */
export async function projectIssue(env: { DB: D1Database; R2?: R2Bucket; APP_ORIGIN?: string }, issueId: string): Promise<DailyIssue | null> {
  const row = await issueRow(env.DB, issueId);
  if (!row) return null;
  const data = await issueData(env.DB, env.R2, row);
  if (row.page_id && env.R2) await patchData({ ...env, R2: env.R2 }, row.person_id, row.page_id, data, 'worker');
  return data;
}
