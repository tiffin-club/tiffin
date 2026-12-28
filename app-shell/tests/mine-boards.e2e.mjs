// Mine as the boards the person's agent made, in a real browser over the real worker (web/src/Boards.tsx): ungrouped it is a wall
// with the line to ask an agent with; grouped, boards of one size, each cover and each name a tap away, a page beside for more.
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
  if (!(sizes[0] > Math.max(...sizes.slice(1))) || await p.locator('.mboard').count()) fail(`ungrouped, the first work does not lead (${sizes})`);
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

  // One work in its versions is one card on the other: its name plays the latest with its line under it, and nothing beside it; its picture plays the latest.
  const card = p.locator(`.mshelf .cover:has([data-key="${tr.Storm}"])`), line = p.getByRole('region', { name: 'Versions' }), on = () => line.locator('[aria-checked=true]').getAttribute('data-at');
  const calls = async () => { if (!(await p.locator('.app[data-back]').count())) await p.locator('.focus-more').click(); await p.locator('.app[data-back] .rail').waitFor({ timeout: 4000 }); await p.waitForTimeout(500); };
  // Its picture is a hand of cards, the latest in front: a tap on it brings its line.
  if (await card.locator('.pile-back').count() !== 1) fail('one work in two versions is not one card with the other behind it');
  await card.locator('.pile-hand').tap(); await line.waitFor({ timeout: 6000 }).catch(() => fail('what lies behind it did not bring its line')); await p.waitForTimeout(700); await shot(p, 'line');
  if (await line.getByRole('radio').count() !== 2 || await on() !== `${storm[1]}@1`) fail('the line is not both, standing on the latest');
  await p.keyboard.press('Escape'); await line.waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail('Escape did not put the line away'));
  // Versions opened from a hand of cards: put away, Mine is there again.
  await p.locator('.app[data-focus]').waitFor({ state: 'detached', timeout: 4000 }).catch(() => fail('Escape did not lead back to Mine')); await p.waitForTimeout(500);
  await card.locator('.pile-play').tap(); await p.locator('.app[data-focus]').waitFor({ timeout: 5000 }).catch(() => fail('Play did not play'));
  // As it plays, its versions are on the rail where chapters would be; one played from there is still of Mine, with the same button.
  const versions = p.locator('.rail').getByRole('button', { name: 'Versions' });
  await p.waitForTimeout(900); await calls(); if (await p.locator('.rail').getByRole('button', { name: 'Chapters' }).count()) fail('one work in its versions has chapters on the rail'); await shot(p, 'plays');
  const size = await versions.boundingBox(); if (!size || size.width < 44 || size.height < 44) fail(`its versions are not a whole tap on the rail: ${JSON.stringify(size)}`);
  await versions.click(); await line.waitFor({ timeout: 4000 }).catch(() => fail('the rail did not bring its versions')); await p.waitForTimeout(500);
  await line.locator(`[data-at="${storm[0]}@1"]`).click(); await p.waitForFunction((id) => document.querySelector(`.pages iframe[src*="${id}"]`), storm[0], { timeout: 6000 }).catch(() => fail('the version before did not play'));
  await p.waitForTimeout(900); await versions.click(); await line.waitFor({ state: 'detached', timeout: 4000 }).catch(() => fail('its versions on the rail do not put the line away'));
  await versions.click(); await line.waitFor({ timeout: 4000 }).catch(() => fail('the version before has lost its versions')); if (await on() !== `${storm[0]}@1`) fail('the version before is not what plays');
  await p.keyboard.press('Escape'); await line.waitFor({ state: 'detached', timeout: 3000 });
  await p.locator('.focus-exit').click(); await p.waitForTimeout(900);
  if (await p.locator('.mgrid').count() || !(await card.count())) fail('leaving it did not lead back to its card');
  // Over all of them laid out, leaving the work leads back to them.
  await p.locator('.mshelf-more').tap(); await p.locator('.mgrid .cover[data-pile] .cover-all').tap(); await line.waitFor({ timeout: 6000 });
  await p.keyboard.press('Escape'); await p.locator('.app[data-focus]').waitFor({ state: 'detached', timeout: 4000 }).catch(() => fail('Escape did not lead back to the grid')); await p.waitForTimeout(900); if (!(await p.locator('.mgrid').count())) fail('leaving the versions closed the grid too');
  await p.keyboard.press('Escape'); await p.locator('.mgrid').waitFor({ state: 'detached', timeout: 3000 });

  // 2. Grouped: what came last, the groups in their order, what stands in none; one size, whole on the screen, nothing scrolls down.
  group([['Nature', [tr.Koi, tr.Tides, tr.Owl, tr.Kyoto]], ['Play', [tr.Golf]], ['Food', [tr.Bread]], ['Sky', [tr.Moon]], ['Water', [tr.Rain, tr.Wind]]]);
  await reload(p); await shot(p, 'boards');
  const names = await p.locator('.mboard-name b').allTextContents();
  if (names.slice(0, 3).join() !== 'New,Nature,Play') fail(`the boards are ${names.join()}`);
  const box = await p.locator('.mboards-page').first().locator('.mboard').evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), r.bottom <= innerHeight + 1]; }));
  if (box.some(([w, h, whole]) => Math.abs(w - box[0][0]) > 1 || Math.abs(h - box[0][1]) > 1 || !whole)) fail(`the boards are not of one size and whole: ${JSON.stringify(box)}`);
  if (await p.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1)) fail('Mine scrolls down');
  if (!(await p.locator('.mshelf-ask').count())) fail('one in no group, and the ask is gone');

  // 3. A page beside by its button, and what stands in none on the last board.
  await p.getByRole('button', { name: 'Page 2' }).tap(); await p.waitForTimeout(900);
  await p.locator('.mboard-name', { hasText: 'Other' }).waitFor({ timeout: 3000 }).catch(() => fail('what stands in no group has no board'));
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(900);

  // 4. A board's name opens it whole; back leads to the boards.
  await p.locator('.mboard-name', { hasText: 'Nature' }).tap(); await p.waitForTimeout(500);
  if (await p.locator('.mgrid .mgrid-page > .cover').count() !== 4) fail('the board opened does not hold its four');
  await p.evaluate(() => history.back()); await p.locator('.mgrid').waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail('the system\'s back did not close the board'));

  // 5. A cover of several lays its chapters out with its group around it; one plays, and leaving it comes back to the boards.
  const nature = p.locator('.mboard[aria-label="Nature"]');
  await nature.locator(`[data-key="${tr.Kyoto}"]`).tap(); await p.waitForTimeout(900); await shot(p, 'laid');
  if (await p.locator('.mgrid-page > .cover').count() !== 2) fail('the tiffin of two did not lay out');
  const beside = (await p.locator('.mgrid-beside .cover-name').allTextContents()).sort().join();
  if (beside !== 'Koi,Owl,Tides') fail(`around it stand ${beside}, not its group`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await nature.locator(`[data-key="${tr.Owl}"]`).tap(); await p.locator('.app[data-focus]').waitFor({ timeout: 5000 }).catch(() => fail('a cover of one did not play'));
  await p.waitForTimeout(900); await p.evaluate(() => history.back()); await p.waitForTimeout(900);
  if (!(await p.locator('.mboard').count()) || await p.locator('.mgrid').count()) fail('leaving it did not lead back to the boards');
  console.log('boards ok: grouped by the agent, one size, every cover and name a tap away');
} finally {
  await browser.close();
  process.kill(-dev.pid);
}
