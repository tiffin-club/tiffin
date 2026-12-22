import { MARKUP } from '../page/bundle.js';
import { seoulIso } from './day.js';
import { ESSAY_MAX, MARK } from './decide.js';
import { issueData, issueRow, projectIssue, type DailyIssue, type IssueFull } from './project.js';
import type { Category } from './types.js';
import {
  audioKey, audioShaOf, chars, costLoadOf, estimateMicros, maxCharsOf, microsPerChar, monthMicros, spend, spentOf, spokenOf, trimEssay,
  TTS_MODEL, voiceIdOf, voiceMakerOf, type Tier, type VoiceEnv,
} from './voice.js';

/*
 * What the person does to an issue (spec §3-4-2): correct a category, edit the essay, approve, speak again, reopen, drop
 * an item. Each command names the revision it was made on and an id of its own: a stale one is refused with the issue as it
 * is, one sent twice is answered once, and a refused one writes nothing. Approving is the only way to the voice.
 */
export type Op = 'triage.set' | 'essay.save' | 'issue.approve' | 'tts.regenerate' | 'issue.reopen' | 'noise.mark';
export interface CommandEnv extends VoiceEnv { DB?: D1Database; R2?: R2Bucket; APP_ORIGIN?: string }
export type Answer = { status: number; body: Record<string, unknown>; later?: Promise<void> };

const WHERE: Record<Op, readonly string[]> = {
  'triage.set': ['drafted', 'awaiting_approval', 'ready', 'failed'],
  'essay.save': ['drafted', 'awaiting_approval', 'ready', 'failed'],
  'issue.approve': ['awaiting_approval', 'failed'],
  'tts.regenerate': ['ready', 'failed', 'approved'],
  'issue.reopen': ['ready', 'approved', 'failed'],
  'noise.mark': ['drafted', 'awaiting_approval'],
};
const INTENT_OF: Record<Category, string> = { A: 'lead', B: 'support', C: 'archive' };

/** The month's tier for this person, as approving would find it. */
export async function tierOf(env: CommandEnv, person: string, now = Date.now()): Promise<Tier> {
  if (!env.ELEVENLABS_API_KEY?.trim() || !env.DB) return 'off';
  return costLoadOf(monthMicros(env), (await spentOf(env.DB, person, now)).month);
}

/** Marks in the essay that point at no sourced item (D8, against the issue as it stands). */
async function unsourced(db: D1Database, issueId: string, text: string): Promise<number[]> {
  const ok = new Set((await db.prepare(`SELECT i.number FROM squirrel_items i JOIN squirrel_decisions d ON d.issue_id = i.issue_id AND d.item_id = i.id WHERE i.issue_id = ? AND d.intent != 'noise' AND d.source_refs != '[]'`).bind(issueId).all<{ number: number }>()).results.map((r) => r.number));
  return [...text.matchAll(MARK)].map((m) => Number(m[1])).filter((n) => !ok.has(n));
}

