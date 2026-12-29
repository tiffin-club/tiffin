// For carried.e2e.mjs and carried.agent.mjs: the real worker (two.mjs), a maker with a work, and a visitor who is an HTTP client with a cookie of its own.
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { two, until } from './two.mjs';
export { until };
export const HOUSE = process.env.SRC ? readFileSync(process.env.SRC, 'utf8') : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Little house</title><style>html,body{margin:0;height:100%;overflow:hidden;background:#0d1a2b}svg{width:100%;height:100%;display:block;touch-action:none}</style></head><body><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A little house by a lake at dusk"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2f4d"/><stop offset="1" stop-color="#e09a6a"/></linearGradient></defs><rect id="air" width="390" height="560" fill="url(#sky)"/><path d="M0 470 90 380 170 450 270 350 390 470V560H0Z" fill="#17263c"/><rect y="560" width="390" height="284" fill="#12243a"/><g id="house"><path d="M130 470 195 415 260 470Z" fill="#3b2b2b"/><rect x="142" y="470" width="106" height="90" fill="#5a4038"/><rect id="win" x="172" y="492" width="46" height="40" rx="3" fill="#ffcf7a"/></g><rect id="glow" x="172" y="590" width="46" height="60" rx="3" fill="#ffcf7a" opacity=".35"/></svg><script>
const win=document.getElementById('win'),glow=document.getElementById('glow');let lit=true;
addEventListener('pointerdown',()=>{lit=!lit;win.setAttribute('fill',lit?'#ffcf7a':'#2a2430');glow.setAttribute('opacity',lit?.35:.04)});
</script></body></html>
`;
export const night = (html, mark = '') => html.replace('</title>', ' by night</title>').replace('</body>', `<script>/*${mark}*/document.body.style.background='#05070f'</script></body>`);
export async function world(port) {
  const w = await two(port), { BASE, ana, ben, sql } = w; w.connect(ana);
  const root = readdirSync(tmpdir()).filter((x) => x.startsWith('tiffin-ask-')).map((x) => tmpdir() + '/' + x).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
  const files = readdirSync(root, { recursive: true }).filter((f) => /D1DatabaseObject.*\.sqlite$/.test(f) && !/metadata/.test(f)).map((f) => root + '/' + f);
  const raw = files.map((f) => new DatabaseSync(f, { timeout: 5000 })).find((d) => { try { d.prepare('SELECT 1 FROM asks').get(); return true; } catch { return false; } });
  const row = (q, ...a) => raw.prepare(q).get(...a), rows = (q, ...a) => raw.prepare(q).all(...a), run = (q, ...a) => raw.prepare(q).run(...a);
  /** Somebody with no account, in a browser of their own. */
  const visitor = () => { let jar = {}; const go = async (path, method = 'GET', body, more = {}) => { const r = await fetch(path.startsWith('http') ? path : BASE + path, { method, redirect: 'manual', headers: { ...(Object.keys(jar).length ? { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') } : {}), 'x-tiffin': '1', ...(body !== undefined && typeof body !== 'string' ? { 'content-type': 'application/json' } : {}), ...more }, ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) });
      for (const c of r.headers.getSetCookie()) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); if (v && !/Max-Age=0/.test(c)) jar[k] = v; else delete jar[k]; } const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* text */ } return { s: r.status, t, j, h: r.headers }; };
    const signIn = async () => { await go('/auth/test', 'POST', {}); await go('/api/age', 'POST', { year: 1990 }); await go('/api/join', 'POST', {}); return (await go('/api/me')).j.person; };
    return { go, signIn, jar: () => jar, set: (x) => { jar = x; } }; };
  const ai = (path, method = 'GET', body, h = {}) => fetch(path.startsWith('http') ? path : BASE + path, { method, headers: { 'user-agent': 'curl/8.5.0', ...h }, ...(body !== undefined ? { body } : {}) }).then(async (r) => { const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* text */ } return { s: r.status, t, j }; });
  const openTo = async (id, on = true) => ben.j(`/api/pages/${id}/remixable`, 'POST', { on });
  const link = async (id) => { const r = await ben.j(`/api/pages/${id}/share`, 'POST', {}); return r; };
  return { ...w, raw, row, rows, run, visitor, ai, openTo, link };
}
