// The app beside the screen mock, the same size and the same scene (the step-1 check of the screen spec).
//   SPEC_MOCK=<mock.html> SPEC_OUT=<folder outside the repo> node tests/spec/run.mjs      (after `vite build`)
// The mock is not part of this repository; it is read from where it lies. SPEC_SELF=1 holds the mock against itself, which
// must tell no difference. The app is the real Worker (wrangler dev, local D1), signed in by the test sign-in; the works of
// the Lounge are fixed ones drawn from the mock's own pictures, so both sides show the same thing.
// Chromium as an iPhone, not WebKit: simulated.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { judge, pixels, TOL } from './compare.mjs';
import { measure } from './measure.mjs';
import { PARTS, PRESSES, SCENES, STEP } from './parts.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = new URL('../..', import.meta.url).pathname, REPO = resolve(APP, '..');
const MOCK = process.env.SPEC_MOCK, OUT = process.env.SPEC_OUT, SELF = process.env.SPEC_SELF === '1';
const LOOKS = (process.env.SPEC_LOOKS ?? 'light,dark').split(',');
if (!MOCK || !OUT || resolve(OUT).startsWith(REPO)) { console.error('SPEC_MOCK=<mock.html> SPEC_OUT=<folder outside the repository>'); process.exit(2); }
mkdirSync(OUT, { recursive: true });

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const PHONE = { width: 390, height: 844 }, FONTS = join(APP, 'web/public/assets/fonts');
const PORT = 8811, BASE = `http://localhost:${PORT}`;

const page = join(OUT, 'mock.html');
writeFileSync(page, '<!doctype html><meta charset="utf-8">' + readFileSync(MOCK, 'utf8'));

/** The mock names a typeface from a CDN: it is given the same release the app hosts, so no network is asked. */
const fonts = (r) => {
  const name = new URL(r.request().url()).pathname.split('/').pop();
  const css = name.endsWith('.css');
  return r.fulfill({ body: readFileSync(join(FONTS, css ? 'pretendard-1.3.9.css' : name)), headers: { 'content-type': css ? 'text/css' : 'font/woff2', 'access-control-allow-origin': '*' } });
};

const browser = await chromium.launch();
let dev;

async function mockPage(look) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, userAgent: UA, colorScheme: look, reducedMotion: 'reduce' });
  await ctx.route('https://cdn.jsdelivr.net/**', fonts);
  const p = await ctx.newPage();
  await p.goto(pathToFileURL(page).href);
  await p.waitForFunction(() => window.mock);
  await p.addStyleTag({ content: '.fit{border-radius:0!important;box-shadow:none!important}' });
  await p.evaluate((l) => { window.mock.setLook(l); }, look);
  await p.evaluate(() => document.fonts.ready);
  await p.locator('#pf').scrollIntoViewIfNeeded();
  const scale = await p.evaluate(() => getComputedStyle(document.querySelector('#pf')).getPropertyValue('--s').trim());
  if (scale !== '1') throw new Error('the mock does not stand at scale 1: ' + scale);
  return p;
}

async function toMock(p, scene) {
  await p.evaluate((s) => window.mock.goto(0, s), scene);
  await p.waitForTimeout(scene === 'full' ? 5000 : 2500);
  await p.evaluate(() => document.fonts.ready);
}

/** The mock's own works and pictures, for the app's fixed works: read from the mock file, never kept here. */
const worksOf = () => {
  const text = readFileSync(MOCK, 'utf8'), from = text.indexOf('{', text.indexOf('const COVERS = '));
  // The object's end: its braces counted outside its strings.
  let at = from, open = 0, quoted = false;
  for (; at < text.length; at++) {
    const c = text[at];
    if (quoted) { if (c === '\\') at++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{') open++; else if (c === '}' && --open === 0) break;
  }
  const covers = JSON.parse(text.slice(from, at + 1));
  return Object.entries(covers).slice(0, 6).map(([id, c]) => ({ id: 'pg_' + id.toLowerCase().padEnd(12, '0'), title: c.t, src: c.src }));
};

async function appStart() {
  execSync('npx wrangler d1 migrations apply DB --local', { cwd: APP, stdio: 'ignore' });
  dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: APP, stdio: 'ignore', detached: true });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('wrangler dev did not start');
}

