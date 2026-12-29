// How fast the app answers a hand on an iPhone: the same presses, one after another, in the simulator's own Safari, timed by the app's own clock
// (app-shell/web/src/pace.ts), which is planted where a build has none. It is the iPhone's browser on a Mac's processor: two builds are held
// against each other by it, and a real phone's own times are told by the phone (app-shell/src/beat/pace.ts).
//   node tools/iphone/speed.mjs <name>=<url> [<name>=<url> …] [--rounds 3] [--out dir] [--driver http://127.0.0.1:4444] [--simulator] [--clock pace.js]
// Each round goes through every build in turn, so what else the machine does falls on all of them alike.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/** Each thing done, in each build: the middle and the worst of what was timed. */
/** A work's page with the three scripts tiffin puts in it (the bridge, the camera, the glass) taken from another build. */
export function swapped(html, its) {
  const three = (h) => { const mark = h.indexOf('tiffin:"ready"'); if (mark < 0) return null; const ends = h.lastIndexOf('</script>', mark), from = h.indexOf('<script>', ends < 0 ? 0 : ends); let to = mark; for (let i = 0; i < 3; i++) to = h.indexOf('</script>', to) + 9; return [from, to]; };
  const was = three(html), now = three(its);
  return was && now ? html.slice(0, was[0]) + its.slice(...now) + html.slice(was[1]) : html;
}
export function table(rows) {
  const keys = [...new Set(rows.map((r) => r.step))], names = [...new Set(rows.map((r) => r.name))];
  return keys.map((step) => ({ step, by: Object.fromEntries(names.map((name) => { const of = rows.filter((r) => r.step === step && r.name === name); return [name, { n: of.length, ...Object.fromEntries(['p', 'g', 's', 'd'].map((k) => [k, median(of.map((r) => r[k]))])), worst: of.length ? Math.max(...of.map((r) => r.g)) : null }]; })) }));
}

/** The WebDriver a browser is asked by. */
class Driver {
  constructor(at) { this.at = at; this.id = null; }
  async ask(method, path, body, ms = 45000) {
    // A browser that has stopped answering is given up, and the round with it.
    const r = await fetch(this.at + path, { method, signal: AbortSignal.timeout(ms), headers: { 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }), v = (await r.json()).value;
    if (v?.error) throw new Error(`${path}: ${v.error}: ${String(v.message).slice(0, 200)}`); return v;
  }
  async open(caps) { this.id = (await this.ask('POST', '/session', { capabilities: { alwaysMatch: caps } }, 150000)).sessionId; }
  do(method, path, body) { return this.ask(method, `/session/${this.id}${path}`, body); }
  js(script, ...args) { return this.do('POST', '/execute/sync', { script, args }); }
  go(url) { return this.do('POST', '/url', { url }); }
  close() { return this.ask('DELETE', `/session/${this.id}`, undefined, 20000).catch(() => undefined); }
  finger(...actions) { return this.do('POST', '/actions', { actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions }] }); }
}

/** The same questions asked of WebKit by Playwright, on a phone's screen (--webkit): the iPhone's engine without the iPhone, where its simulator does not answer. */
class Page {
  constructor(play) { this.play = play; }
  async open() { this.browser = await this.play.webkit.launch(); this.page = await (await this.browser.newContext({ ...this.play.devices['iPhone 15 Pro'], hasTouch: false })).newPage(); await this.page.addInitScript({ path: 'tools/iphone/shim.js' }); this.page.setDefaultTimeout(45000); }
  js(script, ...args) { return this.page.evaluate(([s, a]) => new Function(s).apply(null, a), [script, args]); }
  go(url) { return this.page.goto(url, { waitUntil: 'load', timeout: 60000 }); }
  async do(method, path) { return path === '/screenshot' ? (await this.page.screenshot()).toString('base64') : undefined; }
  close() { return this.browser?.close().catch(() => undefined); }
  async finger(...actions) {
    for (const a of actions) {
      if (a.type === 'pause') await sleep(a.duration);
      else if (a.type === 'pointerDown') await this.page.mouse.down(); else if (a.type === 'pointerUp') await this.page.mouse.up();
      else { const from = this.last ?? [a.x, a.y], n = a.duration ? 10 : 1; for (let k = 1; k <= n; k++) { await this.page.mouse.move(from[0] + (a.x - from[0]) * k / n, from[1] + (a.y - from[1]) * k / n); if (a.duration) await sleep(a.duration / n); } this.last = [a.x, a.y]; }
    }
  }
}

