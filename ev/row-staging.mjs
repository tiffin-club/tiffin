// Works of staging's Lounge as staging gives them to a chat (/mcp/play), played in the row's card of the same commit. Reads only.
import { ROOT, OUT, chat, EAR, launch, pickers, PICK_APP_URI } from './lib.mjs';
const S = 'https://staging.tiffin.club', b = await launch(), view = pickers(S).find((p) => p.uri === PICK_APP_URI);
console.log('release', (await (await fetch(S + '/api/health')).json()).release);
const feed = (await (await fetch(S + '/api/feed?tab=lounge')).json()).pages.filter((p) => /^pg_/.test(p.id)).slice(0, 14);
let shots = 0;
const one = async (p) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await ctx.addInitScript(EAR);
  try {
    const c = await chat(ctx, view, { modes: ['inline', 'fullscreen'], result: { structuredContent: { works: [{ page: p.id, title: p.title, maker: p.maker?.name, color: p.color, url: `${S}/?p=${p.id}` }] } } });
    await c.view.locator('.play').first().click(); await c.view.locator('#stage iframe.on').waitFor({ timeout: 20000 }); await c.page.waitForTimeout(3500);
    const f = async () => (await c.view.locator('#stage iframe').last().elementHandle()).contentFrame(), ear = async () => (await f()).evaluate(() => window.__ear?.());
    await (await f()).locator('body').click({ position: { x: 195, y: 330 }, timeout: 5000 }).catch(() => {}); await c.page.waitForTimeout(1500);
    const quiet = await ear(), button = c.view.getByRole('button', { name: 'Sound', exact: true }), has = await button.count(), n = has ? ++shots : 0;
    if (n && n <= 3) await c.page.screenshot({ path: `${OUT}/row-staging-${n}-silent.png` });
    let on = null; if (has) { await button.click(); for (let i = 0; i < 20 && !(on?.on); i++) { await c.page.waitForTimeout(200); on = await ear(); } if (n <= 3) await c.page.screenshot({ path: `${OUT}/row-staging-${n}-on.png` }); }
    console.log(JSON.stringify({ id: p.id, title: p.title, button: Boolean(has), heardBefore: quiet?.on, heardAfter: on?.on ?? null, shot: n && n <= 3 ? n : null }));
  } catch (e) { console.log(JSON.stringify({ id: p.id, title: p.title, error: String(e.message).split('\n')[0] })); }
  await ctx.close();
};
for (let i = 0; i < feed.length; i += 4) await Promise.all(feed.slice(i, i + 4).map(one));
await b.close();
