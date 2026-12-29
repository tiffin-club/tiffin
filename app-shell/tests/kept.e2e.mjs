// What a person puts in a work is there the next time (web/src/kept.ts, src/play/store.client.js): the tab closed and opened again, the work
// loaded again by itself, and played on from its card in the Lounge; another work has none of it, and tiffin's own server hears nothing.
//   vite build && node tests/kept.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://kept.test', JAR = 'pg_0123456789ab', OTHER = 'pg_feed00000000';
const gen = (n) => JSON.parse(readFileSync(new URL(`../src/play/${n}.gen.ts`, import.meta.url), 'utf8').match(/= (".*");\n$/)[1]);
const HEAD = `<script>${gen('store')}</script><script>${gen('bridge')}</script>`;
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
/** A jar as anyone writes one, with nothing of tiffin's in it: read as it opens, kept as a win is added, and by itself all the while, as a game keeps its place. */
const jar = `<!doctype html><html><head>${HEAD}<title>Win Jar</title></head><body style="margin:0;height:100vh;background:#842;color:#fff;font:600 32px system-ui;display:grid;place-items:center"><button style="font:inherit;padding:24px">0</button><script>
var wins = JSON.parse(localStorage.getItem('wins') || '[]'), b = document.querySelector('button'); b.textContent = wins.length + ' wins';
b.onclick = function () { wins.push('a win'); localStorage.setItem('wins', JSON.stringify(wins)); b.textContent = wins.length + ' wins'; };
setInterval(function () { if (wins.length) localStorage.setItem('wins', JSON.stringify(wins)); }, 300);</script></body></html>`;
const work = (id, title) => ({ title, tiffin: 'Jar', color: '#842', id, likes: 0 });
const browser = await chromium.launch(), asked = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
await ctx.route(BASE + '/**', async (r) => {
  const u = new URL(r.request().url()), p = u.pathname;
  if (r.request().method() !== 'GET') asked.push(p + ' ' + (r.request().postData() ?? ''));
  for (const [id, title] of [[JAR, 'Win Jar'], [OTHER, 'Another work']]) if (p === '/api/pages/' + id) return r.fulfill({ json: { look: work(id, title) } });
  if (p === '/api/feed') return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? [] : [work(OTHER, 'Another work')] } });
  if (p === '/api/me') return r.fulfill({ json: { person: null, google: true, test: false } });
  if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
  if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
  if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
  if (p.startsWith('/play/')) return r.fulfill({ body: jar, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': 'sandbox allow-scripts allow-pointer-lock' } });
  try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
});
/** The work a person has under their finger, in the middle of the screen: in Focus, or its card in the Lounge. */
async function opened(id) {
  const app = await ctx.newPage(); await app.goto(`${BASE}/?p=${id}`);
  // Seen, whether or not the app has laid something of its own over it to take the touch.
  const seen = () => { const s = document.head.appendChild(document.createElement('style')); s.textContent = '*{pointer-events:auto!important}'; const f = document.elementsFromPoint(195, 422).find((x) => x.tagName === 'IFRAME'); s.remove(); return f; };
  const at = async () => (await app.waitForFunction(seen)).asElement().contentFrame();
  await at(); await app.waitForTimeout(900);
  return { app, at, wins: async () => (await at()).locator('button').textContent(), add: () => app.touchscreen.tap(195, 422) };
}
const shot = async (v, n) => { if (process.env.SHOTS) await v.app.screenshot({ path: `${process.env.SHOTS}/kept-${n}.png` }); };
try {
  const one = await opened(JAR);
  check(await one.wins() === '0 wins' && await (await one.at()).evaluate(() => window.name + ' ' + self.origin) === 'tiffin-app null', 'a jar nobody opened before is empty, and plays with no origin of its own');
  for (let i = 0; i < 3; i++) { await one.add(); await one.app.waitForTimeout(400); }
  check(await one.wins() === '3 wins', 'three wins are put in it by a finger'); await shot(one, 1); await one.app.close();
  const two = await opened(JAR);
  check(await two.wins() === '3 wins', 'closed and opened again, it has its three wins'); await shot(two, 2);
  await (await two.at()).evaluate(() => { document.querySelector('button').click(); location.reload(); }).catch(() => undefined); await two.app.waitForTimeout(1200);
  check(await two.wins() === '4 wins', 'kept and loaded again by the work itself in one breath, it has the fourth');
  // The Lounge's card of it stands behind, opened with three and keeping them all the while: nothing of it undoes the fourth, and back there it has it too.
  await two.app.getByRole('button', { name: 'Back' }).click(); await two.app.waitForTimeout(3000); await shot(two, 'lounge');
  check(await two.wins() === '4 wins', 'back in the Lounge its card, opened before, has the fourth too');
  await two.app.touchscreen.tap(110, 456); await two.app.waitForTimeout(1500); await (await two.at()).evaluate(() => document.querySelector('button').click()); await two.app.waitForTimeout(250);
  check(await two.wins() === '5 wins', 'played on from its card, a fifth is put in'); await two.app.close();
  const three = await opened(JAR); check(await three.wins() === '5 wins', 'and closed right after, it has it');
  const other = await opened(OTHER); check(await other.wins() === '0 wins' && await (await other.at()).evaluate(() => { try { return parent.localStorage.length; } catch { return 'denied'; } }) === 'denied', 'another work has none of it, nor any way to it');
  check(!asked.some((a) => a.includes('a win')), 'and tiffin\'s server heard nothing of it');
  console.log('kept: ok');
} finally { await browser.close(); }
