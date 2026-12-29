// The line of a work in an AI app's message, in a real browser (src/connector/view.ts LINE): opened over the stage, walked by
// taps and by arrows, a work of it brought up in place, and a spin-off asked for in the chat from the step they stand on.
//   node tests/line-chat.e2e.mjs        (SHOTS=<dir> to keep screenshots, PICS=<dir of 0.webp…> for pictures)
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { chat, read } from './_host/chat.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const HOME = 'https://tiffin.test', { SHOTS, PICS } = process.env;
const { cards, APP_URI } = await read('connector/card.ts'), { pickers, PICK_APP_URI } = await read('connector/picker.ts'), { withBridge } = await read('play/bridge.ts');
const card = cards(HOME).find((p) => p.uri === APP_URI), row = pickers(HOME).find((p) => p.uri === PICK_APP_URI);
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const until = async (what, f, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await f().catch(() => false)) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('never came: ' + what); };
const pics = PICS && existsSync(PICS) ? readdirSync(PICS).sort().map((f) => readFileSync(`${PICS}/${f}`)) : [];
const html = (is, n = 0) => withBridge(`<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body data-is="${is}" style="margin:0;height:100vh;background:#223 url(${HOME}/pic/${n}) center/cover"><button id="b" style="margin:24px;width:88px;height:48px">0</button><script>var n=0;b.onclick=function(){b.textContent=++n}</script></body></html>`);

const step = (page_id, version, title, col, r, more = {}) => ({ page_id, version, handle: version ? `${page_id}@${version}` : page_id, title, at: Date.UTC(2026, 11, 20 + col), current: false, changed: null, made_from: null, open: true, col, row: r, picture: `${HOME}/pic/${(col + r) % 5}`, ...(version ? { by: 'app:Claude' } : {}), ...more });
const A = 'pg_00000000000a', B = 'pg_00000000000b', C = 'pg_00000000000c', D = 'pg_00000000000d', E = 'pg_00000000000e', F = 'pg_00000000000f';
const own = { at: `${A}@3`, more: 0, nodes: [
  step(A, 1, 'Harbour', 0, 0), step(A, 2, 'Harbour', 1, 0, { changed: 'The tide comes in' }), step(A, 3, 'Harbour', 2, 0, { changed: 'A lighthouse that turns with the hour', current: true }),
  step(B, 1, 'Harbour at night', 2, 1, { made_from: `${A}@2` }), step(B, 2, 'Harbour at night', 3, 1, { changed: 'The moon has a path', current: true }),
  step(C, null, 'Harbour under snow', 3, 2, { made_from: `${A}@3`, maker: 'mina', current: true, open: undefined }) ] };
const lounge = { at: C, more: 0, nodes: [step(C, null, 'Harbour under snow', 0, 0, { maker: 'mina', current: true }), step(D, null, 'Snow, for two', 1, 1, { maker: 'theo', current: true, made_from: C })] };
const mine = { [A]: { title: 'Harbour', html: html('a', 2), stamp: 'a.1', version: 3, line: own }, [B]: { title: 'Harbour at night', html: html('b', 3), stamp: 'b.1', version: 2, line: { ...own, at: `${B}@2` } } };
/** Theirs, made from a work they came to by its link: alone in its line, which names that one. */
const linked = { at: `${E}@1`, more: 0, from: { id: F, title: 'Harbour at noon' }, nodes: [step(E, 1, 'Harbour at dusk', 0, 0, { made_from: F, words: 'Make it later in the day', changed: 'The sun goes down', current: true })] };
mine[E] = { title: 'Harbour at dusk', html: html('e', 2), stamp: 'e.1', version: 1, line: linked };
const open = { [C]: { page: C, html: html('c', 4), data: null, line: lounge }, [D]: { page: D, html: html('d', 1), data: null, line: { ...lounge, at: D } } };

