// A work put up with nobody signed in, playing in the message of the chat it was made in (src/carried/open.ts, src/connector/card.ts), on the
// real worker and in a real browser: node tests/open-card.e2e.mjs. SHOTS=<dir> keeps screenshots. One line an expectation; the last line counts them.
import { world, HOUSE, night, until } from './carried.world.mjs';
import { chat } from './_host/chat.mjs';
const w = await world(Number(process.env.PORT ?? 8882), { open: true }); let ok = 0, bad = 0, n = 0;
const is = (name, a, b) => { const y = typeof b === 'function' ? b(a) : JSON.stringify(a) === JSON.stringify(b); y ? ok++ : bad++; console.log((y ? 'ok   ' : 'FAIL ') + name + (y ? '' : '  got ' + JSON.stringify(a)?.slice(0, 500))); };
const rpc = async (method, params = {}) => (await w.ai(w.OPEN + '/mcp', 'POST', JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }))).j;
const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
const come = (what, f, ms) => until(f, what, ms).then(Boolean, () => false);
try {
  const tools = (await rpc('tools/list')).result.tools, meta = tools.find((t) => t.name === 'publish_page')._meta;
  const view = (await rpc('resources/read', { uri: meta.ui.resourceUri })).result.contents[0]; is('the app is told of a view, and is given it', [view.mimeType, view.text.length > 9000], ['text/html;profile=mcp-app', true]);
  /** The message its tool answered, in a chat of this look and size; what the view asks of tiffin goes the way the app sends it. */
  const message = async (result, { width = 390, height = 844, theme = 'light', ctx, ...gives } = {}) => {
    const mine = ctx ?? await w.browser.newContext({ viewport: { width, height }, hasTouch: true, colorScheme: theme });
    if (!ctx) await mine.exposeFunction('tool', async ({ name, arguments: a }) => { const r = await rpc('tools/call', { name, arguments: a }); if (r.error) throw new Error(r.error.message); return r.result; });
    const c = await chat(mine, view, { result, theme, maxHeight: 640, before: 'Put this on tiffin', ...gives });
    return { ...c, ctx: mine, v: c.view, shot: async (name) => { if (process.env.SHOTS) { await c.page.waitForTimeout(900); await c.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } } };
  };
  const work = (c) => c.v.frameLocator('#stage iframe >> nth=-1'), at = (c) => c.v.locator('#go'), dark = (c) => work(c).locator('body').evaluate((b) => b.style.background).catch(() => '');
  const a = await call('publish_page', { html: HOUSE, title: 'Little house', app: 'ChatGPT' }), s = a.structuredContent;
  const c = await message(a); is('it plays in the message', await come('it plays', () => work(c).locator('#house').count()), true);
  is('Save stands on it before it is played', [await at(c).isVisible(), await at(c).innerText(), (await at(c).boundingBox()).height >= 44], [true, 'Save', true]); await c.shot('card-rest');
  is('what plays holds no key of its address', await c.v.locator('#stage iframe').last().getAttribute('srcdoc'), (h) => h.length > 500 && !h.includes('keep.') && !h.includes(s.ask));
  is('nothing here changes what only its maker may', await c.v.locator('.tell:visible, .sets:visible button, .dots:visible').count(), 0);
  const went = async (x) => { await at(x).click(); await come('asked', async () => (await x.said('ui/open-link')).length); return (await x.said('ui/open-link')).map((l) => l.url); };
  is('Save opens the address its person was given, whole', await went(c), [s.keep]);
  await c.v.getByRole('button', { name: 'Play Little house' }).click(); is('played, it is in their hands', await come('in hand', async () => await c.v.locator('html').getAttribute('data-in') !== null), true);
  is('and the agent is told how the next version is sent', await come('told', async () => (await c.said('ui/update-model-context')).at(-1)?.content[0].text.includes(`publish_page with ask ${s.ask}`)), true);
  is('Save is there as it plays', await at(c).innerText(), 'Save'); await c.shot('card-played');
  // They say more in the chat: the version that answers it has a card of its own, and what they watch is it.
  const b = await call('publish_page', { ask: s.ask, html: night(HOUSE, 'v2'), title: 'Little house', change_description: 'It is night' });
  is('the next version is at the same address', [b.structuredContent.page, b.structuredContent.keep, b.structuredContent.ask], [s.page, s.keep, s.ask]);
  const d = await message(b, { ctx: c.ctx, theme: 'dark' }); is('its card plays the next version', await come('v2', async () => /5, 7, 15/.test(await dark(d))), true); is('with Save on it', await at(d).innerText(), 'Save'); await d.shot('card-next');
  is('and the one they watched turns to it', await come('turned', async () => /5, 7, 15/.test(await dark(c)), 12_000), true);
  for (const [name, o] of [['wide', { width: 1200, height: 860 }], ['short', { maxHeight: 260 }], ['narrow', { width: 320, height: 640, theme: 'dark' }]]) {
    const x = await message(b, o); await come('v2', () => work(x).locator('#house').count()); await x.page.waitForTimeout(400);
    const [bar, go] = [await x.v.locator('#bar').boundingBox(), await at(x).boundingBox()]; is(`${name}: Play and Save stand clear of each other`, [bar.x + bar.width < go.x, await at(x).innerText()], [true, 'Save']); await x.shot('card-' + name); await x.page.close();
  }
  // Kept, in a browser signed in.
  const me = w.visitor(); await me.signIn(); is('kept by its person', (await me.go('/api/carried/keep', 'POST', { page: s.page, k: new URL(s.keep).searchParams.get('k') })).j, { kept: [s.page] });
  is('the button is the way to it from then on', await come('kept', async () => (await at(c).innerText().catch(() => '')) === 'Open in tiffin' || (await at(c).getAttribute('aria-label')) === 'Open in tiffin', 12_000), true); is('and what they watch plays on', await work(c).locator('#house').count(), 1);
  const late = await message(b); is('opened again later, the message has the way to it, and nothing of what is theirs now', [await come('way', () => at(late).isVisible()), await late.v.locator('#stage iframe').count(), await late.v.locator('#bar').isVisible()], [true, 0, false]); await late.shot('card-kept');
  is('which opens it in tiffin', await went(late), [`${w.BASE}/?p=${s.page}`]);
  is('the code gives nothing of it', JSON.stringify(await call('open_page', { ask: s.ask, page: s.page })), (t) => !/<html|keep\./.test(t));
} catch (e) { bad++; console.log('STOP', e.stack); } finally { console.log(`${ok} ok, ${bad} not`); await w.done(); process.exit(bad ? 1 : 0); }
