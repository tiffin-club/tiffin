// A work of slides in the Lounge and at play, on a phone and at a desk: the one in the middle plays, its neighbours are pictures.
//   node tests/slides.e2e.mjs        (SWAP=1: at a desk; SHOTS=<dir> to keep screenshots)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { check, two, until, work } from './two.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), t = await two(process.env.SWAP ? 8882 : 8880), { ana, sql } = t, SWAP = process.env.SWAP === '1', b = ana.app;
const HUES = ['#16202e', '#f3ead8', '#7a2b2b', '#1f5a46', '#d9a441', '#2a2a2e', '#e9e4f5', '#8a3f6b', '#24455c', '#f0c8b0', '#33402a', '#101010'];
const deck = (n, w, h) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Slides</title><style>html,body{margin:0;height:100%}main{height:100vh;display:grid;place-items:center;font:600 ${Math.round(Math.min(w, h) / 3)}px Georgia}</style></head><body><main></main><script>const H=${JSON.stringify(HUES)},m=document.querySelector('main');function go(){const n=Math.max(1,Math.min(${n},parseInt(location.hash.slice(1))||1));m.textContent=n;m.dataset.n=n;m.style.background=H[n-1];m.style.color=parseInt(H[n-1].slice(1,3),16)>150?'#161614':'#fff'}addEventListener('hashchange',go);go();window.loads=(window.loads||0)+1;m.onclick=()=>m.dataset.hit=1</script></body></html>`;
const code = async (f) => { console.error(f); await ana.shot('failed'); await t.done(); process.exit(1); };
try {
  const now = Date.now(), dir = mkdtempSync(tmpdir() + '/tiffin-slides-'), br = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}), make = async (title, n, w, h) => {
    const id = (await ana.j('/api/pages', 'POST', { title, subject: title, color: '#23405a', html: deck(n, w, h), slides: { count: n, width: w, height: h } })).id, pg = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: .5 });
    // What C-Side does here (src/page/slides.ts), which no test machine has.
    await pg.setContent('<p>'); writeFileSync(`${dir}/${id}.html`, deck(n, w, h)); await pg.goto(`file://${dir}/${id}.html`);
    for (let i = 1; i <= n; i++) { await pg.evaluate((k) => { location.hash = '#' + k; }, i); await pg.waitForTimeout(40); await pg.screenshot({ path: `${dir}/${i}.jpg`, type: 'jpeg', quality: 70 }); t.file(`pages/${id}/assets/tiffin-slide-${i}.jpg`, `${dir}/${i}.jpg`); }
    await pg.close(); return id;
  };
  const wide = await make('Night library', 4, 1600, 900), tall = await make('Seven melons', 3, 1080, 1350), plain = (await ana.j('/api/pages', 'POST', { title: 'Harbour', subject: 'Harbour', color: '#23405a', html: work('Harbour', '#23405a', '#fff') })).id; await br.close();
  [wide, tall, plain].forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  check(!(await ana.j('/api/feed')).pages.find((p) => p.id === wide).slides, 'not shown as slides before each has opened by its number'); sql(`UPDATE page_terms SET slides_ok = 1, slides_at = 5 WHERE slides IS NOT NULL`);
  check(JSON.stringify((await ana.j('/api/feed')).pages.find((p) => p.id === wide).slides) === '{"n":4,"w":1600,"h":900,"v":5}', 'and then it is');
  const W = b.viewportSize().width, H = b.viewportSize().height, c = await b.context().newCDPSession(b), touch = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (x0, y0, x1, y1, ms = 900) => { if (SWAP) { await b.mouse.move(x0, y0); await b.mouse.down(); for (let i = 1; i <= 8; i++) { await b.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await b.waitForTimeout(16); } await b.mouse.up(); } else { await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8]]); await b.waitForTimeout(16); } await touch('touchEnd', []); } await b.waitForTimeout(ms); };
  const is = () => b.evaluate(() => { const a = document.querySelector('.app'), l = document.querySelector('.reel .leaf[data-rel="0"]'), d = l?.querySelector('.deck'), f = l?.querySelector('.card-live'), r = f?.getBoundingClientRect(); return { on: l?.querySelector('.card')?.dataset.page, said: d?.querySelector('[role=status]')?.textContent, lie: a.getAttribute('data-lie'), full: a.hasAttribute('data-reel') && !a.hasAttribute('data-view'), shown: f && getComputedStyle(f.parentElement).visibility !== 'hidden' && f.hasAttribute('data-drawn'), r: r && [r.x, r.y, r.width, r.height].map(Math.round) }; });
  const inside = async (id) => { for (const f of b.frames()) if (f.url().includes(id)) { const n = await f.evaluate(() => [document.querySelector('main')?.dataset.n, window.loads]).catch(() => null); if (n?.[0]) return n; } return null; };
  await b.goto(t.BASE + '/'); await b.locator(`.work .card[data-page="${wide}"] .deck-one`).first().waitFor(); await b.waitForTimeout(1200); await ana.shot('lounge');
  await b.locator(`.work .card[data-page="${wide}"]`).first().click(); await b.locator('.reel .deck').first().waitFor(); await until(async () => (await is()).shown, 'its slide plays'); await b.waitForTimeout(900); let s = await is(); await ana.shot('card');
  check(s.said === '1 / 4' && (await inside(wide))[0] === '1', `the first stands ${JSON.stringify(s)}`); const y = s.r[1] + s.r[3] / 2, x = s.r[0] + s.r[2] / 2;
  await drag(x + 60, y, x - 60, y); s = await is(); check(s.said === '2 / 4' && s.on === wide, `sideways is the next slide ${JSON.stringify(s)}`); check((await inside(wide)).join() === '2,1' && s.shown, `and the page goes to it by its number, not loaded again ${await inside(wide)}`); await ana.shot('second');
  // It turns wherever the finger begins, and what was under the finger is not pressed.
  if (!SWAP) {
    for (const [i, e] of ['.view-play', '.view-head h1', '.view-said', '.view-acts button', '.focus-say'].entries()) {
      const q = await b.locator(e).first().boundingBox().catch(() => null); if (!q) continue; const X = q.x + q.width / 2, Y = q.y + q.height / 2, back = (await is()).said === '4 / 4' || i % 2; const was = (await is()).said; await drag(X, Y, X + (back ? 130 : -130), Y, 900);
      s = await is(); check(s.said !== was && !s.full && s.on === wide && !(await b.locator('.about, .tk').count()), `begun on ${e}, sideways is a slide ${was} → ${s.said}`);
    }
    while ((await is()).said !== '2 / 4') await b.keyboard.press((await is()).said > '2' ? 'ArrowLeft' : 'ArrowRight').then(() => b.waitForTimeout(900));
    await b.locator('.view-more').click(); await b.locator('.about-deck .deck-one').first().waitFor(); await b.waitForTimeout(900); await ana.shot('about');
    const A = await b.evaluate(() => { const r = (e) => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y, q.bottom].map(Math.round); }, box = document.querySelector('.about-deck'), mid = [...box.querySelectorAll('.deck-one')].find((e) => Math.abs(r(e)[0] - innerWidth / 2) < 3); return { src: mid?.getAttribute('src'), one: mid && r(mid), dots: [...box.querySelectorAll('.deck-dot')].map(r), words: r(document.querySelector('.about-words')), says: document.querySelector('.about').innerText.includes('2 / 4') }; });
    check(/slide-2\./.test(A.src) && A.dots.length === 4 && A.dots.every((d) => d[1] > A.one[2] && d[2] < A.words[1]) && !A.says, `its details show the slide it stands on, with marks under it ${JSON.stringify(A)}`); await b.locator('.about-back').click(); await b.waitForTimeout(600);
  }
  const up = async (d) => { if (SWAP) { await b.mouse.move(x, y); await b.mouse.wheel(0, d * 120); await b.waitForTimeout(1300); } else await drag(x, y, x - 12, y - d * 170, 1200); };
  await up(1); s = await is(); check(s.on === tall && s.said === '1 / 3', `up is still the next work ${JSON.stringify(s)}`); await until(async () => (await is()).shown, 'the tall one plays'); await b.waitForTimeout(600); await ana.shot('tall'); await up(-1); s = await is(); check(s.on === wide && s.said === '2 / 4', `and back, where it was ${JSON.stringify(s)}`);
  await until(async () => (await inside(wide))?.[0] === '2', 'the page too', 4000); await b.locator(SWAP ? '.beside-play' : '.view-play').click(); await b.waitForTimeout(1000); s = await is(); await ana.shot('hint');
  check(s.full && s.lie === (SWAP ? null : '1'), `Play takes the screen, a wide one lying on a phone ${JSON.stringify(s)}`); await b.waitForTimeout(3400); s = await is(); await ana.shot('full');
  check(!(await b.locator('.wings').count()) && !(await b.locator('.focus-pause').isVisible()) && (await b.locator('.focus-hand').isVisible()), 'nothing of its cover is beside it, and over it the way back, what it is, the hand and the AI');
  const hand = () => b.evaluate(() => { const r = document.querySelector('.focus-hand').getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round).join(); }), stood = await hand(); await b.locator('.focus-hand').click(); await b.waitForTimeout(900); await ana.shot('in-hand'); check(await b.locator('.app[data-focus]').count() === 1 && await hand() === stood && !(await b.locator('.focus-pause').isVisible()), `the hand is in it, where it stood ${stood} ${await hand()}`);
  await b.locator('.focus-hand').click(); await b.waitForTimeout(900); check(await b.locator('.app[data-focus]').count() === 0, 'and out in one press');
  const on = await b.evaluate(() => ['.focus-exit', '.focus-more', '.focus-say'].map((e) => { const r = document.querySelector(e).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width].map(Math.round); }));
  check(SWAP ? on.map(([, , w]) => w).join() === '48,28,28' : on.join(' ') === `${W - 36},38,48 ${W - 36},${H - 38},48 36,${H - 38},48`, `they stand beside it ${on.join(' ')}`);
  const fit = SWAP ? Math.min(W, H * 16 / 9) : Math.min(W, H * 9 / 16); check(Math.abs((SWAP ? s.r[2] : s.r[3] * 9 / 16) - fit) <= 2, `alone it fills it ${s.r}`);
  if (SWAP) await b.mouse.click(W * .9, H / 2); else await drag(W / 2, H * .7, W / 2, H * .4); await b.waitForTimeout(600); s = await is(); check(s.said === '3 / 4' && s.full, `on to the next ${JSON.stringify(s)}`);
  await b.keyboard.press('ArrowLeft'); await b.waitForTimeout(800); check((await is()).said === '2 / 4', 'an arrow key goes back');
  await b.keyboard.press('Escape'); await b.waitForTimeout(1000); s = await is(); check(!s.full && Math.abs(s.r[1] + s.r[3] / 2 - y) <= 2, `Back is its card again, where it stood ${JSON.stringify(s)}`); await ana.shot('back');
  check(!ana.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ana.errors}`); await t.done(); process.exit(0);
} catch (e) { await code(e); }