export async function command(env: CommandEnv, person: string, issueId: string, raw: unknown, now = Date.now(), get: typeof fetch = fetch): Promise<Answer> {
  const db = env.DB!;
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const op = b.op as Op, cid = typeof b.cid === 'string' && b.cid.length <= 64 ? b.cid : '';
  const row = await issueRow(db, issueId);
  if (!row || row.person_id !== person) return { status: 404, body: { ok: false, error: 'NOT_FOUND' } };
  const issue = async (r: IssueFull = row): Promise<DailyIssue> => issueData(db, env.R2, r);
  if (!(op in WHERE) || !cid) return { status: 400, body: { ok: false, error: 'BAD_COMMAND' } };
  // Sent twice: the first answer stands, with the issue as it is now.
  if (await db.prepare('SELECT 1 FROM squirrel_events WHERE issue_id = ? AND idem = ?').bind(issueId, cid).first()) return { status: 200, body: { ok: true, replay: true, rev: row.revision, issue: await issue() } };
  if (b.rev !== row.revision) return { status: 409, body: { ok: false, error: 'STALE', rev: row.revision, issue: await issue() } };
  if (!WHERE[op].includes(row.state)) return { status: 409, body: { ok: false, error: 'WRONG_STATE', rev: row.revision, issue: await issue() } };
  const refuse = (status: number, error: string, more: Record<string, unknown> = {}): Answer => ({ status, body: { ok: false, error, rev: row.revision, ...more } });
  const next = row.revision + 1;
  const bump = (sets: string, ...vals: (string | number | null)[]) => db.prepare(`UPDATE squirrel_issues SET ${sets}${sets ? ', ' : ''}revision = ?, updated_at = ? WHERE id = ? AND revision = ?`).bind(...vals, next, now, issueId, row.revision);
  const event = (payload: Record<string, unknown>) => db.prepare(`INSERT INTO squirrel_events (issue_id, person_id, op, actor, payload, idem, at) VALUES (?, ?, ?, 'person', ?, ?, ?)`).bind(issueId, person, op, JSON.stringify(payload), cid, now);
  const done = async (extra: Record<string, unknown> = {}, later?: Promise<void>): Promise<Answer> => {
    const data = await projectIssue({ DB: db, R2: env.R2, APP_ORIGIN: env.APP_ORIGIN }, issueId);
    return { status: 200, body: { ok: true, rev: data!.revision, state: data!.state, ...extra, issue: data }, ...(later ? { later } : {}) };
  };

  if (op === 'triage.set' || op === 'noise.mark') {
    const item = await db.prepare('SELECT id, kind, number, captured_at, caption FROM squirrel_items WHERE id = ? AND issue_id = ?').bind(String(b.itemId ?? ''), issueId).first<{ id: string; kind: string; number: number; captured_at: number; caption: string | null }>();
    if (!item) return refuse(404, 'NOT_FOUND');
    const was = await db.prepare('SELECT category, intent, source_refs FROM squirrel_decisions WHERE issue_id = ? AND item_id = ?').bind(issueId, item.id).first<{ category: string | null; intent: string; source_refs: string }>();
    if (op === 'noise.mark') {
      await db.batch([
        db.prepare(`INSERT INTO squirrel_decisions (issue_id, item_id, intent, category, reason, decided_by, decided_at, corrected_from) VALUES (?, ?, 'noise', NULL, 'Dropped by the person.', 'human', ?, ?)
          ON CONFLICT (issue_id, item_id) DO UPDATE SET intent = 'noise', category = NULL, decided_by = 'human', decided_at = excluded.decided_at, corrected_from = excluded.corrected_from`).bind(issueId, item.id, now, was?.category ?? null),
        db.prepare(`UPDATE squirrel_items SET status = 'skipped' WHERE id = ?`).bind(item.id), bump(''), event({ itemId: item.id, from: was?.category ?? null }),
      ]);
      return done();
    }
    const to = b.category as Category;
    if (!['A', 'B', 'C'].includes(to)) return refuse(422, 'BAD_CATEGORY');
    // A correction keeps the agent's sources; the person sorting an item no agent decided rests it on the item itself.
    const self = JSON.stringify([{ kind: item.kind, itemId: item.id, number: item.number, label: `${item.kind} #${String(item.number).padStart(2, '0')}`, at: seoulIso(item.captured_at) }]);
    await db.batch([
      db.prepare(`INSERT INTO squirrel_decisions (issue_id, item_id, intent, category, reason, confidence, insight, source_refs, decided_by, decided_at, corrected_from) VALUES (?, ?, ?, ?, 'Sorted by the person.', 1, ?, ?, 'human', ?, NULL)
        ON CONFLICT (issue_id, item_id) DO UPDATE SET category = excluded.category, intent = excluded.intent, decided_by = 'human', decided_at = excluded.decided_at, corrected_from = squirrel_decisions.category,
          source_refs = CASE WHEN squirrel_decisions.source_refs = '[]' THEN excluded.source_refs ELSE squirrel_decisions.source_refs END`)
        .bind(issueId, item.id, INTENT_OF[to], to, item.kind === 'photo' ? item.caption?.trim() || 'Untitled photo' : null, self, now),
      db.prepare(`UPDATE squirrel_items SET status = 'in_issue' WHERE id = ?`).bind(item.id), bump(''), event({ itemId: item.id, from: was?.category ?? null, to }),
    ]);
    return done();
  }
  if (op === 'issue.reopen') {
    await db.batch([bump(`state = 'awaiting_approval', error = NULL`), event({ from: row.state })]);
    return done();
  }

  // The essay ops: text is the essay as the person has it now.
  const text = typeof b.text === 'string' ? b.text.trim() : (row.essay_edited ?? row.essay_draft);
  if (!text || chars(text) > ESSAY_MAX) return refuse(422, 'BAD_ESSAY');
  const missing = await unsourced(db, issueId, text);
  if (missing.length) return refuse(422, 'UNSOURCED_CLAIM', { numbers: missing });
  const edited = text !== row.essay_draft ? text : null, tier = await tierOf(env, person, now);
  const estimate = estimateMicros(spokenOf(text), microsPerChar(env));
  if (op === 'essay.save') {
    // Where no agent drafted, the person's own essay is the draft, and the issue waits for their approval.
    const own = row.state === 'drafted', title = typeof b.title === 'string' ? b.title.trim() : '';
    if (title.length > 80 || MARKUP.test(title)) return refuse(422, 'BAD_TITLE');
    await db.batch([own
      ? bump(`state = 'awaiting_approval', essay_draft = ?, essay_edited = NULL, title = ?, cost_estimate_micros = ?, cost_load_tier = ?`, text, title || row.title || `Issue ${row.number}`, estimate, tier)
      : bump(`essay_edited = ?, essay_edited_at = ?, cost_estimate_micros = ?, cost_load_tier = ?${title ? ', title = ?' : ''}`, edited, edited ? now : null, estimate, tier, ...(title ? [title] : [])), event({ chars: chars(text), own })]);
    return done();
  }

  // Approve or speak again: the gates on money come before any call.
  if (op === 'issue.approve') {
    const undecided = (await db.prepare(`SELECT COUNT(*) AS n FROM squirrel_items i LEFT JOIN squirrel_decisions d ON d.issue_id = i.issue_id AND d.item_id = i.id WHERE i.issue_id = ? AND (d.item_id IS NULL OR (d.intent != 'noise' AND d.source_refs = '[]'))`).bind(issueId).first<{ n: number }>())!.n;
    if (undecided) return refuse(422, 'UNSOURCED_CLAIM', { undecided });
  }
  if (tier === 'off') return refuse(402, 'BUDGET_OFF', { tier });
  let spoken = spokenOf(text), trimmed: number | null = null;
  const most = maxCharsOf(tier);
  if (chars(spoken) > most) {
    if (b.trim !== true) return refuse(422, 'OVER_LENGTH', { tier, maxChars: most, chars: chars(spoken) });
    const t = trimEssay(spoken, most); spoken = t.text; trimmed = t.sentences;
  }
  const spent = await spentOf(db, person, now);
  if (spent.today >= (Number(env.TTS_DAY_MAX ?? 12) || 12) || spent.all >= monthMicros(env) * 2) return refuse(429, 'TTS_LIMIT');
  const voiceId = await voiceIdOf(env, get);
  if (!voiceId) return refuse(402, 'BUDGET_OFF', { tier: 'off', why: 'NO_VOICE' });
  const sha = await audioShaOf(spoken, voiceId);
  if (op === 'tts.regenerate' && row.state === 'ready' && row.audio_sha === sha) return refuse(409, 'ALREADY');
  const key = audioKey(person, issueId, sha), from = edited ? 'edited' : 'draft';
  const essayAfter = trimmed !== null ? spoken : edited;
  // The same words in the same voice were spoken before: ready at once, for nothing.
  if (env.R2 && (await env.R2.head(key))) {
    await db.batch([
      bump(`state = 'ready', essay_edited = ?, essay_edited_at = COALESCE(?, essay_edited_at), approved_at = COALESCE(approved_at, ?), audio_sha = ?, audio_key = ?, audio_spoken_from = ?, voice_id = ?, tts_model = ?, cost_estimate_micros = ?, cost_actual_micros = COALESCE(cost_actual_micros, 0), cost_load_tier = ?, error = NULL`,
        essayAfter, essayAfter ? now : null, now, sha, key, from, voiceId, TTS_MODEL, estimate, tier),
      event({ sha16: sha.slice(0, 16), cached: true, ...(trimmed !== null ? { trimmed } : {}) }),
    ]);
    return done({ cached: true });
  }
  await db.batch([
    bump(`state = 'generating', essay_edited = ?, essay_edited_at = COALESCE(?, essay_edited_at), approved_at = COALESCE(approved_at, ?), audio_sha = ?, audio_spoken_from = ?, voice_id = ?, tts_model = ?, cost_estimate_micros = ?, cost_load_tier = ?, error = NULL`,
      essayAfter, essayAfter ? now : null, now, sha, from, voiceId, TTS_MODEL, estimate, tier),
    event({ sha16: sha.slice(0, 16), ...(trimmed !== null ? { trimmed } : {}) }),
  ]);
  return done({}, makeVoice(env, issueId, sha, get));
}

