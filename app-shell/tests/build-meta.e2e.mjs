// What a work took to make (web/src/Build.tsx) on its own screens, in a real browser on the real worker: one line where its maker said it, the rest and
// what Est. means under a press, and nothing at all on a work that says nothing.
//   vite build && node tests/build-meta.e2e.mjs        (SHOTS=<dir> to keep screenshots, ONLY=phone|wide for one)
import { createRequire } from 'node:module';
import { chat, read } from './_host/chat.mjs';
import { check, two, until, work } from './two.mjs';
const t = await two(8903), SAID = { active_time_min: 76, total_tokens: 335_800_000, cache_hit_pct: 98.57, est_cost_usd: 173.3, threads: 12, pricing_basis: 'API standard rate estimate (excl. image/audio/hosting)', note: 'Built over one weekend, one thread per screen' };
try {
  const put = async (title, more = {}) => { const html = work(title, '#1F4B5A', '#F4EBD9'), r = await t.ana.j('/api/pages', 'POST', { title, subtitle: 'A small boat goes out and comes back', subject: title, color: '#1F4B5A', html, ...await t.front(html), ...more }); return r.id; };
  const ids = { with: await put('Harbour Light', { build_meta: SAID }), none: await put('Quiet Harbour') };
  t.sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1`);
  for (const [who, name] of [[t.ana, 'phone'], [t.ben, 'wide']]) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    const p = who.app, line = p.locator('[data-took]'), wide = name === 'wide', shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${n}.png` }); };
    for (const look of ['dark', 'light']) for (const [is, id] of Object.entries(ids)) {
      await p.evaluate((l) => localStorage.setItem('tiffin.look', l), look);
      // On a phone its Details lie over it as it plays; on a wide screen they stand beside it, come to from its card.
      if (wide) { await p.goto(t.BASE + '/'); const card = p.locator('.work', { hasText: is === 'with' ? 'Harbour Light' : 'Quiet Harbour' }).locator('.card').first(); await card.waitFor(); await p.waitForTimeout(900); await card.click(); }
      else { await p.goto(`${t.BASE}/?p=${id}`); await p.locator('.focus-more').first().click({ timeout: 15_000 }); }
      await p.locator('.beside .beside-meta').waitFor(); await p.waitForTimeout(1200); await shot(`${look}-${is}`);
      if (is === 'none') { check(await line.count() === 0 && await p.locator('.build-more, .est').count() === 0, `${name}, ${look}: a work that says nothing shows nothing`); continue; }
      const b = await line.boundingBox(), size = p.viewportSize();
      check(/1h 16m/.test(await line.innerText()) && /Est\.\s*\$173\.30/.test(await line.innerText()), `${name}, ${look}: how long, and its cost as an estimate`);
      check(b.height >= 44 && b.x + b.width <= size.width - 16 && await line.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${name}, ${look}: whole, and as high as a finger needs (${Math.round(b.width)}x${Math.round(b.height)})`);
      await line.focus(); await p.keyboard.press('Enter'); const more = p.locator('.build-more'); await more.waitFor(); await p.waitForTimeout(500); await shot(`${look}-${is}-open`);
      const words = await more.innerText(); for (const w of ['335.8M', '98.6%', '12', SAID.note, SAID.pricing_basis, 'not a bill']) check(words.includes(w), `${name}, ${look}: ${w}`);
      const m = await more.boundingBox(), foot = await p.locator('.about-four, .beside-acts, .beside-foot').first().boundingBox().catch(() => null);
      check(m.x >= 0 && m.x + m.width <= size.width && (!foot || m.y + m.height <= foot.y), `${name}, ${look}: it covers none of the buttons under it`);
      await line.click(); await until(async () => await more.count() === 0, 'closed by a second press');
    }
    check(!who.errors.length, `${name}: no error in the app ${who.errors}`);
  }
  // The card in a chat says how long beside its counts, and only there: a cost needs its Est., which a card has no room to explain.
  const { chromium } = createRequire(import.meta.url)('playwright'), HOME = 'https://tiffin.test', { cards, APP_URI } = await read('connector/card.ts'), view = cards(HOME).find((c) => c.uri === APP_URI);
  const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  try {
    for (const took of ['1h 16m', undefined]) {
      const page = { title: 'Harbour Light', url: `${HOME}/?p=pg_000000000001`, html: work('Harbour Light', '#1F4B5A', '#F4EBD9'), data: null, mine: {}, stamp: 'd.1', version: 1, counts: { likes: 12, comments: 3 }, ...(took ? { took } : {}) }, ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      await ctx.exposeFunction('tool', () => ({ structuredContent: page })); await ctx.route(HOME + '/**', (r) => r.fulfill({ status: 404, body: '' }));
      const c = await chat(ctx, view, { result: { structuredContent: { page: 'pg_000000000001', title: page.title } } }), nums = c.view.locator('.nums');
      await until(async () => /12/.test(await nums.innerText()), 'the counts on the card');
      const says = (await nums.innerText()).split(/\s*\n\s*/).filter(Boolean).join('|'); check(says === ['12', '3', took].filter(Boolean).join('|'), `a card in a chat, ${took ? 'with' : 'none'}: ${says}`);
      await ctx.close();
    }
  } finally { await b.close(); }
} finally { await t.done(); }
