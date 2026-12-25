// The journal (Squirrel) end to end in a real browser: build the app, run the worker (wrangler dev) and drive it.
//   npm run e2e:squirrel        (SHOTS=<dir> to keep screenshots)
// A token drops a note and a photo, an agent's draft with no source is refused, a sourced one is kept, the person sorts an
// item on the journal page itself (window.tiffin.command through the app), approving spends nothing with no voice key,
// and what they dropped in plays back to them alone.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8797, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, SHOTS = process.env.SHOTS;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', 'src/worker.ts', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`, '--var', 'ELEVENLABS_API_KEY:'], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/squirrel-${name}.png` }); } };
// A real JPEG: the browser draws one.
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const j = (path, method = 'GET', body) => app.evaluate(async ({ path, method, body }) => { const r = await fetch(path, { method, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; }, { path, method, body });
  // Signed in as a fresh test person, once the app's own first asks have settled.
  await app.waitForLoadState('networkidle');
  const steps = [await j('/auth/test', 'POST', {}), await j('/api/age', 'POST', { year: 1990 }), await j('/api/join', 'POST', {})];
  if (steps.some((x) => x.status !== 200)) fail('sign in: ' + JSON.stringify(steps));
  const jpeg = await app.evaluate(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#2d5b73'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#e8c07d'; g.fillRect(0, 120, 320, 80); return c.toDataURL('image/jpeg', 0.8).split(',')[1]; });

  // 1. A token, shown once; the list never carries it.
  const minted = await j('/api/ingest/tokens', 'POST', { name: 'e2e shortcut' });
  const token = minted.body?.token ?? fail('mint: ' + JSON.stringify(minted));
  if (JSON.stringify((await j('/api/ingest/tokens')).body).includes(token)) fail('the token list carries the token');
  const drop = async (kind, body) => { const r = await fetch(`${BASE}/api/ingest/${kind}`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  const at = new Date(Date.now() - 60_000).toISOString();
  const note = await drop('note', { capturedAt: at, text: 'The long way home by the river.', idem: 'n-1' });
  if (note.status !== 201) fail('note: ' + JSON.stringify(note));
  if ((await drop('note', { capturedAt: at, text: 'The long way home by the river.', idem: 'n-1' })).body.itemId !== note.body.itemId) fail('the same note twice was two items');
  const pic = await drop('photo', { capturedAt: at, caption: 'the river', photo: { base64: jpeg, type: 'image/jpeg' } });
  if (pic.status !== 201) fail('photo: ' + JSON.stringify(pic));

  // 2. What was dropped in plays back to its owner alone.
  const own = await app.evaluate(async (id) => { const r = await fetch(`/api/squirrel/items/${id}/media`); return { status: r.status, type: r.headers.get('content-type'), n: (await r.arrayBuffer()).byteLength }; }, pic.body.itemId);
  if (own.status !== 200 || own.type !== 'image/jpeg' || own.n !== Buffer.from(jpeg, 'base64').length) fail('owner media: ' + JSON.stringify(own));
  for (const h of [{}, { authorization: 'Bearer ' + token }]) if ((await fetch(`${BASE}/api/squirrel/items/${pic.body.itemId}/media`, { headers: h, redirect: 'manual' })).status !== 404) fail('media reached without the owner\'s session');

  // 3. The agent's draft (by the token): numbered, refused whole without a source, kept with one.
  const today = await (await fetch(`${BASE}/api/issues/today/items`, { headers: { authorization: 'Bearer ' + token } })).json();
  await fetch(`${BASE}/api/issues/today/draft`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ compile: true }) });
  const items = (await (await fetch(`${BASE}/api/issues/today/items`, { headers: { authorization: 'Bearer ' + token } })).json()).items;
  const byId = Object.fromEntries(items.map((i) => [i.id, i])), n = byId[note.body.itemId], p = byId[pic.body.itemId];
  if (!n?.number || !p?.number || today.items.length !== 2) fail('numbering: ' + JSON.stringify(items));
  const ref = (i, label) => ({ kind: i.kind, itemId: i.id, number: i.number, label, at: i.capturedAt });
  const two = (x) => String(x.number).padStart(2, '0');
  const draft = (refs) => fetch(`${BASE}/api/issues/today/draft`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({
    title: 'By the river', decisions: [{ itemId: n.id, intent: 'lead', category: 'A', reason: 'the day', confidence: 0.9, sourceRefs: refs }, { itemId: p.id, intent: 'support', category: 'B', reason: 'the place', confidence: 0.8, insight: 'The water at dusk.', sourceRefs: [ref(p, 'river photo')] }],
    essay: { draft: `Home the long way [[#${two(n)}]]. The water held the light [[#${two(p)}]].`, lang: 'en' } }) });
  const bad = await draft([]);
  if (bad.status !== 422 || (await bad.json()).error !== 'SOURCE_REQUIRED') fail('a draft with no source was not refused 422');
  const good = await draft([ref(n, 'river note')]);
  if (good.status !== 200) fail('draft: ' + good.status + ' ' + (await good.text()));
  const issueId = (await good.json()).issueId;

  // 4. The person sorts on the journal page itself: its C goes through window.tiffin.command and the app.
  const journal = await j('/api/squirrel/journal', 'POST', {});
  const pageId = journal.body?.page ?? fail('journal: ' + JSON.stringify(journal));
  await app.goto(BASE + '/?p=' + pageId);
  const page = app.frameLocator(`.player-stage iframe[src^="/play/${pageId}?"]`);
  await page.locator('.nums button').first().waitFor({ timeout: 15000 }).catch(() => fail('the journal page did not draw the issue'));
  await shot(app, 'drafted');
  // Out of focus a tap on a page is the way in and the page hears none of it (docs/INTERACTION_SPEC.md): go in first.
  await page.locator('.nums button').first().click();
  await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 5000 }).catch(() => fail('the journal page did not go into focus'));
  await app.waitForTimeout(800); // the card grows to the stage; a tap lands where it settles
  await page.locator(`.nums button:has-text("#${two(p)}")`).click();
  const said = app.waitForResponse((r) => r.url().endsWith(`/api/pages/${pageId}/command`), { timeout: 10000 }).catch(() => null);
  await page.locator('.abc [data-c="C"]').click();
  if ((await said)?.status() !== 200) fail('the page\'s command was not answered 200');
  await shot(app, 'sorted');
  const sorted = async () => (await j(`/api/issues/${issueId}`)).body.items.find((x) => x.itemId === p.id)?.category;
  for (let k = 0; k < 20 && (await sorted()) !== 'C'; k++) await app.waitForTimeout(250);
  if ((await sorted()) !== 'C') fail('the page\'s C did not reach the issue');
  // 5. Approve: with no voice key it is refused before any spend, and the page says why.
  await page.locator('.go').click();
  await page.locator('.est b').waitFor({ timeout: 10000 }).catch(() => fail('the page did not say why approving was refused'));
  await shot(app, 'approve-refused');
  const log = (await j(`/api/issues/${issueId}/events?after=0`)).body.events.map((e) => `${e.actor} ${e.op}`);
  if (!log.includes('agent draft') || !log.includes('person triage.set') || log.some((x) => x.startsWith('worker tts'))) fail('events: ' + log.join(', '));
  console.log('squirrel e2e ok:', log.join(' · '));
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
