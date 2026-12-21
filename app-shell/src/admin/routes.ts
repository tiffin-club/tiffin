import { personOf } from '../account/auth.js';
import { beatOf } from '../beat/beat.js';
import { meterOf } from '../make/meter.js';
import { setStarter } from '../page/remix.js';
import { knobsOf, rolesOf, setKnob, type Role, type SettingsEnv } from './settings.js';
import { audit } from './audit.js';
import { answerAppeal, answerUploadAppeal, appealsOf, decide, queueOf, uploadAppealsOf } from '../page/report.js';
import { appealKey } from '../page/appeal.js';

/*
 * /admin, the owner's run-time panel (#567 v1): the knobs of src/admin/settings.ts and the house's C-Side day, read and
 * set with no deploy. Anyone who is not an admin is answered 404, the page and the API alike. Next: Sculta / tiffin-3d-mcp.
 */
export interface AdminEnv extends SettingsEnv { R2?: R2Bucket; CSIDE?: Fetcher; CSIDE_DAY_SECONDS?: string; RELEASE?: string }

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const NOT_HERE = (): Response => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
const CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>tiffin admin</title>
<style>
:root{color-scheme:dark;--bg:#0f0f10;--fg:#ecebe8;--dim:#8d8a85;--line:#26262a;--on:#e9e2d0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.4 system-ui,-apple-system,sans-serif;padding:max(16px,env(safe-area-inset-top)) 16px 32px}
h1{font-size:17px;font-weight:600;margin:4px 0 16px}h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim);font-weight:600;margin:24px 0 6px}
.k{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.k label{min-width:0}.k small{grid-column:1/-1;color:var(--dim);font-size:12px}
select,input{font:inherit;color:var(--fg);background:#1a1a1d;border:1px solid var(--line);border-radius:10px;min-height:44px;padding:0 12px;touch-action:manipulation}
input{width:110px;text-align:right}.k[data-off]{opacity:.45}.k[data-saved] select,.k[data-saved] input{border-color:var(--on)}
button{font:inherit;color:var(--dim);background:none;border:0;min-height:44px;min-width:44px;touch-action:manipulation}
.meter{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px}.meter div{background:#17171a;border-radius:12px;padding:10px}.meter b{display:block;font-size:20px;font-variant-numeric:tabular-nums}.meter span{color:var(--dim);font-size:12px}
.q{display:grid;gap:4px;padding:12px 0;border-bottom:1px solid var(--line)}.q small{color:var(--dim);font-size:12px}.q[data-child]{border-bottom-color:#a33}.q blockquote{margin:0;padding:6px 10px;background:#17171a;border-radius:8px;font-size:13px}.q pre{margin:0;max-height:160px;overflow:auto;background:#17171a;border-radius:8px;padding:8px;font-size:11px;white-space:pre-wrap;word-break:break-all}.acts{display:flex;gap:8px;align-items:center}.acts button{color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:0 14px}.say{color:#e88;font-size:13px;min-height:1em;margin:0}
.bar{height:4px;background:var(--line);border-radius:2px;margin:10px 0 4px;overflow:hidden}.bar i{display:block;height:100%;background:var(--on);transform-origin:left}
</style></head><body><h1>tiffin admin</h1><main id="m"></main><script src="/admin/app.js"></script></body></html>`;

const APP = `(() => {
  const m = document.getElementById('m');
  const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) v === true ? e.setAttribute(n, '') : v != null && v !== false && e.setAttribute(n, v); e.append(...k); return e; };
  const send = (key, value) => fetch('/api/admin', { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify({ key, value }) }).then((r) => r.ok);
  const when = (t) => t ? new Date(t).toISOString().slice(5, 16).replace('T', ' ') : '';
  async function draw() {
    const r = await fetch('/api/admin', { headers: { 'x-tiffin': '1' } });
    if (!r.ok) { m.replaceChildren(el('p', {}, 'Not here.')); return; }
    const d = await r.json();
    const parts = [];
    if (d.cside) {
      const c = d.cside;
      parts.push(el('h2', {}, 'C-Side today'), el('div', { class: 'bar' }, el('i', { style: 'transform:scaleX(' + Math.min(1, c.used / Math.max(1, c.perDay)) + ')' })),
        el('div', { class: 'meter' }, ...[['used', c.used + ' s'], ['of', c.perDay + ' s'], ...Object.entries(c.by || {}).map(([k, v]) => [k, v + ' s'])].map(([k, v]) => el('div', {}, el('b', {}, v), el('span', {}, k)))),
        ...(c.limited && c.limited.length ? [el('p', {}, 'Stopped: ' + c.limited.join(', '))] : []));
    }
    for (const g of ['model', 'motion', 'limits']) {
      parts.push(el('h2', {}, g));
      for (const k of d.knobs.filter((x) => x.group === g)) {
        const id = 'k-' + k.key;
        const input = k.kind === 'choice'
          ? el('select', { id }, ...k.choices.map((c) => el('option', { value: c, selected: c === k.value }, c)))
          : el('input', { id, type: 'number', inputmode: 'numeric', min: k.min, max: k.max, value: k.value });
        const row = el('div', { class: 'k', 'data-off': k.applies === false }, el('label', { for: id }, k.label), input,
          el('small', {}, k.from + (k.setAt ? ' · ' + when(k.setAt) : '') + (k.from === 'panel' ? ' ' : '')));
        if (k.from === 'panel') row.lastChild.append(el('button', { type: 'button', 'aria-label': 'Back to ' + k.dflt, 'data-back': '' }, '↺'));
        input.addEventListener('change', async () => { if (await send(k.key, k.kind === 'int' ? Number(input.value) : input.value)) { row.setAttribute('data-saved', ''); draw(); } else input.value = k.value; });
        row.querySelector('[data-back]')?.addEventListener('click', async () => { if (await send(k.key, null)) draw(); });
        parts.push(row);
      }
    }
    if (d.beat) parts.push(el('h2', {}, 'beat'), el('p', { style: 'color:var(--dim);font-size:12px' }, (d.beat.ok ? 'ok' : d.beat.code) + (d.beat.at ? ' · ' + when(d.beat.at) : '')));
    // Review: reported pages, take-down appeals, appeals of refused uploads (src/page/report.ts). An act redraws the list.
    const act = (body) => fetch('/api/admin', { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => { if (!r.ok) { const e = await r.json().catch(() => ({})); alertLine.textContent = e.error || 'Not done'; } else { alertLine.textContent = ''; draw(); } });
    const alertLine = el('p', { class: 'say', role: 'status' });
    const rv = d.review || { queue: [], appeals: [], uploads: [] };
    parts.push(el('h2', {}, 'Reports ' + rv.queue.length), alertLine);
    for (const q of rv.queue) {
      const why = el('select', { 'aria-label': 'Reason' }, ...Object.keys(q.reasons).concat(['other']).filter((x, i, a) => a.indexOf(x) === i).map((r) => el('option', { value: r }, r)));
      parts.push(el('div', { class: 'q', 'data-held': q.held, 'data-child': !!q.reasons.child },
        el('b', {}, q.title || q.page), el('small', {}, q.page + (q.up ? '' : ' · down') + (q.held ? ' · held from the Lounge' : '')),
        el('small', {}, Object.entries(q.reasons).map(([k, v]) => k + ' ' + v).join(' · ')),
        ...q.notes.map((n) => el('blockquote', {}, n)),
        el('div', { class: 'acts' }, el('button', { type: 'button', 'data-keep': '' }, 'Keep'), why, el('button', { type: 'button', 'data-down': '' }, 'Take down'))));
      const row = parts[parts.length - 1];
      row.querySelector('[data-keep]').addEventListener('click', () => act({ act: 'decide', page: q.page, decision: 'keep' }));
      row.querySelector('[data-down]').addEventListener('click', () => act({ act: 'decide', page: q.page, decision: 'disable', reason: why.value }));
    }
    parts.push(el('h2', {}, 'Appeals ' + rv.appeals.length));
    for (const a of rv.appeals) {
      const row = el('div', { class: 'q' }, el('b', {}, a.title || a.page), el('small', {}, a.page + ' · taken down for ' + a.reason + ' by ' + a.by), el('blockquote', {}, a.note),
        el('div', { class: 'acts' }, el('button', { type: 'button', 'data-back': '' }, 'Restore'), el('button', { type: 'button', 'data-keep': '' }, 'Uphold')));
      row.querySelector('[data-back]').addEventListener('click', () => act({ act: 'appeal', page: a.page, outcome: 'restore' }));
      row.querySelector('[data-keep]').addEventListener('click', () => act({ act: 'appeal', page: a.page, outcome: 'uphold' }));
      parts.push(row);
    }
    parts.push(el('h2', {}, 'Refused uploads appealed ' + rv.uploads.length));
    for (const u of rv.uploads) {
      const row = el('div', { class: 'q' }, el('b', {}, u.code + ' · ' + when(u.at)), el('small', {}, u.says), el('blockquote', {}, u.note), el('pre', {}, u.sent),
        el('div', { class: 'acts' }, el('button', { type: 'button', 'data-back': '' }, 'Allow'), el('button', { type: 'button', 'data-keep': '' }, 'Uphold')));
      row.querySelector('[data-back]').addEventListener('click', () => act({ act: 'upload', sha: u.sha, person: u.person, outcome: 'allow' }));
      row.querySelector('[data-keep]').addEventListener('click', () => act({ act: 'upload', sha: u.sha, person: u.person, outcome: 'uphold' }));
      parts.push(row);
    }
    parts.push(el('h2', {}, 'release'), el('p', { style: 'color:var(--dim);font-size:12px' }, d.release || '—'));
    m.replaceChildren(...parts);
  }
  draw();
})();`;

/** The panel's routes; null for any other path. */
export async function admin(request: Request, env: AdminEnv & Record<string, unknown>): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== '/admin' && path !== '/admin/app.js' && path !== '/api/admin') return null;
  const p = env.DB ? await personOf(request, env.DB) : null;
  const roles = p ? rolesOf(env, p.email) : [];
  if (!p || !roles.length) return NOT_HERE();
  if (path === '/admin') return new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': CSP, 'referrer-policy': 'no-referrer' } });
  if (path === '/admin/app.js') return new Response(APP, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  if (request.method === 'GET') {
    const perDay = Math.floor(Number(env.CSIDE_DAY_SECONDS));
    const cside = env.CSIDE && perDay > 0 ? await meterOf(env.DB!, perDay).catch(() => null) : null;
    // How the system beat (src/beat/beat.ts): /api/health tells anyone only whether it did.
    // The review queue (src/page/report.ts): reported pages, take-down appeals and appeals of refused uploads, worked by people.
    const [queue, appeals, uploads] = await Promise.all([queueOf(env.DB!), appealsOf(env.DB!), uploadAppealsOf(env.DB!)]);
    const sent = await Promise.all(uploads.map(async (u) => ((await env.R2?.get(appealKey(u.sha)))?.text() ?? Promise.resolve('')).then((t) => t.slice(0, 4000)).catch(() => '')));
    return json({ roles, knobs: await knobsOf(env), cside, beat: await beatOf(env.DB!), release: env.RELEASE ?? null,
      review: { queue, appeals, uploads: uploads.map((u, i) => ({ ...u, sent: sent[i] })) } });
  }
  if (request.method === 'POST') {
    const b = await request.json().catch(() => null) as { key?: unknown; value?: unknown; act?: unknown; page?: unknown; decision?: unknown; reason?: unknown; outcome?: unknown; sha?: unknown; person?: unknown; on?: unknown; rank?: unknown } | null;
    // A review act: keep or take down a reported page, answer an appeal, answer an appeal of a refused upload.
    // Who may do what (A3): knobs and starters are the owner's, review is a moderator's; support reads only. Each act is audited.
    const need: Role = b?.act === 'decide' || b?.act === 'appeal' || b?.act === 'upload' ? 'moderator' : 'owner_ops';
    if (!roles.includes(need)) return json({ error: 'ROLE', need }, 403);
    const place = env.PLACE ?? '';
    if (b?.act !== undefined) {
      const admins = (env.ADMIN_EMAILS ?? '').split(',').map((x) => x.trim()).filter(Boolean).length;
      const out = b.act === 'decide' ? await decide(env.DB!, b.page, b.decision, b.reason, p.email)
        : b.act === 'appeal' ? await answerAppeal(env.DB!, b.page, b.outcome, p.email, admins)
        : b.act === 'upload' ? await answerUploadAppeal(env.DB!, b.sha, b.person, b.outcome, p.email)
        : b.act === 'starter' ? await setStarter(env.DB!, b.page, b.on, b.rank)
        : { error: 'BAD_ACT' };
      if (!('error' in out)) await audit(env.DB!, { actor: p.email, role: need, action: 'admin.' + String(b.act), target: String(b.page ?? b.sha ?? ''), after: { decision: b.decision, outcome: b.outcome, on: b.on, rank: b.rank, person: b.person }, place });
      return json(out, 'error' in out ? 400 : 200);
    }
    const out = await setKnob(env.DB!, b?.key, b?.value === undefined ? undefined : b.value, p.email, Date.now(), place);
    if (!('error' in out)) await audit(env.DB!, { actor: p.email, role: need, action: 'admin.knob', target: String(b?.key), before: out.before, after: out.after, place });
    return json(out, 'error' in out ? 400 : 200);
  }
  return json({ error: 'METHOD' }, 405);
}
