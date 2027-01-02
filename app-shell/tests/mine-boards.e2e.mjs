// Mine in the groups the person's agent made, in a real browser over the real worker (web/src/Piles.tsx, Bench.tsx): ungrouped it is by
// month with the line to ask an agent with; grouped, each group under its name after what came last, the name opening all of it.
//   node tests/mine-boards.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8807, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch();
const opt = { viewport: { width: 390, height: 844 }, hasTouch: true };
/** Someone signed in, with a way to ask the API as them. */
const person = async () => {
  const ctx = await browser.newContext(opt), p = await ctx.newPage(); await p.goto(BASE + '/');
  const j = (path, body) => p.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
  await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {});
  const make = async (title, subject = title) => { const r = await j('/api/pages', { title, subject, color: '#23405a', html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#23405a;color:#fff;font:600 32px system-ui}</style></head><body><main>${title}</main></body></html>` }); return r.id ?? fail(`"${title}" was not kept: ${JSON.stringify(r)}`); };
  const get = (path) => p.evaluate(async (path) => (await fetch(path)).json(), path);
  return { ctx, j, get, make };
};
const toMine = async (p) => { await p.locator('.tabs').getByRole('button', { name: 'Mine' }).click(); await p.locator('.mshelves').waitFor({ timeout: 8000 }); await p.waitForTimeout(700); };
const reload = async (p) => { await p.locator('.tabs').getByRole('button', { name: 'Lounge' }).click(); await p.waitForTimeout(700); await toMine(p); await p.waitForTimeout(700); };
const shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/boards-${n}.png` }) : undefined);
/** What an agent's group_tiffins writes (tests/groups.test.ts holds the tool): the same rows, in the same local database. */
const group = (groups) => execSync(`npx wrangler d1 execute DB --local --command "${groups.flatMap(([name, trs], pos) => trs.map((tr) => `INSERT INTO mine_groups (person_id, track_id, name, pos, at) SELECT person_id, id, '${name}', ${pos}, 0 FROM tracks WHERE id = '${tr}';`)).join(' ')}"`, { cwd: CWD, stdio: 'ignore' });
try {
  await up();
  const a = await person(), subjects = ['Koi', 'Golf', 'Tides', 'Bread', 'Moon', 'Rain', 'Owl', 'Wind'];
  for (const s of subjects) await a.make(s);
  await a.make('Kyoto one', 'Kyoto'); await a.make('Kyoto two', 'Kyoto');
  // Two of one tiffin, the second made from the first, as an agent says it (tests/line.test.ts holds the tool).
  const storm = [await a.make('Storm', 'Storm'), await a.make('Storm from the shore', 'Storm')];
  execSync(`npx wrangler d1 execute DB --local --command "UPDATE pages SET remixed_from = '${storm[0]}', remixed_version = 1 WHERE id = '${storm[1]}'"`, { cwd: CWD, stdio: 'ignore' });
  const tr = Object.fromEntries((await a.get('/api/mine/tiffins')).tiffins.map((t) => [t.subject, t.tr]));
  await a.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const p = await a.ctx.newPage(); p.setDefaultTimeout(6000); await p.goto(BASE + '/'); await toMine(p);

  // 1. Ungrouped: the first work stands larger than the rest, and the ask is copied.
  const sizes = await p.locator('.mshelf .pile-front').evaluateAll((es) => es.map((e) => Math.round(e.offsetWidth)));
  if (!(sizes[0] > Math.max(...sizes.slice(1)))) fail(`ungrouped, the first work does not lead (${sizes})`);
  // Past the hands, a work stands small; one last changed in an earlier month stands under that month's name.
  const d1 = (q) => execSync(`npx wrangler d1 execute DB --local --command "${q}"`, { cwd: CWD, stdio: 'ignore' });
  const koi = `(SELECT id FROM pages WHERE track_id = '${tr.Koi}')`;
  d1(`UPDATE pages SET made_at = made_at - 5184000000 WHERE id IN ${koi}; UPDATE page_versions SET at = at - 5184000000 WHERE page_id = ${koi}; UPDATE page_checks SET at = at - 5184000000 WHERE page_id = ${koi}`);
  await p.reload(); await toMine(p);
  if (await p.locator('.mon h3').count() !== 1 || await p.locator('.mon .old').count() !== 1) fail(`a work of an earlier month does not stand small under it (${await p.locator('.mon h3').count()} months, ${await p.locator('.old').count()} small, ${await p.locator('.pile').count()} hands)`);
  d1(`UPDATE pages SET made_at = made_at + 5184000000 WHERE id IN ${koi}; UPDATE page_versions SET at = at + 5184000000 WHERE page_id = ${koi}; UPDATE page_checks SET at = at + 5184000000 WHERE page_id = ${koi}`);
  await p.reload(); await toMine(p);
  await p.locator('.mshelf-ask').tap(); await p.locator('.mshelf-ask', { hasText: 'Copied' }).waitFor({ timeout: 2000 }).catch(() => fail('the ask says nothing of being copied'));
  if (!/my_tiffins[\s\S]*group_tiffins/.test(await p.evaluate(() => navigator.clipboard.readText()))) fail('the ask is not on the clipboard');
  await shot(p, 'wall');

  // One work in its versions is one card on the other, and a tap on it opens that work's own, which leads back to the card.
  const card = p.locator(`.mshelf .cover:has([data-key="${tr.Storm}"])`);
  if (await card.locator('.pile-back').count() !== 1) fail('one work in two versions is not one card with the other behind it');
  await card.locator('.pile-hand').tap(); await p.locator('.tree, .app[data-view]').first().waitFor({ timeout: 6000 }).catch(() => fail('its hand of cards opened nothing')); await p.waitForTimeout(900); await shot(p, 'line');
  await p.evaluate(() => history.back()); await p.locator('.tree, .app[data-view]').first().waitFor({ state: 'detached', timeout: 4000 }).catch(() => fail('the system\'s back did not lead back to Mine'));
  await p.waitForTimeout(700); if (await p.locator('.mgrid').count() || !(await card.count())) fail('leaving it did not lead back to its card');

  // 2. Grouped: what came last, then the groups in their order, then what stands in none; a name says how many it opens.
  group([['Nature', [tr.Koi, tr.Tides, tr.Owl, tr.Kyoto]], ['Play', [tr.Golf]], ['Food', [tr.Bread]], ['Sky', [tr.Moon]], ['Water', [tr.Rain, tr.Wind]]]);
  for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const at = `${size.width}: `; await p.setViewportSize(size); await reload(p); await shot(p, `groups-${size.width}`);
    const names = await p.locator('.mon .mon-all').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label')));
    if (names.join('; ') !== 'Nature, 4; Play, 1; Food, 1; Sky, 1; Water, 2; Other, 1') fail(`${at}the groups are ${names.join('; ')}`);
    if (await p.locator('.mon').evaluateAll((es) => es.some((e) => !e.querySelector('[data-key]')))) fail(`${at}a group stands empty`);
    if (!(await p.locator('.mshelf-ask').count())) fail(`${at}one in no group, and the ask is gone`);

    // 3. A group's name opens all of it, as many as it says; back leads to the shelves.
    const name = p.locator('.mon-all', { hasText: 'Nature' }); await name.scrollIntoViewIfNeeded(); const was = await p.locator('.mshelves').evaluate((e) => e.scrollTop);
    if ((await name.boundingBox()).height < 44) fail(`${at}a group's name is no whole tap`);
    await name.click(); await p.waitForTimeout(500);
    if (await p.locator('.mgrid .mgrid-page > .cover').count() !== 4) fail(`${at}the group opened does not hold its four`);
    await p.evaluate(() => history.back()); await p.locator('.mgrid').waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail(`${at}the system's back did not close the group`));
    if (Math.abs(await p.locator('.mshelves').evaluate((e) => e.scrollTop) - was) > 2) fail(`${at}back did not lead to the same place`);

    // 4. A cover of several lays its chapters out and nothing of its group.
    await p.locator(`.mshelves [data-key="${tr.Kyoto}"]`).first().click(); await p.waitForTimeout(900); await shot(p, `laid-${size.width}`);
    if (await p.locator('.bundle [data-key]').count() !== 2) fail(`${at}the tiffin of two did not lay out its two, and nothing else`);
    await p.keyboard.press('Escape'); await p.locator('.bundle').waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail(`${at}Escape did not put it away`));
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail(`${at}Mine is wider than the screen`);
  }
  console.log('groups ok: by the agent, each under its name, every cover and name a tap away');
} finally {
  await browser.close();
  process.kill(-dev.pid);
}
