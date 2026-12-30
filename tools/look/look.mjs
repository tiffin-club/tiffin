// Two builds beside each other: at three sizes what they show, what is said in the console, and what came over the wire; and the Lounge's works, opened one by one in each.
import { createRequire } from 'node:module'; import { join } from 'node:path'; import { mkdirSync } from 'node:fs';
const { chromium, webkit } = createRequire(join(process.cwd(), 'x.js'))('playwright'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [mode, was, now, ...ids] = process.argv.slice(2), builds = [['before', was], ['after', now]], SIZES = [[390, 844], [844, 390], [1920, 945]]; mkdirSync('shots', { recursive: true });
const DRAWN = `(() => { const b = window.__d = { drew: 0 }; const f = (o, k) => { const w = o && o[k]; if (w) o[k] = function () { b.drew ||= Date.now(); return w.apply(this, arguments); }; }; for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (C) for (const k of ['drawArrays', 'drawElements']) f(C.prototype, k); if (window.CanvasRenderingContext2D) for (const k of ['fillRect', 'drawImage', 'fill']) f(CanvasRenderingContext2D.prototype, k); })()`;
async function opened(browser, size, url) {
  const phone = size[0] < 900, ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: phone, isMobile: phone && browser.browserType().name() !== 'firefox', deviceScaleFactor: 1, colorScheme: 'dark' }), page = await ctx.newPage(), t = { bytes: 0, asked: 0, errors: [], pics: 0 };
  await ctx.addInitScript(DRAWN); await ctx.addInitScript(`try { localStorage.setItem('tiffin.greeted', '1'); } catch {}`);
  page.on('requestfinished', (r) => { t.asked++; void r.sizes().then((z) => { t.bytes += z.responseBodySize; if (/\/assets\/[^?]*cover|tiffin-front/.test(r.url())) t.pics += z.responseBodySize; }, () => undefined); });
  page.on('console', (m) => { if (m.type() === 'error') t.errors.push(m.text().slice(0, 140)); }); page.on('pageerror', (e) => t.errors.push('! ' + String(e.message).slice(0, 140)));
  t.from = Date.now(); await page.goto(url, { waitUntil: 'commit' }); return { ctx, page, t };
}
/** When a work first drew: the one asked for by its id, or in the Lounge the one that has the middle of the screen, never one that waits beside it. */
const inMiddle = async (page, f) => { const b = await (await f.frameElement().catch(() => null))?.boundingBox().catch(() => null), v = page.viewportSize(); return Boolean(b) && b.x < v.width / 2 && b.x + b.width > v.width * .3 && b.y < v.height / 2 && b.y + b.height > v.height / 2; };
const drew = async (page, id, ms) => { const end = Date.now() + ms; while (Date.now() < end) { for (const f of page.frames()) if (f !== page.mainFrame() && /\/play\/pg_/.test(f.url()) && (!id || f.url().includes('/play/' + id))) { const d = await f.evaluate('window.__d?.drew || (document.readyState === "complete" && document.body && document.body.innerText.trim().length > 20 ? Date.now() : 0)').catch(() => 0); if (d && (id || await inMiddle(page, f))) return d; } await sleep(50); } return 0; };
if (mode === 'sizes') {
  const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  // The first go of each is for what is made on being asked for, and counts for nothing; then five of each, one build after the other, and the middle one is told.
  const only = process.env.SIZE, mid = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  for (const size of SIZES.filter((x) => !only || x.join('x') === only)) for (const [what, path, id] of [['lounge', '/?at=lounge', ''], ...ids.map((id) => ['link-' + id.slice(3, 9), `/?p=${id}`, id])]) {
    const got = { before: [], after: [] };
    for (let go = 0; go < 6; go++) for (const [name, at] of go % 2 ? builds : [...builds].reverse()) {
      const { ctx, page, t } = await opened(browser, size, at + path), d = await drew(page, id, 25000); await sleep(4000);
      if (go) got[name].push({ ms: d ? d - t.from : 25000, kb: t.bytes / 1024, pics: t.pics / 1024, asked: t.asked, errors: t.errors });
      if (go === 5) await page.screenshot({ path: `shots/${size.join('x')}-${what}-${name}.jpg`, type: 'jpeg', quality: 50 }).catch(() => undefined);
      await ctx.close();
    }
    for (const [name] of builds) { const g = got[name], errors = g.flatMap((x) => x.errors); console.log(`| ${size.join('×')} | ${what} | ${name} | ${mid(g.map((x) => x.ms))} (${g.map((x) => x.ms).join(' ')}) | ${Math.round(mid(g.map((x) => x.kb)))} | ${Math.round(mid(g.map((x) => x.pics)))} | ${mid(g.map((x) => x.asked))} | ${errors.length} ${[...new Set(errors)].slice(0, 2).join(' ; ')} |`); }
  }
  await browser.close();
} else {
  const n = Number(ids[0] ?? 40), browser = await webkit.launch(), feed = await (await fetch(`${now}/api/feed?tab=lounge`)).json(), all = feed.pages.slice(0, n).map((p) => p.id); let same = 0; const other = [];
  for (const id of all) {
    const r = {}; for (const [name, at] of builds) { const { ctx, page, t } = await opened(browser, [390, 844], `${at}/?p=${id}`), d = await drew(page, id, 20000); await sleep(1500); r[name] = { plays: Boolean(d), ms: d ? d - t.from : null, errors: [...new Set(t.errors.filter((e) => e.startsWith('!')))] }; await ctx.close(); }
    const ok = r.after.plays && r.after.errors.length <= r.before.errors.length; if (ok) same++; else other.push(id); console.log(`${ok ? 'ok' : 'NOT'} ${id} ${JSON.stringify(r)}`);
  }
  console.log(`plays as before: ${same} of ${all.length}${other.length ? ' not: ' + other.join(' ') : ''}`); await browser.close();
}
