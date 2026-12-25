/*
 * Every change the admin makes. Each act validates its input, performs the same change the app's code does (report
 * decisions, appeals, starters, knobs: src/page/report.ts, src/page/remix.ts, src/admin/settings.ts; Lounge, Trash
 * and pins: src/page/bundle.ts, src/page/trash.ts, src/page/maker.ts) and writes one audit_log row (who, role, what,
 * before, after, place). The route has already checked the Access JWT, the email whitelist and x-tiffin: 1.
 */
import { adminEmailsOf } from './auth.js';
import { setKnob } from './data.js';

export const REASONS = ['phishing', 'harm', 'illegal', 'hate', 'sexual', 'child', 'copyright', 'other'];
export const PINS = 3;
const PAGE_ID = /^[A-Za-z0-9_.-]{1,80}$/;
const SHA = /^[0-9a-f]{16,128}$/i;

const ok = (body) => ({ status: 200, body });
const fail = (status, error) => ({ status, body: { error } });

const text = (v) => (v === undefined || v === null ? null : JSON.stringify(v).slice(0, 2000));

/** Writes one audit row; a failure to write is logged and never undoes what was done (src/admin/audit.ts). */
export async function audit(db, e, now = Date.now()) {
  await db.prepare('INSERT INTO audit_log (at, actor, role, action, target, before, after, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, String(e.actor).slice(0, 200), e.role ?? null, String(e.action).slice(0, 80), e.target != null ? String(e.target).slice(0, 200) : null, text(e.before), text(e.after), e.place ?? '')
    .run()
    .catch((err) => console.log(JSON.stringify({ level: 'error', event: 'audit.failed', action: e.action, message: err instanceof Error ? err.message : String(err) })));
}

async function pageOf(db, id) {
  if (typeof id !== 'string' || !PAGE_ID.test(id)) return null;
  return db.prepare('SELECT id, title, made_by, track_id, lounge_at, hidden_at, disabled_at, deleted_at, deleted_by, pinned_at, place FROM pages WHERE id = ?').bind(id).first();
}

async function lastDecision(db, id) {
  return db.prepare('SELECT page_id, at, decision, reason, by, appeal_note, appeal_at, appeal_state FROM page_decisions WHERE page_id = ? ORDER BY at DESC LIMIT 1').bind(id).first();
}

/**
 * Applies one admin act. Body: { act, ... }. Returns { status, body }.
 * `now` and `actor` are passed in: the route has them.
 */
export async function applyAct(env, actor, b, now = Date.now()) {
  const db = env.DB;
  if (!db) return fail(503, 'NO_DB');
  if (!b || typeof b !== 'object' || typeof b.act !== 'string') return fail(400, 'BAD_ACT');
  const act = b.act;
  const placeOf = (p) => (p && typeof p.place === 'string' ? p.place : env.PLACE ?? '');

  // Let someone into the twins, or not (app-shell/src/account/auth.ts letsIn). Only an address that asked.
  if (act === 'invite') {
    const email = String(b.email ?? '').trim().toLowerCase();
    if (typeof b.on !== 'boolean') return fail(400, 'BAD_OUTCOME');
    const was = await db.prepare('SELECT state FROM invites WHERE email = ?').bind(email).first();
    if (!was) return fail(404, 'NOT_FOUND');
    const state = b.on ? 'approved' : 'rejected';
    await db.prepare('UPDATE invites SET state = ?, decided_at = ?, decided_by = ? WHERE email = ?').bind(state, now, actor, email).run();
    // Taken back: the sign-ins and the AI apps that approval opened end with it.
    if (was.state === 'approved' && !b.on) {
      await db.batch([
        db.prepare('DELETE FROM sessions WHERE person_id IN (SELECT id FROM people WHERE email = ?)').bind(email),
        db.prepare('DELETE FROM app_tokens WHERE person_id IN (SELECT id FROM people WHERE email = ?)').bind(email),
      ]);
    }
    await audit(db, { actor, role: 'owner_ops', action: 'admin.invite', target: email, before: { state: was.state }, after: { state }, place: env.PLACE ?? '' }, now);
    return ok({ ok: true });
  }

  if (act === 'decide') {
    const id = String(b.page ?? '');
    const decision = b.decision;
    const why = String(b.reason ?? '');
    if (!PAGE_ID.test(id) || (decision !== 'keep' && decision !== 'disable')) return fail(400, 'BAD_DECISION');
    if (decision === 'disable' && !REASONS.includes(why)) return fail(400, 'BAD_REASON');
    if (decision === 'disable' && !id.startsWith('pg_')) return fail(400, 'NOT_AN_UPLOAD');
    const p = await pageOf(db, id);
    if (decision === 'disable' && !p) return fail(404, 'NOT_FOUND');
    await db.prepare('INSERT INTO page_decisions (page_id, at, decision, reason, by) VALUES (?, ?, ?, ?, ?)')
      .bind(id, now, decision, decision === 'keep' ? 'kept' : why, actor).run();
    if (decision === 'disable') await db.prepare('UPDATE pages SET disabled_at = ? WHERE id = ? AND disabled_at IS NULL').bind(now, id).run();
    await audit(db, { actor, role: 'moderator', action: 'admin.decide', target: id, before: { disabled_at: p?.disabled_at ?? null }, after: { decision, reason: decision === 'keep' ? 'kept' : why }, place: placeOf(p) }, now);
    return ok({ ok: true });
  }

  if (act === 'appeal') {
    const id = String(b.page ?? '');
    const outcome = b.outcome;
    if (!PAGE_ID.test(id)) return fail(400, 'BAD_PAGE');
    if (outcome !== 'restore' && outcome !== 'uphold') return fail(400, 'BAD_OUTCOME');
    const d = await lastDecision(db, id);
    if (!d || d.appeal_state !== 'waiting') return fail(400, 'NO_APPEAL');
    const admins = adminEmailsOf(env).length;
    if (admins > 1 && d.by === actor) return fail(409, 'SAME_REVIEWER');
    await db.prepare('UPDATE page_decisions SET appeal_state = ?, appeal_by = ?, appeal_decided_at = ? WHERE page_id = ? AND at = ?')
      .bind(outcome === 'restore' ? 'restored' : 'upheld', actor, now, id, d.at).run();
    if (outcome === 'restore') await db.prepare('UPDATE pages SET disabled_at = NULL WHERE id = ?').bind(id).run();
    const p = await pageOf(db, id);
    await audit(db, { actor, role: 'moderator', action: 'admin.appeal', target: id, before: { appeal_state: 'waiting', taken_down_by: d.by, reason: d.reason }, after: { outcome }, place: placeOf(p) }, now);
    return ok({ ok: true });
  }

  if (act === 'upload') {
    const sha = String(b.sha ?? '');
    const person = String(b.person ?? '');
    const outcome = b.outcome;
    if (outcome !== 'allow' && outcome !== 'uphold') return fail(400, 'BAD_OUTCOME');
    if (!SHA.test(sha) || !PAGE_ID.test(person)) return fail(400, 'BAD_INPUT');
    const done = await db.prepare("UPDATE upload_appeals SET state = ?, decided_by = ?, decided_at = ? WHERE sha = ? AND person_id = ? AND state = 'waiting' RETURNING sha")
      .bind(outcome === 'allow' ? 'allowed' : 'upheld', actor, now, sha, person).first();
    if (!done) return fail(404, 'NO_APPEAL');
    await audit(db, { actor, role: 'moderator', action: 'admin.upload', target: sha, before: { state: 'waiting', person }, after: { outcome }, place: env.PLACE ?? '' }, now);
    return ok({ ok: true });
  }

  if (act === 'starter') {
    const id = String(b.page ?? '');
    const p = await pageOf(db, id);
    if (!p) return fail(404, 'NOT_FOUND');
    const on = b.on !== false;
    const rank = Number.isFinite(Number(b.rank)) ? Math.max(0, Math.min(999, Math.round(Number(b.rank)))) : 0;
    const before = await db.prepare('SELECT rank FROM starter_pages WHERE page_id = ?').bind(id).first();
    if (!on) await db.prepare('DELETE FROM starter_pages WHERE page_id = ?').bind(id).run();
    else await db.prepare('INSERT INTO starter_pages (page_id, rank, at) VALUES (?, ?, ?) ON CONFLICT (page_id) DO UPDATE SET rank = excluded.rank').bind(id, rank, now).run();
    await audit(db, { actor, role: 'owner_ops', action: 'admin.starter', target: id, before: { starter: before ? before.rank : null }, after: { starter: on ? rank : null }, place: placeOf(p) }, now);
    return ok({ ok: true });
  }

  if (act === 'knob') {
    const out = await setKnob(db, b.key, b.value, actor, now, env.PLACE ?? '');
    if ('error' in out) return fail(400, out.error);
    await audit(db, { actor, role: 'owner_ops', action: 'admin.knob', target: String(b.key ?? ''), before: out.before, after: out.after, place: env.PLACE ?? '' }, now);
    return ok(out);
  }

  // A person opened a page no browser of tiffin's could play, on their phone. The app acts on their word (app-shell/src/page/checks.ts checkPage).
  if (act === 'look') {
    const id = String(b.page ?? ''), says = b.says;
    if (!['plays', 'fails', 'again'].includes(says)) return fail(400, 'BAD_OUTCOME');
    const p = await pageOf(db, id);
    if (!p) return fail(404, 'NOT_FOUND');
    // Changed since it was listed, it is another page than the one they saw.
    const done = await db.prepare("UPDATE page_checks SET state = 'waiting', next_at = ?1, tries = CASE WHEN ?2 IS NULL THEN 0 ELSE tries END, eye = ?2, view = NULL WHERE page_id = ?3 AND at = ?4 AND state = 'stuck' RETURNING page_id")
      .bind(now, says === 'again' ? null : says, id, Number(b.at)).first();
    if (!done) return fail(409, 'CHANGED');
    await env.LOOKS?.send({ look: id }).catch(() => undefined);
    await audit(db, { actor, role: 'moderator', action: 'admin.look', target: id, before: { state: 'stuck' }, after: { says }, place: placeOf(p) }, now);
    return ok({ ok: true });
  }

  if (act === 'lounge') {
    const id = String(b.page ?? '');
    const p = await pageOf(db, id);
    if (!p) return fail(404, 'NOT_FOUND');
    const on = b.on === true;
    if (on) {
      if (p.disabled_at != null || p.deleted_at != null) return fail(409, 'PAGE_UNAVAILABLE');
      await db.prepare('UPDATE pages SET lounge_at = COALESCE(lounge_at, ?) WHERE id = ?').bind(now, id).run();
    } else {
      await db.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').bind(id).run();
    }
    await audit(db, { actor, role: 'owner_ops', action: on ? 'admin.lounge_up' : 'admin.lounge_down', target: id, before: { lounge_at: p.lounge_at }, after: { lounge_at: on ? (p.lounge_at ?? now) : null }, place: placeOf(p) }, now);
    return ok({ ok: true });
  }

  if (act === 'trash') {
    const id = String(b.page ?? '');
    const p = await pageOf(db, id);
    if (!p) return fail(404, 'NOT_FOUND');
    const on = b.on === true;
    if (on) {
      if (p.deleted_at != null) return fail(409, 'ALREADY_TRASHED');
      await db.batch([
        db.prepare('UPDATE pages SET deleted_at = ?, deleted_by = ? WHERE id = ? AND deleted_at IS NULL').bind(now, 'admin:' + actor, id),
        // A take whose first page went stands on the next take (never on itself), as src/page/trash.ts does.
        db.prepare('UPDATE pages SET take_of = (SELECT id FROM pages q WHERE q.take_of = ?1 AND q.deleted_at IS NULL AND q.id != pages.id ORDER BY q.made_at, q.rowid LIMIT 1) WHERE take_of = ?1').bind(id),
      ]);
      await audit(db, { actor, role: 'owner_ops', action: 'admin.trash', target: id, before: { deleted_at: null }, after: { deleted_at: now, deleted_by: 'admin:' + actor }, place: placeOf(p) }, now);
    } else {
      if (p.deleted_at == null) return fail(409, 'NOT_IN_TRASH');
      await db.batch([
        db.prepare('UPDATE pages SET deleted_at = NULL, deleted_by = NULL WHERE id = ?').bind(id),
        db.prepare('UPDATE pages SET take_of = NULL WHERE id = ? AND take_of IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pages q WHERE q.id = pages.take_of AND q.deleted_at IS NULL)').bind(id),
      ]);
      await audit(db, { actor, role: 'owner_ops', action: 'admin.untrash', target: id, before: { deleted_at: p.deleted_at }, after: { deleted_at: null }, place: placeOf(p) }, now);
    }
    return ok({ ok: true });
  }

  if (act === 'pin') {
    const id = String(b.page ?? '');
    const p = await pageOf(db, id);
    if (!p) return fail(404, 'NOT_FOUND');
    const on = b.on === true;
    if (on) {
      if (p.lounge_at == null || p.hidden_at != null || p.disabled_at != null || p.deleted_at != null) return fail(409, 'NOT_IN_LOUNGE');
      if (!p.made_by) return fail(409, 'NO_MAKER');
      // Latest pin leads; past PINS the oldest pin of that maker goes (src/page/maker.ts pinOf).
      await db.batch([
        db.prepare('UPDATE pages SET pinned_at = MAX(?, COALESCE((SELECT MAX(pinned_at) FROM pages WHERE made_by = ?), 0) + 1) WHERE id = ?').bind(now, p.made_by, id),
        db.prepare('UPDATE pages SET pinned_at = NULL WHERE made_by = ? AND pinned_at IS NOT NULL AND id NOT IN (SELECT id FROM pages WHERE made_by = ? AND pinned_at IS NOT NULL ORDER BY pinned_at DESC LIMIT ' + PINS + ')').bind(p.made_by, p.made_by),
      ]);
      await audit(db, { actor, role: 'owner_ops', action: 'admin.pin', target: id, before: { pinned_at: p.pinned_at }, after: { pinned_at: now }, place: placeOf(p) }, now);
    } else {
      await db.prepare('UPDATE pages SET pinned_at = NULL WHERE id = ?').bind(id).run();
      await audit(db, { actor, role: 'owner_ops', action: 'admin.unpin', target: id, before: { pinned_at: p.pinned_at }, after: { pinned_at: null }, place: placeOf(p) }, now);
    }
    return ok({ ok: true });
  }

  return fail(400, 'BAD_ACT');
}
