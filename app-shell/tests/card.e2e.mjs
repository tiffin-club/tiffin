// A page of the person's own in an AI app's message, in a real browser (src/connector/card.ts): in the message it plays and the
// chat keeps its drags; a press gives it into their hands beside the chat; a change their agent makes comes up in that place.
//   node tests/card.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { chat, read } from './_host/chat.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const HOME = 'https://tiffin.test';
const { cards, APP_URI } = await read('connector/card.ts'), { away } = await read('play/away.ts'), { withBridge } = await read('play/bridge.ts');
const view = cards(HOME).find((p) => p.uri === APP_URI);
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const until = async (what, f, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await f().catch(() => false)) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('never came: ' + what); };
const at = `${HOME}/play/pg_000000000001/~k/~v0123456789/`;
const scene = (sky, sea, light, n) => away(withBridge(`<!doctype html><html><head><base href="${at}"><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;overflow:hidden;background:${sky}"><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" style="position:absolute;width:100%;height:100%"><circle cx="195" cy="330" r="54" fill="${light}"/><path d="M0 520h390v324H0z" fill="${sea}"/><path d="M165 520h60l40 324H125z" fill="${light}" opacity=".35"/></svg><button id="b" style="position:absolute;left:24px;bottom:120px;width:88px;height:48px;border:0;border-radius:10px;font:600 20px system-ui">0</button><script>var n=0,downs=0;addEventListener('pointerdown',function(){downs++;document.title='downs '+downs},true);b.onclick=function(){b.textContent=++n;tiffin.action({n:n})};document.body.dataset.is='${n}';</script></body></html>`), at);
const DAY = { title: 'Low tide', url: `${HOME}/?p=pg_000000000001`, html: scene('#8fc3d9', '#2f6f86', '#fff3c4', 'day'), data: null, mine: {}, stamp: 'd.1', version: 1 };
const NIGHT = { ...DAY, html: scene('#14213a', '#0b1424', '#e8ecf5', 'night'), stamp: `n.${'ab'.repeat(10)}`, version: undefined, said: 'It is night, and the moon has a path' };

