import { personOf } from '../account/auth.js';
import { beatOf } from '../beat/beat.js';
import { meterOf } from '../make/meter.js';
import { isAdmin, knobsOf, setKnob, type SettingsEnv } from './settings.js';

/*
 * /admin, the owner's run-time panel (#567 v1): the knobs of src/admin/settings.ts and the house's C-Side day, read and
 * set with no deploy. Anyone who is not an admin is answered 404, the page and the API alike. Next: Sculta / tiffin-3d-mcp.
 */
export interface AdminEnv extends SettingsEnv { CSIDE?: Fetcher; CSIDE_DAY_SECONDS?: string; RELEASE?: string }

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
  if (!p || !isAdmin(env, p.email)) return NOT_HERE();
  if (path === '/admin') return new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': CSP, 'referrer-policy': 'no-referrer' } });
  if (path === '/admin/app.js') return new Response(APP, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  if (request.method === 'GET') {
    const perDay = Math.floor(Number(env.CSIDE_DAY_SECONDS));
    const cside = env.CSIDE && perDay > 0 ? await meterOf(env.DB!, perDay).catch(() => null) : null;
    // How the system beat (src/beat/beat.ts): /api/health tells anyone only whether it did.
    return json({ knobs: await knobsOf(env), cside, beat: await beatOf(env.DB!), release: env.RELEASE ?? null });
  }
  if (request.method === 'POST') {
    const b = await request.json().catch(() => null) as { key?: unknown; value?: unknown } | null;
    const out = await setKnob(env.DB!, b?.key, b?.value === undefined ? undefined : b.value, p.email);
    return json(out, 'error' in out ? 400 : 200);
  }
  return json({ error: 'METHOD' }, 405);
}