/**
 * The one place the voice is made: for an issue approved and generating with these words, never otherwise. A failure
 * leaves the issue failed with its code, and the essay stays readable as text.
 */
export async function makeVoice(env: CommandEnv, issueId: string, sha: string, get: typeof fetch = fetch): Promise<void> {
  const db = env.DB!, row = await issueRow(db, issueId);
  if (!row || row.approved_at === null || row.state !== 'generating' || row.audio_sha !== sha || !row.voice_id || !env.R2) return;
  const maker = voiceMakerOf(env, get), started = Date.now();
  const text = spokenOf(row.essay_edited ?? row.essay_draft);
  const said = maker ? await maker({ text, voiceId: row.voice_id, model: TTS_MODEL, lang: row.essay_lang }) : { error: 'VOICE_AUTH' as const };
  const ms = Date.now() - started, ev = (op: string, payload: Record<string, unknown>) => db.prepare(`INSERT INTO squirrel_events (issue_id, person_id, op, actor, payload, at) VALUES (?, ?, ?, 'worker', ?, ?)`).bind(issueId, row.person_id, op, JSON.stringify(payload), Date.now());
  if ('error' in said) {
    // The provider's own reason rides beside the code (VOICE_AUTH · missing_permissions), so the owner knows what to change on the key.
    const why = 'why' in said && said.why ? said.why : null, shown = why ? `${said.error} · ${why}` : said.error;
    await db.batch([db.prepare(`UPDATE squirrel_issues SET state = 'failed', error = ?, updated_at = ? WHERE id = ? AND audio_sha = ? AND state = 'generating'`).bind(shown, Date.now(), issueId, sha), ev('tts.failed', { sha16: sha.slice(0, 16), error: said.error, ...(why ? { why } : {}), ms })]);
    console.error(JSON.stringify({ level: 'warn', event: 'squirrel.tts_failed', issue: issueId, error: said.error, why, ms }));
  } else {
    const key = audioKey(row.person_id, issueId, sha), cost = estimateMicros(text, microsPerChar(env));
    // 128 kbps mp3: its length in ms from its bytes.
    const audioMs = Math.round((said.mp3.length * 8) / 128);
    await env.R2.put(key, said.mp3, { httpMetadata: { contentType: 'audio/mpeg' } });
    await spend(db, row.person_id, cost);
    await db.batch([
      db.prepare(`UPDATE squirrel_issues SET state = 'ready', audio_key = ?, audio_ms = ?, cost_actual_micros = COALESCE(cost_actual_micros, 0) + ?, error = NULL, updated_at = ? WHERE id = ? AND audio_sha = ?`).bind(key, audioMs, cost, Date.now(), issueId, sha),
      ev('tts.ready', { sha16: sha.slice(0, 16), ms, bytes: said.mp3.length, audioMs, costMicros: cost }),
    ]);
    console.log(JSON.stringify({ level: 'info', event: 'squirrel.tts', issue: issueId, chars: chars(text), ms, bytes: said.mp3.length, cost_micros: cost, chars_source: row.essay_edited ? 'edited' : 'draft' }));
  }
  await projectIssue({ DB: db, R2: env.R2, APP_ORIGIN: env.APP_ORIGIN }, issueId);
}