async function appPage(look, works) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 1, userAgent: UA, hasTouch: true, isMobile: true, colorScheme: look, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.route(BASE + '/api/feed?tab=lounge*', (r) => r.fulfill({ json: { pages: works.map((w) => ({ id: w.id, title: w.title, tiffin: 'Fixed', color: '#12202B', likes: 0, cover: `/fixed/${w.id}` })) } }));
  await ctx.route(BASE + '/fixed/*', (r) => { const [head, data] = works.find((x) => r.request().url().endsWith(x.id)).src.split(','); return r.fulfill({ contentType: head.slice(5).split(';')[0], body: Buffer.from(data, 'base64') }); });
  await ctx.route(new RegExp('^' + BASE + '/play/pg_'), (r) => {
    const w = works.find((x) => new URL(r.request().url()).pathname.includes(x.id));
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;height:100vh;background:#000 center/cover url('${w?.src ?? ''}')">` });
  });
  await ctx.addInitScript((l) => localStorage.setItem('tiffin.look', l), look);
  const signed = await ctx.request.post(BASE + '/auth/test', { headers: { 'x-tiffin': '1', origin: BASE } });
  if (!signed.ok()) throw new Error('the test sign-in answered ' + signed.status());
  // A new account is asked for its age and its likings first; neither screen is one of these scenes.
  for (const [path, data] of [['/api/age', { year: 1990 }], ['/api/join', { personal: false }], ['/api/about', { topics: [] }]]) await ctx.request.post(BASE + path, { headers: { 'x-tiffin': '1', origin: BASE }, data });
  return { ctx, p: await ctx.newPage() };
}

/** From a fresh open to each scene, by the taps a person has; false where the app has no such scene yet. */
async function toApp(p, scene) {
  await p.goto(BASE + '/');
  await p.locator('.tabs').waitFor({ timeout: 15000 });
  await p.waitForTimeout(2000);
  const tap = async (name) => { await p.getByRole('button', { name, exact: true }).first().click({ timeout: 5000 }); await p.waitForTimeout(1200); };
  try {
    if (scene === 'me' || scene === 'me-look') { await tap('You'); await tap('Settings'); if (scene === 'me-look') await tap('Look & Tone'); }
    else if (scene === 'mine') await tap('Mine');
    else if (scene === 'play') { await p.locator('.face[data-face="lounge"] .work').first().click({ timeout: 5000 }); await p.waitForTimeout(1500); }
    else if (scene !== 'lounge') return false;
    await p.evaluate(() => document.fonts.ready);
    return true;
  } catch { return false; }
}

const shot = async (p, sel) => (sel ? p.locator(sel).screenshot({ animations: 'disabled' }) : p.screenshot({ animations: 'disabled' }));
const differ = async (p, a, b) => p.evaluate(async ([a, b, fn, tol]) => {
  const read = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(390, 844).getContext('2d'); c.drawImage(i, 0, 0, 390, 844); return c.getImageData(0, 0, 390, 844).data; };
  return new Function('TOL', `return (${fn})`)(tol)(await read(a), await read(b));
}, [a.toString('base64'), b.toString('base64'), pixels.toString(), TOL]);

/** The scale a part holds while pressed, and how long it takes back. */
async function pressed(p, sel) {
  const el = p.locator(sel).locator('visible=true').first();
  if (!(await el.count())) return null;
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const b = await el.boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.waitForTimeout(700);
  const at = await el.evaluate((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { x: +m.a.toFixed(3), y: +m.d.toFixed(3), back: getComputedStyle(e).transitionDuration.split(',')[0] }; });
  await p.mouse.move(0, 0); await p.mouse.up(); await p.emulateMedia({ reducedMotion: 'reduce' });
  return at;
}

