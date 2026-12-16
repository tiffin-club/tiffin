// Before/after harness for the mobile-stealth spec: node shots.mjs <outdir> <prefix>  (run from app-shell, after vite build)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const CWD = process.cwd();
const { chromium } = createRequire(CWD + '/package.json')('playwright');
const OUT = process.argv[2], P = process.argv[3] || 'before';
mkdirSync(OUT, { recursive: true });
const PORT = 8811, BASE = `http://localhost:${PORT}`;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { } await new Promise((r) => setTimeout(r, 500)); } throw new Error('no dev'); };
const { bridgeModule } = await import(CWD + '/scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const HUD = `<div id=hud style="position:fixed;top:var(--tf-safe-top,0px);right:var(--tf-safe-right,0px);padding:8px 12px;background:#ff0;color:#000;font:600 14px system-ui">SCORE 42</div>`;
const BOX = `<div id=box style="position:fixed;left:8px;bottom:calc(var(--tf-safe-bottom,0px) + 8px);font:12px monospace;color:#fff"></div><script>setInterval(()=>{const s=getComputedStyle(document.documentElement);box.textContent='safe '+['top','right','bottom','left'].map(k=>s.getPropertyValue('--tf-safe-'+k)||'-').join(' ')},200)</script>`;
const PAGES = {
  cnv: ['Canvas: draw with a finger', `<body style="margin:0;background:#173042;overflow:hidden"><canvas id=c style="touch-action:none;width:100vw;height:100vh;display:block"></canvas>${BOX}<script>const c=document.getElementById('c'),x=c.getContext('2d');c.width=innerWidth;c.height=innerHeight;x.strokeStyle='#7fd';x.lineWidth=4;let d=0;c.addEventListener('pointerdown',e=>{d=1;x.beginPath();x.moveTo(e.clientX,e.clientY)});c.addEventListener('pointermove',e=>{if(d){x.lineTo(e.clientX,e.clientY);x.stroke()}});c.addEventListener('pointerup',()=>d=0);</script></body>`],
  heavy: ['Heavy: its own loop', `<body style="margin:0;background:#3a1d1d;color:#fff;font:600 28px system-ui;display:grid;place-items:center;height:100vh"><div><div id=f>0</div><div id=a style="font-size:16px"></div></div>${BOX}<script>window.R={frames:0,ok:0,fail:0,err:'',codes:{}};(function l(){R.frames++;f.textContent='frames '+R.frames;requestAnimationFrame(l)})();setInterval(()=>{tiffin.action({n:1}).then(()=>R.ok++,e=>{R.fail++;R.err=e.message;R.codes[e.code||e.message]=(R.codes[e.code||e.message]||0)+1});a.textContent='ok '+R.ok+' fail '+R.fail+' '+R.err},1500)</script></body>`],
  text: ['A long read', `<body style="margin:0;padding:80px 24px 200px;background:#f4efe6;color:#222;font:18px/1.5 Georgia">${'<p>The tide goes out twice a day, and the ferry waits for it. Long text that a finger can select by pressing and dragging across these words. '.repeat(3)}</p>`.repeat(4) + '</body>'],
  hud: ['Play: score top right', `<head><meta name="tiffin-mode" content="play"></head><body style="margin:0;background:#0d2a1a;height:100vh;overflow:hidden">${HUD}${BOX}</body>`],
  plain: ['Plain page', `<body style="margin:0;background:#26304a;color:#fff;font:600 24px system-ui;display:grid;place-items:center;height:100vh">plain</body>`],
};
const ids = Object.keys(PAGES);
const browser = await chromium.launch();
const R = {};
const shot = (page, n) => page.screenshot({ path: `${OUT}/${P}-${n}.png` });
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: ids.map((id) => ({ id, title: PAGES[id][0], tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(' + ids.join('|') + ')(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    let html = PAGES[id][1]; html = html.includes('<head>') ? html.replace('<head>', `<head><script>${BRIDGE}</script>`) : `<head><script>${BRIDGE}</script></head>` + html;
    return r.fulfill({ body: '<!doctype html><html>' + html + '</html>', headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + 'iframe[title="' + PAGES.cnv[0] + '"]').waitFor();
  await app.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sweep = async (from, to, steps = 8) => { await touch('touchStart', ...from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await app.waitForTimeout(16); } await touch('touchEnd'); };
  const press = (k) => app.evaluate((k) => { document.activeElement?.blur?.(); dispatchEvent(new KeyboardEvent('keydown', { key: k })); }, k);
  const title = () => app.evaluate(() => document.querySelector('.face[data-on] .info .title')?.textContent);
  const frameOf = async (id) => (await app.locator(ON + `iframe[title="${PAGES[id][0]}"]`).elementHandle())?.contentFrame();
  const count = () => app.evaluate(() => document.querySelectorAll('.face[data-on] .pages iframe').length);
  const safeOf = async (id) => (await frameOf(id))?.evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k)).join(' '));
  const rect = (q) => app.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), pe: s.pointerEvents, vis: s.visibility, op: s.opacity }; }, q);

  // 1 foot at rest on the canvas page
  R.title0 = await title();
  R.pagesRect = await rect(ON + '.pages');
  R.info = await rect(ON + '.info');
  R.dots = await app.evaluate(() => [...document.querySelectorAll('.face[data-on] .info .dots button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  R.arrows = await app.evaluate(() => [...document.querySelectorAll('.face[data-on] .info [aria-label="Previous page"], .face[data-on] .info [aria-label="Next page"]')].map((b) => { const r = b.getBoundingClientRect(); return [b.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; }));
  R.iframesAtRest = await count();
  R.safeStage = await safeOf('cnv');
  R.srcStage = await app.evaluate(() => document.querySelector('.face[data-on] .pages iframe')?.getAttribute('src'));
  await shot(app, '1-foot-at-rest');
  await shot(app, '11-stage-fullbleed');

  // offstage ask: the heavy page beside (only if mounted), over 17 s
  const heavyMounted = !!(await app.locator(ON + `iframe[title="${PAGES.heavy[0]}"]`).count());
  R.heavyMountedAtRest = heavyMounted;
  if (heavyMounted) {
    const f = await frameOf('heavy');
    const a = await f.evaluate(() => ({ ...window.R }));
    await app.waitForTimeout(17000);
    const b = await f.evaluate(() => ({ ...window.R }));
    R.offstage = { framesBefore: a.frames, framesAfter: b.frames, ok: b.ok, fail: b.fail, err: b.err, codes: b.codes };
  } else R.offstage = 'heavy page not mounted at rest (single mount)';

  // 2-3 foot sweep left
  const info = R.info;
  if (info) {
    const y = info.y + info.h / 2;
    await touch('touchStart', info.x + info.w - 20, y);
    for (let i = 1; i <= 5; i++) { await touch('touchMove', info.x + info.w - 20 - 30 * i, y); await app.waitForTimeout(16); }
    await shot(app, '2-foot-mid-swipe');
    await touch('touchEnd'); await app.waitForTimeout(600);
    R.footSwipeTitle = await title();
    await shot(app, '3-after-foot-release');
  }
  // back to the canvas page if we moved
  if ((await title()) !== R.title0) { await press('ArrowUp'); await app.waitForTimeout(900); }
  // 4 edge swipe on the canvas page: touch once in the middle so it is known to claim, then a vertical sweep at the left edge
  await sweep([200, 400], [260, 420], 4); await app.waitForTimeout(300);
  await sweep([6, 560], [6, 260]); await app.waitForTimeout(200);
  await shot(app, '4-edge-swipe-canvas');
  await app.waitForTimeout(600);
  R.edgeSwipeTitle = await title();
  R.iframesAfterTurn = await count();

  // text page: selection
  for (let i = 0; i < 4 && (await title()) !== PAGES.text[0]; i++) { await press((await title()) === PAGES.plain[0] || (await title()) === PAGES.hud[0] ? 'ArrowUp' : 'ArrowDown'); await app.waitForTimeout(900); }
  R.textTitle = await title();
  const tf = await frameOf('text');
  const tb = await app.locator(ON + `iframe[title="${PAGES.text[0]}"]`).boundingBox();
  await app.mouse.move(tb.x + 40, tb.y + 140); await app.mouse.down(); await app.mouse.move(tb.x + 300, tb.y + 260, { steps: 8 }); await app.mouse.up();
  R.selection = (await tf.evaluate(() => getSelection().toString())).slice(0, 40);
  await shot(app, '3s-selection-gesture');
  await tf.evaluate(() => getSelection().removeAllRanges());

  // hud page in focus
  for (let i = 0; i < 4 && (await title()) !== PAGES.hud[0]; i++) { await press('ArrowDown'); await app.waitForTimeout(900); }
  R.hudTitle = await title();
  R.safeHudStage = await safeOf('hud');
  await app.waitForTimeout(3000);
  R.chromeAfterIdle = { header: await rect('.header .end'), info: await rect(ON + '.info'), rail: await rect(ON + '.rail') };
  await shot(app, '12-stage-stealth');
  await app.locator(ON + '.rail [aria-label="Focus"]').click({ force: true });
  await app.waitForTimeout(700);
  R.safeFocus = await safeOf('hud');
  R.exit = await rect('.focus-exit');
  R.hud = await (await frameOf('hud')).evaluate(() => { const r = document.getElementById('hud').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; });
  const fb = await app.locator(ON + `iframe[title="${PAGES.hud[0]}"]`).boundingBox();
  R.hudUnderExit = R.exit && R.hud[2] + fb.x > R.exit.x && R.hud[1] + fb.y < R.exit.y + R.exit.h;
  await shot(app, '9-focus-probe');
  // text selection in focus
  writeFileSync(`${OUT}/${P}.json`, JSON.stringify(R, null, 2));
  console.log(JSON.stringify(R, null, 2));
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { }
}