const AT = `var e = [].concat.apply([], arguments[0].split('|').map(function (q) { return [].slice.call(document.querySelectorAll(q)); })).filter(function (x) { var r = x.getBoundingClientRect(), s = getComputedStyle(x); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.pointerEvents !== 'none' && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth && r.top + r.height / 2 > 0 && r.top + r.height / 2 < innerHeight && x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })[0]; if (!e) return null; var r = e.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];`;

async function round(d, url, clock, note, shot) {
  await d.go(url + '/?at=lounge');
  await d.js(`try { localStorage.setItem('tiffin.greeted', '1'); } catch (e) {}`);
  const until = async (script, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await d.js(`return Boolean(${script})`).catch(() => false)) return true; await sleep(150); } return false; };
  if (!await until(`document.querySelector('.work[data-plays] .card-live[data-drawn]')`, 30000)) note('the first work did not play in 30 s');
  await d.js(`if (!window.__pace) { window.__pace = []; ${clock}; PACE.paces(function (m) { m.at = performance.now(); window.__pace.push(m); }); }`);
  const [w, h] = await d.js('return [innerWidth, innerHeight]');
  const took = async (step, act, stands) => {
    await sleep(1100); await d.js('window.__pace.length = 0; window.__slow.length = 0');
    if (await act() === false) { note(`${step}: nothing to press: ` + await d.js(`return [].map.call(document.querySelectorAll('.focus-chrome button, .app button'), function (b) { var r = b.getBoundingClientRect(); return b.className + '@' + Math.round(r.x) + ',' + Math.round(r.y); }).slice(0, 40).join(' | ') + ' ## ' + JSON.stringify(Object.assign({}, document.querySelector('.app') && document.querySelector('.app').dataset))`)); await shot(step); return false; }
    await sleep(1900); if (stands && !await until(stands, 5000)) { note(`${step}: it did not come`); await shot(step); }
    const got = await d.js('return window.__pace.slice()'); const m = got.find((x) => x.m !== 'scroll') ?? got[0]; { const s = await d.js('return window.__slow.slice()'); s.sort((a, b) => a[0] - b[0]); const t0 = (s.find((x) => x[1] === 'POINTERUP') ?? s[0])?.[0] ?? 0; console.log('## ' + step + ' ' + (m ? [m.m, m.d, m.p, m.g].join(' ') : 'untimed') + ' of ' + got.map((x) => x.m).join()); for (const x of s) if (x[1] !== 'FRAME' || x[2] > 60) console.log('   ~', String(x[0] - t0).padStart(5), String(x[1]).replace(/\s+/g, ' ').slice(0, 90).padEnd(90), x[2], x[3] || ''); }
    if (!m) { note(`${step}: nothing was timed`); return false; }
    note(null, { step, ...m }); return true;
  };
  const tap = (q) => async () => { const at = await d.js(AT, q); if (!at) return false; await d.finger({ type: 'pointerMove', duration: 0, x: at[0], y: at[1] }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 60 }, { type: 'pointerUp', button: 0 }); };
  const swipe = (y0, y1, ms = 160) => () => d.finger({ type: 'pointerMove', duration: 0, x: Math.round(w / 2), y: Math.round(h * y0) }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', duration: ms, x: Math.round(w / 2), y: Math.round(h * y1) }, { type: 'pointerUp', button: 0 });
  const LOUNGE = `!document.querySelector('.reel') && document.querySelector('.face[data-face="lounge"][data-on]')`;
  await took('box to Mine', tap('.tabs button:last-of-type'), `document.querySelector('.face[data-face="profile"][data-on]')`);
  await took('box to the Lounge', tap('.tabs button:first-of-type'), LOUNGE);
  await took('scroll the Lounge', swipe(.75, .3)); await took('scroll it on', swipe(.75, .3)); await took('scroll it back', swipe(.3, .8)); await d.js(`document.querySelector('.strip').scrollTop = 0`); await sleep(1500);
  if (await took('a card opens', tap('.work[data-plays] .card|.slot .card'), `document.querySelector('.view, .beside')`)) {
    await took('its details', tap('.view-more|.beside-acts button'), `document.querySelector('.about, .more-menu')`);
    await took('back from them', tap('.about-back|.about [aria-label="Back"]'), `!document.querySelector('.about')`);
    await took('back to its card', tap('.view-back|.beside-back'), LOUNGE);
  }
  if (await took('the whole screen', tap('.lead-play|.view-play'), `document.querySelector('.reel') && !document.querySelector('.view')`)) {
    await took('turn to the next', swipe(.75, .25)); await took('turn on', swipe(.75, .25)); await took('turn back', swipe(.3, .8));
    await took('details over it', tap('.focus-more'), `document.querySelector('.about, .more-menu')`);
    await took('back from those', tap('.about-back|.about [aria-label="Back"]'), `!document.querySelector('.about')`);
    await took('the talk', tap('.focus-say'), `document.querySelector('.tk, .curtain[data-state="open"], .signin')`);
    if (await d.js(`return Boolean(document.querySelector('.tk, .curtain[data-state="open"], .signin'))`)) await took('back from the talk', tap('.tk-back|.curtain-back|.signin [aria-label="Close"]'));
    await took('into the work', tap('.focus-hand'), `document.querySelector('.app[data-focus]')`);
    await took('back to the Lounge', tap('.focus-exit'), LOUNGE);
  }
}