const browser = await chromium.launch();
const opened = async (view, result, gives, size) => {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.exposeFunction('tool', ({ name, arguments: a }) => (mine[a.page] && name === 'open_page' ? { structuredContent: a.have === mine[a.page].stamp ? { same: a.have } : { url: `${HOME}/?p=${a.page}`, data: null, mine: {}, ...mine[a.page] } } : { isError: true, content: [] }));
  await ctx.route(HOME + '/**', (r) => {
    const path = new URL(r.request().url()).pathname, of = /^\/mcp\/play\/(\w+)$/.exec(path)?.[1], n = Number(/^\/pic\/(\d)$/.exec(path)?.[1]), headers = { 'access-control-allow-origin': '*' };
    if (of) return open[of] ? r.fulfill({ headers, json: open[of] }) : r.fulfill({ status: 404, headers, json: {} });
    return pics[n] ? r.fulfill({ contentType: 'image/webp', headers, body: pics[n] }) : r.fulfill({ contentType: 'image/svg+xml', headers, body: `<svg xmlns="http://www.w3.org/2000/svg" width="5" height="8"><rect width="5" height="8" fill="hsl(${n * 70} 40% 40%)"/></svg>` });
  });
  return chat(ctx, view, { result: { structuredContent: result }, ...gives });
};
const is = (v) => v.frameLocator('#stage iframe >> nth=-1').locator('body').getAttribute('data-is'), heard = async (c) => (await c.said('ui/update-model-context')).at(-1)?.content[0].text ?? '';
const chosen = (v) => v.locator('.step[aria-checked=true]').getAttribute('aria-label'), way = (v) => v.getByRole('button', { name: 'The line of this work' });
/** The card's own way in: More under the work, in the message. */
const spread = async (v) => {
  if ((await v.locator('html').getAttribute('data-mode')) === 'fullscreen') await v.getByRole('button', { name: 'Back', exact: true }).click();
  const more = v.getByRole('button', { name: 'More', exact: true }); if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  await v.getByRole('button', { name: 'Versions and spin-offs' }).click(); await v.locator('.line').waitFor();
  if (await v.locator('html').evaluate((h) => !h.hasAttribute('data-inn'))) await until('beside the chat', async () => (await v.locator('html').getAttribute('data-mode')) === 'fullscreen');
};
const shot = async (c, name) => { if (SHOTS) { await c.page.waitForTimeout(600); await c.page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
/** Every control whole, 44 px to a finger, and nothing over the edge of the view. */
const fits = async (v, what) => same(await v.locator('html').evaluate(() => {
  const W = innerWidth, H = innerHeight, bad = [];
  for (const b of document.querySelectorAll('.line .do button, #bar button, #back, .step')) {
    if (!b.offsetParent) continue;
    const r = b.getBoundingClientRect(), step = b.classList.contains('step'), w = r.width + (step ? 12 : 0), h = r.height + (step ? 26 : 0);
    if (w < 44 || h < 44) bad.push(['small', b.textContent, w, h]);
    if (!step && (r.left < 0 || r.right > W + 0.5 || r.bottom > H + 0.5)) bad.push(['out', b.textContent]);
  }
  const shot = document.querySelector('.shot').getBoundingClientRect(); if (shot.height < 120) bad.push(['picture', shot.height, H, document.querySelector('#stage').offsetHeight]);
  return bad;
}), [], what);
try {
  await Promise.all([
    ...[['wide', { width: 1200, height: 860 }, {}], ['phone', { width: 390, height: 844 }, { theme: 'dark' }], ['small', { width: 375, height: 667 }, {}]].map(async ([name, size, gives]) => {
      const c = await opened(card, { page: A, title: 'Harbour' }, gives, size), v = c.view;
      await until('the page playing', async () => (await is(v)) === 'a');
      await spread(v);
      same([await v.locator('.step').count(), await chosen(v), await v.locator('.map path').count(), await v.locator('.map path[data-way]').count()], [6, 'Harbour, version 3: A lighthouse that turns with the hour', 5, 2], 'the line, at what plays');
      await until('the agent told', async () => (await heard(c)).includes(`They have its line open, at ${A}@3.`));
      await fits(v, name); await shot(c, `line-${name}`);
      // By a tap, and by the arrows of a keyboard or a remote.
      await v.getByRole('radio', { name: 'Harbour at night, version 1' }).click();
      same([await v.locator('.told strong').textContent(), await v.locator('.told span').textContent(), await v.getByRole('button', { name: 'Play', exact: true }).count()], ['Harbour at night', 'Made from Harbour, version 2', 0], 'a version that is not the one playing');
      await v.locator('.step[aria-checked=true]').press('ArrowLeft'); same(await chosen(v), 'Harbour, version 2: The tide comes in', 'back to where it left');
      await until('told where they stand', async () => (await heard(c)).includes(`made_from ${A}@2 `));
      if (name === 'wide') {
        // Escape closes the line alone.
        await v.locator('.step[aria-checked=true]').press('Escape');
        same([await v.locator('.line').count(), await v.locator('html').getAttribute('data-mode')], [0, 'fullscreen'], 'the line closed alone');
        await spread(v); await v.getByRole('radio', { name: 'Harbour, version 2' }).click();
      }
      await v.getByRole('button', { name: 'Spin off from here' }).click();
      await until('asked in the chat', async () => (await c.said('ui/message')).at(-1)?.content[0].text === `Make me a spin-off of tiffin ${A}@2, as a new private page`);
      await until('back to the work while it is made', async () => (await v.locator('.line').count()) === 0);
      await until('in their hands', async () => { await v.frameLocator('#stage iframe').locator('#b').click(); return (await v.frameLocator('#stage iframe').locator('#b').textContent()) !== '0'; });
      // Another work of the line, theirs and then someone else's, comes up in place.
      await spread(v); await v.getByRole('radio', { name: 'Harbour at night, version 2' }).click(); await v.getByRole('button', { name: 'Play', exact: true }).click();
      await until('another of theirs', async () => (await is(v)) === 'b' && (await v.locator('#under .name').textContent()) === 'Harbour at night');
      await spread(v); await v.getByRole('radio', { name: 'Harbour under snow, by mina' }).click();
      same(await v.getByRole('button', { name: 'Spin off from here' }).count(), 0, 'no spin-off where its maker lets none');
      await v.locator('.step[aria-checked=true]').click();
      await until('someone else\'s', async () => (await is(v)) === 'c' && (await v.locator('#under .said').textContent()) === '');
      await until('told whose', async () => (await heard(c)).startsWith(`The person is watching ${C}, a work in the Lounge.`));
      await v.getByRole('button', { name: 'Back' }).click();
      await until('the message has its own page again', async () => (await is(v)) === 'a' && (await v.locator('#under .name').textContent()) === 'Harbour');
      await c.page.context().close();
    }),
    (async () => {
      const c = await opened(row, { works: [{ page: C, title: 'Harbour under snow', maker: 'mina', template: true, url: `${HOME}/?p=${C}`, cover: `${HOME}/pic/4` }] }, {}, { width: 390, height: 844 }), v = c.view;
      await v.getByRole('button', { name: 'Play Harbour under snow' }).click(); await until('the work playing', async () => (await is(v)) === 'c');
      await way(v).click(); await fits(v, 'row'); await shot(c, 'line-row');
      await v.locator('.step[aria-checked=true]').press('ArrowRight'); same(await chosen(v), 'Snow, for two, by theo', 'along the line, not the row');
      await v.locator('.step[aria-checked=true]').press('Enter');
      await until('it joins the row and plays', async () => (await is(v)) === 'd' && (await v.locator('#row li').count()) === 2 && (await v.locator('#bar .name').textContent()) === 'Snow, for two');
      await until('told what it is', async () => (await heard(c)).startsWith(`The person is watching number 2 (${D}, a template)`));
      await c.page.context().close();
    })(),
    (async () => {
      // A work with others in its line stands on them in the row, and a press on those plays it with its line spread out.
      const works = [{ page: C, title: 'Harbour under snow', maker: 'mina', url: `${HOME}/?p=${C}`, cover: `${HOME}/pic/4`, line_of: { n: 1, pile: [`${HOME}/pic/1`] } }, { page: D, title: 'Snow, for two', maker: 'theo', url: `${HOME}/?p=${D}`, cover: `${HOME}/pic/1` }];
      const c = await opened(row, { works }, {}, { width: 390, height: 844 }), v = c.view;
      await until('the row', async () => (await v.locator('#row li').count()) === 2);
      same(await v.locator('#row li').evaluateAll((ls) => ls.map((l) => [l.querySelectorAll('.deck i').length, Math.round(l.querySelector('.name').getBoundingClientRect().top)]).map(([n, top], _, all) => [n, top === all[0][1]])), [[1, true], [0, true]], 'the pile, and the names on one line'); await shot(c, 'pile-row');
      await v.getByRole('button', { name: 'Harbour under snow and 1 more of its line' }).click();
      await until('its line, spread out', async () => (await v.locator('.step').count()) === 2 && (await is(v)) === 'c'); await fits(v, 'spread'); await shot(c, 'pile-spread');
      await c.page.context().close();
    })(),
    (async () => {
      // An app that passes nothing on, and no room beside the chat: the sentence is there to take.
      const c = await opened(card, { page: A, title: 'Harbour' }, { modes: ['inline'], maxHeight: 560, refuseSay: true }, { width: 390, height: 844 }), v = c.view;
      await until('the page playing', async () => (await is(v)) === 'a');
      await spread(v); await fits(v, 'in the message'); await shot(c, 'line-message');
      await v.getByRole('button', { name: 'Back', exact: true }).click(); same(await v.locator('.line').count(), 0, 'a finger closes it'); await v.getByRole('button', { name: 'Versions and spin-offs' }).click();
      await v.getByRole('button', { name: 'Spin off from here' }).click();
      await until('to take', async () => (await v.locator('.off').textContent()) === `Make me a spin-off of tiffin ${A}@3, as a new private page`);
      await c.page.context().close();
    })(),
    (async () => {
      const c = await opened(card, { page: E, title: 'Harbour at dusk' }, {}, { width: 390, height: 844 }), v = c.view;
      await until('the page playing', async () => (await is(v)) === 'e');
      await spread(v); await fits(v, 'made by a link'); await shot(c, 'line-linked');
      same([await v.locator('.step').count(), await v.locator('.told span').textContent()], [1, 'Made from Harbour at noon\nThe sun goes down'], 'what it was made from, by name');
      same(await v.locator('.told span').evaluate((e) => e.scrollHeight <= e.clientHeight), true, 'and nothing of it cut');
      await v.locator('.step[aria-checked=true]').press('ArrowLeft'); same(await v.locator('.step[aria-checked=true]').count(), 1, 'nowhere to go from there');
      await c.page.context().close();
    })(),
  ]);
  console.log('line in the chat: ok');
} finally { await browser.close(); }
