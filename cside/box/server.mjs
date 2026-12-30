/*
 * C-Side: Campsite's own browser, inside one Cloudflare Container per camp run (worker/cside.ts). It starts
 * only when a run needs a browser, is started once for that run however many pages it opens, and stops when the run ends.
 * It runs only Campsite's own code (the page-side strings in worker/agents/siteqa.ts, brandSeen.ts, pages.ts): no
 * model-written script runs here (that was check-sandbox, option B).
 *
 *   POST /load  { page?, files?: [{ name, type, base64 }], loads: [{ html | url, viewport, net, ua?, stub?, settleMs?, settle?: 'words', openMs?, steps: [step] }] }
 *               files: the page's own, answered under page.mjs OWN (the page sends <base href="OWN">) to every load
 *               every load in its own context, in parallel; one load gives many outputs. A load with neither html nor url
 *               plays the top-level page, so a look sends its page (photos inlined) once, not once per screen:
 *               step = { eval: string } | { seek: number } | { shot: { qualities: number[], maxChars: number, css?: true } } | { text: number }
 *                    css: the shot at the page's own pixels, whatever deviceScaleFactor it plays at
 *                    | { frames: { at: [seconds] } }  stills of a YouTube watch page's player, at those seconds: [{ t, type, b64 }]
 *                    | { touch: { path: [[x, y], ...] | string, ms? } }  a real finger along the path (hand.mjs), one point a tap; a
 *                      string is page code that answers the path. Gives the path touched, or false where there was none
 *                    | { pictures: { max } }  the photographs the page shows, as received: [{ src, alt, w, h, type, b64 }]
 *               a load may also say maxMs (its steps stop there: what was done comes back, the rest null, with cut: true) and
 *               compare: true (seen: each shot against the one before, { moved: 0..1, flat }; hand.mjs COMPARE)
 *   POST /captions { ids: [youtubeId] }  what each clip says, by time, from its own captions (watch/captions.py):
 *               { clips: [{ id, lang, lines: [[seconds, text]] }] }, a clip without captions or refused gives no lines
 *   GET  /stats { aliveMs, cpuMs, peakMb }  what this box used since it started, for the run's ledger line
 *   GET  /health
 * Settling: no fixed sleep. A work settles when it says it has drawn (window.__tiffinDrawn, or window.__frameReady = true)
 * or its frames go quiet; a web
 * page when its network has been idle for a moment and its words have stopped changing, or (settle 'words', an article
 * read for its words) once its words have stopped changing (settle.mjs). Both are capped (settleMs), and the time it took
 * is returned. A site that does not open in openMs (3–15 s, default 15) is given up.
 * Networks: work  = its own data plus scripts, styles and fonts from hosts.ts (as siteqa); public = public https only,
 * no pictures, media or fonts (as pages.ts and brandSeen.ts); open = public https, everything (a capture).
 */
import http from 'node:http';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { chromium } from 'playwright-core';
import { maxOf, readBody } from './body.mjs';
import { MAX_LOADS, load } from './play.mjs';

const PORT = +(process.env.PORT || 8080), T0 = performance.now(), TICK = 100;

/* What the box used: this server and every chromium it started, from /proc. */
const tree = () => {
  let cpu = 0, rss = 0;
  const all = new Map();
  for (const d of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try { const s = fs.readFileSync(`/proc/${d}/stat`, 'utf8'), r = s.slice(s.lastIndexOf(')') + 2).split(' '); all.set(+d, { ppid: +r[1], cpu: (+r[11] + +r[12] + +r[13] + +r[14]) * 1000 / TICK }); } catch { /* gone */ }
  }
  const mine = new Set([process.pid]);
  for (let grew = true; grew;) { grew = false; for (const [p, v] of all) if (!mine.has(p) && mine.has(v.ppid)) { mine.add(p); grew = true; } }
  for (const p of mine) { cpu += all.get(p)?.cpu ?? 0; try { rss += +fs.readFileSync(`/proc/${p}/statm`, 'utf8').split(' ')[1] * 4096; } catch { /* gone */ } }
  // The cgroup's own peak is the honest number where there is one (RSS sums count shared pages twice).
  let cg = 0;
  for (const f of ['/sys/fs/cgroup/memory.peak', '/sys/fs/cgroup/memory/memory.max_usage_in_bytes']) { try { cg = +fs.readFileSync(f, 'utf8'); break; } catch { /* not here */ } }
  return { cpuMs: cpu, rssMb: (cg || rss) / 1048576 };
};
let peakMb = 0;
setInterval(() => { peakMb = Math.max(peakMb, tree().rssMb); }, 250).unref();

let browser = null;
const getBrowser = async () => {
  if (browser?.isConnected()) return browser;
  browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--font-render-hinting=none'] });
  return browser;
};

/** One clip's captions, never longer than 30 s; anything that goes wrong is a clip with no lines. */
const captions = (id) => new Promise((done) => {
  execFile('python3', [new URL('./watch/captions.py', import.meta.url).pathname, id], { timeout: 30_000, maxBuffer: 2_000_000 }, (err, out) => {
    try { if (err) throw err; const j = JSON.parse(out); done({ id, lang: typeof j.lang === 'string' ? j.lang : null, lines: Array.isArray(j.lines) ? j.lines : [] }); } catch { done({ id, lang: null, lines: [] }); }
  });
});

const server = http.createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  try {
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) { if (req.url === '/health') void getBrowser().catch(() => undefined); return send(200, { ok: true }); }
    if (req.method === 'GET' && req.url === '/stats') { const t = tree(); peakMb = Math.max(peakMb, t.rssMb); return send(200, { aliveMs: Math.round(performance.now() - T0), cpuMs: Math.round(t.cpuMs), peakMb: Math.round(peakMb) }); }
    if (req.method !== 'POST' || (req.url !== '/load' && req.url !== '/captions')) return send(404, { error: 'POST /load or /captions' });
    const type = req.headers['content-type'], max = maxOf(type), chunks = [];
    let n = 0;
    for await (const c of req) { n += c.length; if (n > max) return send(413, { error: 'body too large', max }); chunks.push(c); }
    const sent = readBody(type, Buffer.concat(chunks)), { body } = sent;
    if (req.url === '/captions') return send(200, { clips: await Promise.all((Array.isArray(body?.ids) ? body.ids : []).filter((i) => /^[\w-]{11}$/.test(i)).slice(0, MAX_LOADS).map(captions)) });
    send(200, await load(sent, getBrowser));
  } catch (e) { send(500, { error: String(e?.message ?? e).slice(0, 300) }); }
});
server.listen(PORT, () => console.log('cside listening on ' + PORT));
// Exits whether or not a browser ever started, and within 3 s even when Chromium does not close (issue #546).
const stop = () => { setTimeout(() => process.exit(0), 3000).unref(); Promise.resolve(browser?.close()).catch(() => undefined).finally(() => process.exit(0)); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
