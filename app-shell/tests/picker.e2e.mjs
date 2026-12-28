// The row of covers in an AI app's message, in a real browser: a tap plays the work where the person is, the arrows go along the
// row, and the way back is the row (src/connector/picker.ts). The agent hears what is on and can turn the row itself. What an app
// may refuse is refused in turn.
//   node tests/picker.e2e.mjs
import { createRequire } from 'node:module';
import { chat, read } from './_host/chat.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const HOME = 'https://tiffin.test';
const { pickers, PICK_APP_URI } = await read('connector/picker.ts'), { cards, APP_URI } = await read('connector/card.ts'), { away } = await read('play/away.ts'), { withBridge } = await read('play/bridge.ts');
const view = pickers(HOME).find((p) => p.uri === PICK_APP_URI), card = cards(HOME).find((p) => p.uri === APP_URI);
const works = [1, 2, 3].map((n) => ({ page: `pg_00000000000${n}`, title: `Work ${n}`, ...(n === 2 ? { template: true } : {}), maker: `maker${n}`, url: `${HOME}/?p=pg_00000000000${n}`, cover: `${HOME}/c${n}.png`, color: '#335577' }));
const made = (n) => { const at = `${HOME}/play/pg_00000000000${n}/~v0123456789/`; return away(withBridge(`<!doctype html><html><head><base href="${at}"></head><body style="margin:0"><button id="b" style="width:200px;height:80px">0</button><a id="go" href="https://shop.test/">shop</a><img src="own.png"><script>var n=0;b.onclick=function(){b.textContent=++n;tiffin.action({n:n})};document.title='work ${n}';</script></body></html>`), at); };
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const until = async (what, f) => { for (let i = 0; i < 80; i++) { if (await f().catch(() => false)) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('never came: ' + what); };

/** The last the app was asked by `method`, once it is `want`. */
const last = (c, method, want, what) => until(what, async () => JSON.stringify((await c.said(method)).at(-1)) === JSON.stringify(want));

const browser = await chromium.launch();
const opened = async (gives, size = { width: 1200, height: 900 }) => {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true }), asked = [];
  await ctx.route(HOME + '/**', (r) => {
    const path = new URL(r.request().url()).pathname, n = /^\/mcp\/play\/pg_0+(\d)$/.exec(path)?.[1]; asked.push(path);
    if (n) return n === '3' ? r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, json: { error: 'NOT_FOUND' } }) : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { page: works[n - 1].page, html: made(n), data: null } });
    return r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="3" height="4"><rect width="3" height="4" fill="#357"/></svg>' });
  });
  return { ...(await chat(ctx, view, { result: { structuredContent: { works } }, ...gives })), asked, close: () => ctx.close() };
};
/** What the agent was last told is on. */
const heard = async (c) => (await c.said('ui/update-model-context')).at(-1)?.content[0].text ?? '';
const title = (v) => v.locator('#bar .name').textContent(), playing = (v) => v.locator('html').getAttribute('data-playing'), work = (v) => v.frameLocator('#stage iframe');
try {
  await Promise.all([
    (async () => {
      const c = await opened({}), v = c.view;
      same(await v.locator('#row li').count(), 3, 'covers');
      await v.getByRole('button', { name: 'Play Work 1' }).click();
      await until('the work playing', async () => (await work(v).locator('#b').count()) === 1);
      same([await title(v), (await c.said('ui/request-display-mode'))[0], await v.locator('html').getAttribute('data-mode')], ['Work 1', { mode: 'fullscreen' }, 'fullscreen'], 'beside the chat');
      const beside = await v.locator('#stage').boundingBox(); if (beside.height < 700) throw new Error('the work has too little room beside the chat: ' + JSON.stringify(beside));
      // It is in the person's hands: a press reaches it, and what it keeps comes back to it.
      await new Promise((r) => setTimeout(r, 600));
      await work(v).locator('#b').click(); await until('a press on the work', async () => (await work(v).locator('#b').textContent()) === '1');
      same(c.asked.includes('/play/pg_000000000001/~v0123456789/own.png'), true, 'its own file, asked of tiffin');
      await work(v).locator('#go').click();
      await last(c, 'ui/open-link', { url: 'https://shop.test/' }, 'its link, handed to the app');
      // Along the row: with Ctrl from inside the work, and by the arrows from the row.
      await work(v).locator('#b').press('Control+ArrowRight');
      await until('the next work', async () => (await title(v)) === 'Work 2');
      await v.locator('li[aria-current] .play').press('ArrowLeft');
      same(await title(v), 'Work 1', 'the one before');
      await v.getByRole('button', { name: 'Pick Work 1' }).last().click();
      await last(c, 'ui/message', { role: 'user', content: [{ type: 'text', text: 'I pick number 1 (pg_000000000001)' }] }, 'the pick');
      // The agent hears which is on, by its number and id, and never what its maker wrote; and turns the row for someone who only speaks.
      await until('what is on, told to the agent', async () => (await heard(c)).startsWith('The person is watching number 1 (pg_000000000001)') && !/Work \d|maker\d/.test(await heard(c)));
      same((await c.ask('tools/list')).tools.map((t) => t.name), ['play_in_row'], 'the tools of the row');
      const turned = (await c.ask('tools/call', { name: 'play_in_row', arguments: { to: 'next' } })).content[0].text;
      same([await title(v), /number 2 \(pg_000000000002, a template\).*copy_template.*Watched before it: number 1 \(pg_000000000001\)\./.test(turned)], ['Work 2', true], 'the agent turned to the next: ' + turned);
      same([(await c.ask('tools/call', { name: 'play_in_row', arguments: { to: '9' } })).content[0].text.startsWith('The row has numbers 1 to 3.'), await title(v)], [true, 'Work 2'], 'a number the row has not');
      // One that cannot play keeps its cover, and the way to it.
      await v.getByRole('button', { name: 'Play Work 3' }).click();
      await v.getByRole('button', { name: 'Play Work 3 on tiffin' }).click();
      await last(c, 'ui/open-link', { url: works[2].url }, 'the way to it on tiffin');
      await v.locator('li[aria-current] .play').press('Escape');
      await until('the way back to the message', async () => (await v.locator('html').getAttribute('data-mode')) === 'inline');
      same([await playing(v), await v.locator('#stage iframe').count()], [null, 0], 'back to the row');
      // The panel shut, or taken by a newer work: nothing goes on playing unseen.
      await v.getByRole('button', { name: 'Play Work 2' }).click(); await until('playing again', async () => (await work(v).locator('#b').count()) === 1);
      await c.page.evaluate(() => window.stand('inline'));
      await until('the row, after the panel shut', async () => (await playing(v)) === null && (await v.locator('#stage iframe').count()) === 0);
      await c.close();
    })(),
    (async () => {
      // An app with no room beside the chat: the work plays in the message, no taller than the app lets it.
      const c = await opened({ modes: ['inline'], maxHeight: 560, refuseLink: true, refuseContext: true }, { width: 390, height: 844 }), v = c.view;
      await v.getByRole('button', { name: 'Play Work 1' }).tap();
      await until('the work in the message', async () => (await work(v).locator('#b').count()) === 1);
      await until('its height', async () => (await c.said('ui/notifications/size-changed')).at(-1).height === 560);
      same((await c.said('ui/request-display-mode')).length, 0, 'no room asked for where there is none');
      for (const b of await v.locator('#bar button:not([hidden])').all()) { const r = await b.boundingBox(); if (r.width < 44 || r.height < 44) throw new Error('a control under 44 px'); }
      const room = await v.locator('#stage').boundingBox(); if (room.height < 400 || room.width < 340) throw new Error('the work has too little room: ' + JSON.stringify(room));
      // An app that will not open a link: the address is there to take.
      await v.getByRole('button', { name: 'Open on tiffin' }).tap();
      await until('the address', async () => (await v.locator('#out').textContent()) === works[0].url);
      const out = await v.locator('#out').boundingBox(); if (out.y + out.height > room.y + room.height / 2) throw new Error('the address lies on the foot of the work that plays: ' + JSON.stringify(out));
      await v.getByRole('button', { name: 'Back to the covers' }).tap();
      same(await playing(v), null, 'back');
      await until('the message as low as the row', async () => (await c.said('ui/notifications/size-changed')).at(-1).height < 300);
      await c.close();
    })(),
    (async () => {
      // What they said of the work on is made while it plays: the page made from it comes up in its place, and so does each change to it.
      const c = await opened({}), v = c.view, own = {}, asked = [];
      await c.page.context().exposeFunction('tool', ({ name, arguments: a }) => { asked.push([name, a.page]); if (name === 'page_action') return { structuredContent: { mine: a.set } }; const p = own[a.page]; return p ? { structuredContent: a.have === p.stamp ? { same: a.have } : p } : { isError: true, content: [] }; });
      const put = async (n, title, html, from) => {
        own[`pg_00000000000${n}`] = { title, url: `${HOME}/?p=pg_00000000000${n}`, html: made(n).replace('</body>', html + '</body>'), data: null, mine: {}, stamp: html, version: 1 };
        return chat(c.page.context(), card, { result: { structuredContent: { page: `pg_00000000000${n}`, title, ...(from ? { made_from: from } : {}) } } });
      };
      await c.page.reload(); const w = await chat(c.page.context(), view, { result: { structuredContent: { works } } }), r = w.view;
      await r.getByRole('button', { name: 'Play Work 2' }).click(); await until('the work playing', async () => (await work(r).locator('#b').count()) === 1);
      await put(7, 'Night 2', '<i id="is">night</i>', ['pg_00000000000a', works[1].page]);
      const is = (f) => r.frameLocator('#stage iframe >> nth=-1').locator('#is').textContent().then(f);
      await until('what was made from it, in its place', async () => (await is((t) => t === 'night')) && (await title(r)) === 'Night 2');
      await until('the one before it gone', async () => (await r.locator('#stage iframe').count()) === 1);
      await until('the agent told', async () => (await heard(w)).startsWith('The person is watching number 4 (pg_000000000007, a page of their own)'));
      same([await r.locator('#row li').count(), await r.locator('li[aria-current] .play').getAttribute('aria-label')], [4, 'Play Night 2'], 'its place in the row');
      await new Promise((x) => setTimeout(x, 400)); await r.frameLocator('#stage iframe').locator('#b').click();
      await put(7, 'Night 2', '<i id="is">rain</i>', ['pg_00000000000a', works[1].page]);
      await until('a change to it', () => is((t) => t === 'rain'));
      // One made from nothing on the stage waits in the row, and the work before is a tap away.
      await put(8, 'Other', '<i id="is">other</i>');
      await until('in the row', async () => (await r.locator('#row li').count()) === 5);
      same([await title(r), await is((t) => t)], ['Night 2', 'rain'], 'what they watch goes on');
      if (process.env.SHOTS) await w.page.screenshot({ path: process.env.SHOTS + '/came.png' });
      await r.getByRole('button', { name: 'Play Work 2' }).click(); await until('back to where it came from', async () => (await title(r)) === 'Work 2' && (await work(r).locator('#b').count()) === 1);
      // The agent brings one up by its id where nothing said that it had come; one that is not theirs keeps the way to tiffin.
      own.pg_000000000009 = { ...own.pg_000000000008, title: 'Nine', stamp: '9' };
      await w.ask('tools/call', { name: 'play_in_row', arguments: { to: 'pg_000000000009' } });
      await until('brought up', async () => (await title(r)) === 'Nine');
      await w.ask('tools/call', { name: 'play_in_row', arguments: { to: 'pg_00000000000b' } });
      await until('not theirs', async () => (await r.locator('#out').count()) === 1 && (await r.locator('#stage iframe').count()) === 0);
      await c.close();
    })(),
  ]);
  console.log('picker: a cover plays where it stands, the row goes on under it, what is made from it comes up in its place, the agent hears what is on, and what an app refuses has a way round');
} finally { await browser.close(); }