// How much of the screen spec's part list is judged here. The list is read where it lies, like the mock.
const ITEMS = process.env.SPEC_ITEMS ? JSON.parse(readFileSync(process.env.SPEC_ITEMS, 'utf8')) : null;
const lines = [], tally = { matched: 0, differs: 0, later: 0 };
try {
  if (!SELF) await appStart();
  for (const look of LOOKS) {
    const mock = await mockPage(look);
    const other = SELF ? await mockPage(look) : null;
    const app = SELF ? null : await appPage(look, worksOf());
    lines.push(`\n## ${look}\n`, '| scene | part | step | result |', '|---|---|---|---|');
    const whole = [];
    for (const scene of SCENES) {
      await toMock(mock, scene.replace(/-.*/, ''));
      let there = true;
      if (SELF) await toMock(other, scene.replace(/-.*/, '')); else there = await toApp(app.p, scene);
      const a = await shot(mock, '#pf .dev');
      writeFileSync(join(OUT, `${look}-${scene}-mock.png`), a);
      if (there) {
        const b = SELF ? await shot(other, '#pf .dev') : await shot(app.p);
        writeFileSync(join(OUT, `${look}-${scene}-app.png`), b);
        const d = await differ(mock, a, b);
        whole.push(`| ${scene} | ${d.mean.toFixed(2)} (≤${TOL.mean}) | ${(d.big * 100).toFixed(1)}% (≤${TOL.big * 100}%) | ${d.mean <= TOL.mean && d.big <= TOL.big ? 'same' : 'differs'} |`);
      } else whole.push(`| ${scene} | | | not yet: the app is not taken there |`);
      for (const part of PARTS.filter((x) => x.scene === scene)) {
        const m = await mock.evaluate(measure, ['#pf .dev', part.mock]);
        const got = !there ? null : SELF ? await other.evaluate(measure, ['#pf .dev', part.mock]) : await app.p.evaluate(measure, ['body', part.app]);
        const wrong = there ? judge(m, got, part.only) : ['the app is not taken there'];
        const later = part.step > STEP;
        tally[later ? 'later' : wrong.length ? 'differs' : 'matched']++;
        lines.push(`| ${scene} | ${part.name} | ${part.step} | ${later ? 'not yet' : wrong.length ? 'differs' : 'matches'}${wrong.length ? ': ' + wrong.join('; ').replaceAll('|', '/') : ''} |`);
      }
      for (const part of PRESSES.filter((x) => x.scene === scene && there)) {
        const m = await pressed(mock, '#pf ' + part.mock), got = SELF ? await pressed(other, '#pf ' + part.mock) : await pressed(app.p, part.app);
        const same = m && got && Math.abs(m.x - got.x) <= 0.02 && Math.abs(m.y - got.y) <= 0.02 && m.back === got.back;
        tally[same ? 'matched' : 'differs']++;
        lines.push(`| ${scene} | ${part.name} | ${part.step} | ${same ? 'matches' : `differs: mock ${JSON.stringify(m)}, app ${JSON.stringify(got)}`} |`);
      }
    }
    lines.push('', '| scene | mean difference | far off | whole screen |', '|---|---|---|---|', ...whole);
    await mock.context().close(); await other?.context().close(); await app?.ctx.close();
  }
} finally {
  await browser.close();
  if (dev) process.kill(-dev.pid, 'SIGTERM');
}
const head = `# Screens beside the mock (simulated iPhone, 390x844)\n\nParts judged up to step ${STEP}: ${tally.matched} match, ${tally.differs} differ. Later steps: ${tally.later}, not yet.${ITEMS ? `\nThe spec lists ${ITEMS.length} parts across its scenes; ${new Set(PARTS.filter((x) => x.step <= STEP).map((x) => x.name)).size} are judged by name here. The rest are not measured yet.` : ''}`;
writeFileSync(join(OUT, 'report.md'), head + '\n' + lines.join('\n') + '\n');
console.log(head);
process.exitCode = tally.differs ? 1 : 0;