async function main(argv) {
  const at = (k, or) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : or), builds = argv.filter((a) => /^[\w-]+=https?:/.test(a)).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1).replace(/\/$/, '')]);
  if (!builds.length) { console.log('usage: speed.mjs <name>=<url> [--rounds n] [--out dir] [--driver url] [--simulator]'); return 2; }
  // The clock as one plain script: given, or made of the app's own file.
  const made = () => { const app = fileURLToPath(new URL('../../app-shell/', import.meta.url)); return createRequire(app)('esbuild').buildSync({ entryPoints: [join(app, 'web/src/pace.ts')], bundle: true, write: false, format: 'iife', globalName: 'PACE', target: 'es2022' }).outputFiles[0].text; };
  const clock = at('--clock') ? readFileSync(at('--clock'), 'utf8') : made();
  const out = at('--out', 'speed'), rounds = Number(at('--rounds', 3)), rows = [], notes = []; mkdirSync(out, { recursive: true });
  const play = argv.includes('--webkit') ? createRequire(join(process.cwd(), 'x.js'))('playwright') : null; let shut = 0;
  const caps = argv.includes('--simulator') ? { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, ...(at('--device') ? { 'safari:deviceUDID': at('--device') } : { 'safari:deviceType': 'iPhone' }) } : {};
  for (let i = 0; i < rounds; i++) for (const [name, url] of i % 2 ? [...builds].reverse() : builds) {
    const d = play ? new Page(play) : new Driver(at('--driver', 'http://127.0.0.1:4444'));
    try {
      const from = Date.now(); await d.open(caps); shut = -1; console.log(`${name} ${i}: open in ${Date.now() - from} ms`); await d.do('POST', '/timeouts', { pageLoad: 60000, script: 30000 }).catch(() => undefined);
      const shot = async (n) => { const png = await d.do('GET', '/screenshot').catch(() => null); if (png) writeFileSync(join(out, `${name}-${i}-${n.replace(/\W+/g, '-')}.png`), Buffer.from(png, 'base64')); };
      await round(d, url, clock, (say, row) => { if (say) { notes.push(`${name} ${i}: ${say}`); console.log(`  - ${name} ${i}: ${say}`); } else { rows.push({ name, round: i, ...row }); console.log(JSON.stringify({ name, round: i, ...row })); } }, shot);
      await shot('end');
    } catch (e) { notes.push(`${name} ${i}: ${e.message}`); console.log(`  - ${name} ${i}: ${e.message}`); if (shut >= 0 && ++shut > 2) { console.log('it never opened'); break; } }
    await d.close(); await sleep(800); writeFileSync(join(out, 'speed.json'), JSON.stringify({ rows, notes }, null, 1));
  }
  const t = table(rows), names = builds.map(([n]) => n), cell = (c) => (c?.n ? `${c.p} / ${c.g} / ${c.s}` : '-');
  const md = [`First frame / longest still / stuck over 50 ms, ms, the middle of ${rounds} rounds`, '', `| | ${names.join(' | ')} |`, `|---|${names.map(() => '---').join('|')}|`, ...t.map((r) => `| ${r.step} | ${names.map((n) => cell(r.by[n])).join(' | ')} |`)].join('\n');
  writeFileSync(join(out, 'speed.json'), JSON.stringify({ rows, notes }, null, 1)); writeFileSync(join(out, 'speed.md'), md + '\n'); console.log('\n' + md);
  return rows.length ? 0 : 1;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
