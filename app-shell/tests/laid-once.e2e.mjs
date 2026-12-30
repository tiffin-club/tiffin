/*
 * One page all the way on a phone: from its card to its own screen, to the whole one, into the hands and home again a work is laid out once. Laid out
 * anew, what draws on a canvas is made again just as Play is pressed, and for a moment there is nothing to see. `npm run build` first; by the `phones` job.
 */
import { check, two } from './two.mjs';

const t = await two(8814), { ana, ben, sql, BASE } = t, p = ana.app;
const html = (n, c) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${n}</title><style>html,body{margin:0;height:100%;background:${c};color:#fff;font:600 30px Georgia,serif}</style></head><body><h1>${n}</h1><script>window.__r=[];addEventListener('resize',function(){__r.push(innerWidth+'x'+innerHeight)});window.__id=Math.random()</script></body></html>`;
/** The frame of this work that is seen: its size as it is laid out, how often that has changed, which one it is, and how wide it is on the screen. */
const seen = async (id) => { for (const f of p.frames()) if (f.url().includes(`/play/${id}`)) { const w = await (await f.frameElement()).evaluate((x) => (getComputedStyle(x).visibility === 'visible' ? Math.round(x.getBoundingClientRect().width) : 0)); if (w) return { w, ...await f.evaluate(() => ({ size: `${innerWidth}x${innerHeight}`, anew: window.__r.length, id: window.__id })) }; } return null; };
const rest = () => p.waitForTimeout(900);
try {
  const ids = []; for (const [n, c] of [['Harbour', '#22605a'], ['Night tram', '#2b2f6b']]) ids.push((await ben.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: html(n, c) })).id);
  ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${Date.now() - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  const own = (await ana.j('/api/pages', 'POST', { title: 'Levain', subject: 'Levain', color: '#8a5a2b', html: html('Levain', '#8a5a2b') })).id;
  await p.goto(BASE + '/'); await p.waitForTimeout(3000);
  const walks = async (what, id, was) => {
    const same = async (where, w) => { const is = await seen(id); check(is && is.id === was.id && is.size === '390x776' && is.anew === 0 && is.w === w, `${what}, ${where}: the same frame, laid out as it was ${JSON.stringify(is)}`); };
    await same('its own screen', 366); await p.locator('.view-play').first().click(); await rest(); await same('the whole screen', 390);
    await p.locator('.focus-hand').click(); await rest(); await same('in the hands', 390);
    await p.locator('.focus-exit').click(); await rest(); await same('back', 366);
  };
  const lead = (await p.locator('.work .card').first().getAttribute('data-page')), grid = await seen(lead);
  await p.locator('.work .card').first().click(); await p.locator('.view-play').first().waitFor(); await rest(); await walks('from the Lounge', lead, grid);
  await p.locator('.view-back').click(); await rest(); const home = await seen(lead); check(home.id === grid.id && home.anew === 0, `and home in its card ${JSON.stringify(home)}`);
  await p.getByRole('button', { name: 'Mine' }).or(p.getByRole('tab', { name: 'Mine' })).first().click(); await rest();
  await p.locator(`[data-page="${own}"]:visible, .mshelf button[aria-label*="Levain"]:visible`).first().click(); await p.locator('.view-play:visible').first().waitFor(); await rest(); await walks('from Mine', own, await seen(own));
  check(!ana.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ana.errors}`);
  console.log('all ok'); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await t.done(); process.exit(1); }
