// The hand (owner 12-29: one press on a button that is seen, in and out): it stands over a work a link opened as over one opened in the
// Lounge, and it is not drawn down as the rest are.
//   node tests/hand.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8871), { ana, ben, sql } = t;
try {
  const make = async (title, color) => (await ana.j('/api/pages', 'POST', { title, subject: title, color, html: work(title, color, '#fff') })).id, now = Date.now();
  const ids = []; for (const [n, c] of [['Harbour', '#0b0b0b'], ['Meadow', '#f4f1ea'], ['Kiln', '#23405a']]) ids.push(await make(n, c)); ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  const guest = await (await ben.app.context().browser().newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' })).newPage();
  /** The mark of a button against its glass, as they are on the screen: the brightest and the darkest there. */
  const reads = async (p, e) => { const r = await p.locator(e).boundingBox(), shot = (await p.screenshot({ clip: { x: r.x + r.width / 2 - 12, y: r.y + r.height / 2 - 12, width: 24, height: 24 } })).toString('base64'); return p.evaluate(async (b) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))])), x = new OffscreenCanvas(i.width, i.height).getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, l = []; for (let k = 0; k < d.length; k += 4) l.push([.2126, .7152, .0722].reduce((s, w, j) => { const v = d[k + j] / 255; return s + w * (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0)); return (Math.max(...l) + .05) / (Math.min(...l) + .05); }, shot); };
  for (const [who, p] of [['a phone', ana.app], ['a desk', ben.app], ['a phone signed out', guest]]) {
    const is = () => p.evaluate(() => { const b = document.querySelector('.focus-hand'); if (!b) return null; const r = b.getBoundingClientRect(), i = b.querySelector('i'); return { on: b.getAttribute('aria-pressed'), w: Math.round(r.width), x: Math.round(r.x), seen: getComputedStyle(b).opacity + getComputedStyle(i).opacity, hit: b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), focus: Boolean(document.querySelector('.app[data-focus]')) }; });
    const shot = (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${who.replaceAll(' ', '-')}-${n}.png` });
    await p.goto(`${t.BASE}/?p=${ids[1]}`); await p.locator('.focus-hand').waitFor({ timeout: 15000 }); await until(async () => (await is()).hit, 'nothing lies over it'); let h = await is(); await shot('link');
    check(h.on === 'true' && h.focus && h.w >= 56, `${who}, by a link: it is in the hands and the button says so ${JSON.stringify(h)}`); const w = h.w;
    await p.waitForTimeout(4200); h = await is(); await shot('link-later'); check(h.w === w && h.seen === '11' && h.hit, `${who}: later it is as large and as plain ${JSON.stringify(h)}`);
    const both = async (on) => { for (const e of ['.focus-hand', '.focus-exit']) { const c = await reads(p, e); check(c >= 4.5, `${who}, ${on}: ${e} reads on its glass, ${c.toFixed(1)} to 1`); } }; await both('pale');
    await p.locator('.focus-hand').click(); await p.waitForTimeout(900); h = await is(); await shot('out'); await both('pale, out'); check(h && h.on === 'false' && !h.focus && h.w === w, `${who}: one press and it is out ${JSON.stringify(h)}`); check(await p.evaluate(() => document.querySelector('.reel .leaf[data-rel="0"] .card')?.dataset.page) === ids[1], `${who}: on the same work`);
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(1800); check(![undefined, ids[1]].includes(await p.evaluate(() => document.querySelector('.reel .leaf[data-rel="0"] .card')?.dataset.page)), `${who}: and the next is a turn away`); await p.waitForTimeout(4000); h = await is(); await shot('next-later'); await both('the next'); check(h.w === w && h.seen === '11', `${who}: over it too it stays whole ${JSON.stringify(h)}`);
    await p.locator('.focus-hand').click(); await p.waitForTimeout(700); h = await is(); check(h.on === 'true' && h.focus && h.w === w, `${who}: one press is in ${JSON.stringify(h)}`); await p.locator('.focus-exit').click(); await p.waitForTimeout(900);
    check(await p.locator(`.face[data-face="${p === ana.app ? 'profile' : 'lounge'}"][data-on]`).count() === 1 && !(await p.locator('.reel, .app[data-focus]').count()), `${who}: Back is where the work lives, the Lounge or their Mine`);
  }
  check(![ana, ben].flatMap((x) => x.errors).filter((e) => !/sandboxed/.test(e)).length, 'no error in the app'); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await t.done(); process.exit(1); }