const PICTURE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#8fc3d9"/></svg>');
const browser = await chromium.launch();
/** The card in a chat, over a tiffin that has `now.page`; `asked` is each tool the card called. */
const opened = async (now, gives = {}, size = { width: 1200, height: 860 }, ctx) => {
  const mine = !ctx; ctx ??= await browser.newContext({ viewport: size, hasTouch: true });
  const asked = now.asked ??= [];
  if (mine) {
    await ctx.exposeFunction('tool', ({ name, arguments: a }) => { asked.push(name); if (name === 'page_action') return now.mayChange === false ? { isError: true, content: [] } : { structuredContent: { mine: a.set } }; const p = now[a.page] ?? now.page; return { structuredContent: a.have === p.stamp ? { same: a.have } : p }; });
    await ctx.route(HOME + '/**', (r) => r.fulfill({ status: 404, body: '' }));
  }
  return { ...(await chat(ctx, view, { result: { structuredContent: { page: 'pg_000000000001', title: 'Low tide' } }, ...gives })), ctx, asked };
};
const work = (v) => v.frameLocator('#stage iframe >> nth=-1'), is = (v) => work(v).locator('body').getAttribute('data-is');
const heard = async (c) => (await c.said('ui/update-model-context')).at(-1)?.content[0].text ?? '';
const shot = async (c, name) => { if (process.env.SHOTS) { await c.page.waitForTimeout(500); await c.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
try {
  await Promise.all([
    (async () => {
      const now = { page: DAY }, c = await opened(now, { before: 'Make me a page of the tide where I grew up', after: 'It is in your Mine, private.' }), v = c.view;
      await until('the page playing', async () => (await is(v)) === 'day');
      await shot(c, 'message');
      // An app folds a long message to its first 280 px or so: the way to tiffin stands in them, whole, over nothing of the work.
      const go = await v.locator('#go').boundingBox(), card = await c.page.locator('#v').boundingBox(), stage = await v.locator('#stage').boundingBox();
      same([go.y + go.height <= stage.y, go.y - card.y < 60, go.height >= 44, await v.locator('#go').innerText()], [true, true, true, 'Open in tiffin'], 'the way to tiffin, above the work');
      await v.locator('#go').click(); same([(await c.said('ui/open-link')).map((l) => l.url), (await c.said('ui/request-display-mode')).length], [[DAY.url], 0], 'and one press goes there');
      // In the message nothing on the page is pressed: the first press is the card's own.
      same(await v.locator('#stage').evaluate((s) => { const r = s.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).id; }), 'enter', 'what a finger meets in the message');
      await v.getByRole('button', { name: 'Play Low tide' }).click();
      await until('the room asked for', async () => (await c.said('ui/request-display-mode')).length === 1 && await v.locator('html').getAttribute('data-mode') === 'fullscreen');
      same([(await c.said('ui/request-display-mode'))[0], await v.locator('html').getAttribute('data-mode')], [{ mode: 'fullscreen' }, 'fullscreen'], 'beside the chat');
      await new Promise((r) => setTimeout(r, 600));
      await work(v).locator('#b').click();
      await until('a press on the page', async () => (await work(v).locator('#b').textContent()) === '1');
      await until('what they did, kept', async () => c.asked.includes('page_action'));
      await until('the agent told', async () => (await heard(c)).startsWith('The person is watching pg_000000000001@1,'));
      await shot(c, 'beside');
      // Their agent changes it, and the message that says so has a card of its own: what they watch is the change, in the same place, at once.
      const place = await v.locator('#stage').boundingBox();
      now.page = NIGHT;
      const other = await opened(now, {}, undefined, c.ctx);
      await until('the change', async () => (await is(v)) === 'night', 3000);
      same([await v.locator('.said').textContent(), await v.locator('#stage').boundingBox()], [NIGHT.said, place], 'what changed, in the place they watch');
      await until('the page before it gone', async () => (await v.locator('#stage iframe').count()) === 1);
      await new Promise((r) => setTimeout(r, 300)); await work(v).locator('#b').click();
      await until('the change in their hands', async () => (await work(v).locator('#b').textContent()) === '1');
      await shot(c, 'changed');
      // It takes the page's place under another stamp: nothing is loaded again.
      now.page = { ...NIGHT, stamp: NIGHT.stamp };
      same(await v.locator('#stage iframe').count(), 1, 'still the one');
      // A page made from it comes up there too; leaving it, the message has its own page again.
      now.pg_000000000002 = { ...DAY, title: 'High tide', url: `${HOME}/?p=pg_000000000002`, html: scene('#d98f6a', '#6f3b2f', '#ffe9c4', 'dusk'), stamp: 'h.1' };
      await opened(now, { result: { structuredContent: { page: 'pg_000000000002', title: 'High tide', made_from: ['pg_000000000001'] } } }, undefined, c.ctx);
      await until('what was made from it', async () => (await is(v)) === 'dusk' && (await v.locator('.name').textContent()) === 'High tide');
      await until('the agent told of it', async () => (await heard(c)).startsWith('The person is watching pg_000000000002@1,'));
      await v.getByRole('button', { name: 'Back' }).click();
      await until('its own page again', async () => (await is(v)) === 'night' && (await v.locator('.name').textContent()) === 'Low tide');
      await v.getByRole('button', { name: 'Play Low tide' }).click(); await until('taken up again', async () => (await v.locator('html').getAttribute('data-mode')) === 'fullscreen');
      // Taken up in the newer message, it is let go here.
      await other.view.getByRole('button', { name: 'Play Low tide' }).click();
      await until('one at a time', async () => (await v.locator('html').getAttribute('data-mode')) === 'inline' && await v.locator('#enter').isVisible());
      await c.ctx.close();
    })(),
    (async () => {
      // A phone's chat with no room beside it, and an app that was not let change pages.
      const now = { page: DAY, mayChange: false }, c = await opened(now, { modes: ['inline'], maxHeight: 560, theme: 'dark' }, { width: 390, height: 844 }), v = c.view;
      await until('the page playing', async () => (await is(v)) === 'day');
      if ((await c.page.locator('#v').boundingBox()).height > 560) throw new Error('taller than the app lets it');
      await v.getByRole('button', { name: 'Play Low tide' }).tap(); await new Promise((r) => setTimeout(r, 600));
      await work(v).locator('#b').tap(); await until('a press, in the message', async () => (await work(v).locator('#b').textContent()) === '1');
      await shot(c, 'phone');
      same(await v.locator('html').evaluate((h) => h.scrollHeight > innerHeight + 1), false, 'nothing cut off below');
      // With no other card to say so, the change is found by asking.
      now.page = NIGHT; await until('the change, asked for', async () => (await is(v)) === 'night', 9000);
      await work(v).locator('#b').press('Escape');
      await until('back to the chat', async () => await v.locator('#enter').isVisible());
      same(await heard(c), 'The person has stopped watching pg_000000000001.', 'the agent told they have stopped');
      await c.ctx.close();
    })(),
    (async () => {
      // With no room beside the chat it plays in its place, in as much of the height as the app gives: a page is made for a phone, never for a square.
      const c = await opened({ page: { ...DAY, foot: { ais: [], to: null, fixes: [], is: 'idle' } } }, { modes: ['inline'], maxHeight: 560 }, { width: 390, height: 844 }), v = c.view, tall = () => v.locator('#stage').evaluate((s) => s.offsetHeight);
      await until('the page playing', async () => (await is(v)) === 'day'); const rest = await tall();
      await v.getByRole('button', { name: 'Play Low tide' }).tap(); await until('the height it is given', async () => (await tall()) >= 480);
      same(await v.locator('.tell input').isVisible(), true, 'the line stands under it as it plays'); await until('the page told where Back stands', async () => (await work(v).locator('html').evaluate((h) => h.style.getPropertyValue('--tf-safe-top'))) === '66px'); await shot(c, 'phone-tall');
      await v.getByRole('button', { name: 'Back', exact: true }).tap(); await until('as it stood', async () => (await tall()) === rest);
      await c.ctx.close();
    })(),
    (async () => {
      // Behind its picture a page is held once it has drawn, and plays from there: what it tells is not told to nobody.
      const count = '<script>window.n=0;(function f(){n++;requestAnimationFrame(f)})()</script>', c = await opened({ page: { ...DAY, html: DAY.html.replace('</body>', count + '</body>'), picture: PICTURE } }), v = c.view;
      await until('the page there', async () => (await is(v)) === 'day'); const n = () => work(v).locator('body').evaluate(() => window.n);
      await new Promise((r) => setTimeout(r, 1500)); const at = await n(); await new Promise((r) => setTimeout(r, 1000)); same([at > 0, await v.locator('#still').isVisible(), await n()], [true, true, at], 'held behind its picture');
      await v.getByRole('button', { name: 'Play Low tide' }).click(); await until('it plays on', async () => (await n()) > at + 5);
      await v.getByRole('button', { name: 'Back', exact: true }).click(); await until('let go', () => v.locator('#enter').isVisible()); await new Promise((r) => setTimeout(r, 300)); const left = await n(); await new Promise((r) => setTimeout(r, 500)); same(await n(), left, 'it stands as they left it');
      await c.ctx.close();
    })(),
    // However little room an app gives, nothing asked for is over it, every button is whole and 44 px, and Play plays at once; what it says of large, or does not, holds nothing up.
    ...[['roomy', {}, 420], ['none', { modes: ['inline'] }, 420], ['refused', { refuseMode: true }, 420], ['silent', { muteMode: true }, 420], ['low', { maxHeight: 300 }, 420], ['lower', { maxHeight: 220 }, 420], ['narrow', { maxHeight: 220 }, 280]].map(async ([what, gives, width]) => {
      const line = { at: 'pg_000000000001@3', more: 0, nodes: [1, 2, 3].map((n) => ({ page_id: 'pg_000000000001', version: n, handle: 'pg_000000000001@' + n, title: 'Low tide', at: 1, current: n === 3, by: 'app:Claude', changed: 'Change ' + n, made_from: null, col: n - 1, row: 0 })) };
      const c = await opened({ page: { ...DAY, version: 3, line, spins: true, foot: { ais: [], to: null, fixes: [], is: 'idle' }, counts: { likes: 1204, comments: 0, spun: 3, at: { 2: 3 } } } }, gives, { width: width + 32, height: 860 }), v = c.view;
      await until('the page playing', async () => (await is(v)) === 'day'); await c.page.waitForTimeout(300);
      const bad = () => v.locator('html').evaluate(() => [...document.querySelectorAll('button,input')].filter((b) => b.offsetWidth && b.id !== 'enter' && !b.closest('.cline')).flatMap((b) => { const r = b.getBoundingClientRect(), h = Math.max(r.height, r.height + (getComputedStyle(b, '::after').position === 'absolute' ? 16 : 0)); return r.bottom > innerHeight + .5 || r.right > innerWidth + .5 || r.left < 0 || r.top < 0 || r.width < 44 || h < 44 ? [`${b.getAttribute('aria-label')} ${r.x},${r.y},${r.width}x${r.height}`] : []; }));
      same(await bad(), [], what + ', at rest'); await shot(c, 'fit-' + what);
      if (what === 'roomy') {
        same(await v.locator('.nums').textContent(), '1.2K', 'its hearts');
        await v.getByRole('button', { name: 'Versions' }).click(); await v.getByRole('button', { name: 'Version 2', exact: true }).click(); await until('that version', async () => (await v.locator('.said').textContent()) === 'Change 2');
        await v.getByRole('button', { name: 'Version 3', exact: true }).click(); await until('and back', async () => (await v.locator('.said').textContent()) === 'Change 3');
      }
      if (/low|narrow/.test(what)) { await v.locator('#say:visible, .tell input:visible').first().click(); await until('the line', () => v.locator('.tell input').evaluate((i) => i === document.activeElement && i.offsetWidth > 0)); same(await bad(), [], what + ', saying'); await v.locator('.tell input').press('Escape'); }
      await v.getByRole('button', { name: 'Play Low tide' }).click({ position: { x: width / 2, y: 40 } }); same(await v.locator('.what').getAttribute('aria-label'), 'Pause', what + ': it plays in the press itself');
      await c.page.waitForTimeout(400); same(await bad(), [], what + ', playing'); await work(v).locator('#b').evaluate((b) => b.click()); same(await work(v).locator('#b').textContent(), '1', what + ': in their hands');
      await v.locator('.what').click(); same(await v.locator('.what').getAttribute('aria-label'), 'Play', what + ': held');
      // Whatever the app gives, there is a way back to the message, by a press.
      await v.getByRole('button', { name: 'Back', exact: true }).click({ timeout: 2000 }); await until(what + ': back at rest', () => v.locator('#enter').isVisible());
      const most = gives.maxHeight ?? 800, asked = (await c.said('ui/notifications/size-changed')).map((m) => m.height); if (asked.some((h) => h > most)) throw new Error(`${what}: asked for ${asked} of ${most}`);
      same(await v.locator('#stage iframe').count(), 1, what + ': loaded once'); await c.ctx.close();
    }),
  ]);
  {
    // The glass gives way to a work whose frames come slowly as it is bent, for as long as the card stands: the work keeps its frames and its resolution.
    const draws = '<canvas id="k" width="390" height="844" style="position:absolute;inset:0;width:100%;height:100%"></canvas><script>var g=k.getContext("2d");(function f(){for(var e=performance.now()+40;performance.now()<e;);g.fillStyle="#8fc3d9";g.fillRect(0,0,390,844);requestAnimationFrame(f)})()</script>';
    const c = await opened({ page: { ...DAY, html: DAY.html.replace('<button id="b"', draws + '<button id="b"'), picture: PICTURE } }), v = c.view, bends = () => v.locator('#stage').evaluate((s) => s.hasAttribute('data-lens'));
    await until('the page there', async () => (await is(v)) === 'day'); await until('glass over its picture', bends);
    await v.getByRole('button', { name: 'Play Low tide' }).click(); await until('the plain glass', async () => !(await bends()), 8000); await new Promise((r) => setTimeout(r, 1500)); same(await bends(), false, 'and it stays so');
    same(await v.locator('#stage canvas.glass').isVisible(), false, 'and nothing it drew is left behind the buttons');
    await c.ctx.close();
  }
  console.log('card: ok');
} finally { await browser.close(); }
