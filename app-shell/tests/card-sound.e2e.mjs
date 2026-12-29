// What a person hears of a work in an AI app's message (src/play/sound.ts, src/connector/view.ts), in a real browser: silent until the card's
// one button is pressed, whether it sounds by Web Audio, <audio>, <video> or a script's own Audio; silent again out of sight and as
// another card is listened to. What is heard is measured where it leaves the page, under everything tiffin puts there.
//   node tests/card-sound.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { chat, read } from './_host/chat.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const HOME = 'https://tiffin.test', PAGE = 'pg_000000000001';
const { cards, APP_URI } = await read('connector/card.ts'), { pickers, PICK_APP_URI } = await read('connector/picker.ts'), { away } = await read('play/away.ts'), { withBridge } = await read('play/bridge.ts'), { withSound } = await read('play/sound.ts');
const card = cards(HOME).find((p) => p.uri === APP_URI), row = pickers(HOME).find((p) => p.uri === PICK_APP_URI);
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const until = async (what, f, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await f().catch(() => false)) return; await new Promise((r) => setTimeout(r, 60)); } throw new Error('never came: ' + what); };
/** Two seconds of a 440 Hz tone. */
const tone = (() => { const n = 16000, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); for (let i = 0; i < n; i++) b[44 + i] = 128 + 90 * Math.sin(2 * Math.PI * 440 * i / 8000); return 'data:audio/wav;base64,' + b.toString('base64'); })();
const BY = {
  'Web Audio': `<script>var c=new AudioContext(),o=c.createOscillator(),g=c.createGain();g.gain.value=.4;o.connect(g);g.connect(c.destination);o.start();</script>`,
  audio: `<audio autoplay loop src="${tone}"></audio>`,
  video: `<video autoplay loop playsinline src="${tone}" style="position:absolute;width:2px;height:2px"></video>`,
  Audio: `<script>var a=new Audio("${tone}");a.loop=true;a.play().catch(function(){});</script>`,
  nothing: '',
};
const at = `${HOME}/play/${PAGE}/~k/~v0123456789/`;
const page = (by, title = 'Low tide', sky = '#8fc3d9', sea = '#2f6f86') => ({ title, url: `${HOME}/?p=${PAGE}`, data: null, mine: {}, stamp: title + by, version: 1, html: away(withSound(withBridge(`<!doctype html><html><head><base href="${at}"><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;overflow:hidden;background:${sky}"><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" style="position:absolute;width:100%;height:100%"><circle cx="195" cy="330" r="54" fill="#fff3c4"/><path d="M0 520h390v324H0z" fill="${sea}"/><path d="M165 520h60l40 324H125z" fill="#fff3c4" opacity=".35"/></svg><h1 style="position:absolute;left:24px;top:20px;margin:0;font:600 28px Georgia;color:#12303b">${title}</h1><button id="b" style="position:absolute;right:24px;bottom:120px;width:88px;height:48px;border:0;border-radius:10px;font:600 20px system-ui">0</button><script>var n=0;b.onclick=function(){b.textContent=++n}</script>${BY[by]}</body></html>`)), at) });
/** Laid under every script of the page, tiffin's too: the level of what reaches a context's end, and what of its media plays unmuted. */
const EAR = () => {
  if (!window.AudioNode) return;
  const join = AudioNode.prototype.connect, ends = new Map(), media = new Set(), play = HTMLMediaElement.prototype.play, muted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted').get;
  AudioNode.prototype.connect = function (to) { if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) { if (!ends.has(to.context)) ends.set(to.context, to.context.createAnalyser()); join.call(this, ends.get(to.context)); } return join.apply(this, arguments); };
  HTMLMediaElement.prototype.play = function () { media.add(this); return play.apply(this, arguments); };
  window.heard = () => {
    document.querySelectorAll('audio,video').forEach((m) => media.add(m));
    return [...ends].some(([c, a]) => { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return c.state === 'running' && Math.max(...d.map(Math.abs)) > .01; })
      || [...media].some((m) => !/^data:audio\/wav;base64,UklGRnQAAABXQVZF/.test(m.src) && !m.paused && !muted.call(m) && m.volume > 0);
  };
};
// As a browser that lets a page sound by itself: what keeps it silent here is tiffin alone.
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const opened = async (view, now, gives = {}, size = { width: 1200, height: 860 }, was) => {
  const ctx = was ?? await browser.newContext({ viewport: size, hasTouch: true });
  if (!was) {
    await ctx.addInitScript(EAR); await ctx.exposeFunction('tool', () => ({ structuredContent: now.page }));
    await ctx.route(HOME + '/**', (r) => { const p = new URL(r.request().url()).pathname; return p.startsWith('/mcp/play/') ? r.fulfill({ json: now[p.slice(10)], headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, body: '' }); });
  }
  const c = await chat(ctx, view, { result: { structuredContent: { page: PAGE, title: 'Low tide' } }, before: 'Make me a page of the tide where I grew up', after: 'It is in your Mine.', ...gives });
  const v = c.view, frame = async () => (await v.locator('#stage iframe').last().elementHandle()).contentFrame();
  return { ...c, ctx, v, frame, button: v.getByRole('button', { name: 'Sound', exact: true }), heard: async () => (await frame()).evaluate(() => window.heard()), quiet: async (ms = 700) => { await c.page.waitForTimeout(ms); return !(await (await frame()).evaluate(() => window.heard())); },
    shot: async (n) => { if (process.env.SHOTS) { await c.page.waitForTimeout(400); await c.page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } } };
};
const on = (c) => c.button.getAttribute('aria-pressed');
try {
  await Promise.all([
    ...[['Web Audio', 'light', 1200], ['audio', 'dark', 1200], ['video', 'light', 390], ['Audio', 'dark', 390]].map(async ([by, theme, width]) => {
      const now = { page: page(by) }, c = await opened(card, now, { theme }, { width, height: width === 390 ? 844 : 860 }), what = `${by}, ${theme}, ${width}`;
      await c.v.locator('#stage iframe.on').waitFor(); check(await c.quiet(1200) && !(await c.button.isVisible()), `${what}: at rest it is silent`); await c.v.getByRole('button', { name: 'Play Low tide' }).click();
      await c.button.waitFor({ timeout: 8000 }); check(await on(c) === 'false' && await c.quiet(), `${what}: it plays and is silent, with a button`);
      const b = await c.button.boundingBox(), s = await c.v.locator('.what').boundingBox(); check(b.width === 52 && b.height === 52 && Math.abs(b.x - s.x - 62) < 1 && Math.abs(b.y - s.y) < 1, `${what}: the button stands beside pause`);
      await c.shot(`card-${by.replace(' ', '')}-${theme}-${width}-inline-silent`);
      await c.button.click(); await until(`${what}: heard`, c.heard);
      check(await on(c) === 'true', `${what}: one press, and it is heard`); await c.shot(`card-${by.replace(' ', '')}-${theme}-${width}-inline-on`);
      await c.button.press('Space'); check(await on(c) === 'false' && await c.quiet(), `${what}: a key turns it off`);
      // A press on the work is the work's: it stays silent, until the same button.
      await (await (await c.v.locator('#stage iframe').last().elementHandle()).contentFrame()).locator('#b').click();
      check(await c.quiet() && await on(c) === 'false', `${what}: large, a press on the work leaves it silent`); await c.shot(`card-${by.replace(' ', '')}-${theme}-${width}-large-silent`);
      await c.button.click(); await until(`${what}: heard, large`, c.heard); await c.shot(`card-${by.replace(' ', '')}-${theme}-${width}-large-on`);
      if (by === 'Web Audio') {
        // Changed by their agent while they listen: the change goes on sounding.
        now.page = { ...page(by, 'Low tide, by night', '#5b7fa6', '#142a40') }; await until('the change', async () => (await c.v.locator('.name').textContent()) === 'Low tide, by night', 9000); await c.page.waitForTimeout(500);
        check(await on(c) === 'true' && await c.heard(), `${what}: a change to it keeps the sound they turned on`);
      }
      await c.ctx.close();
    }),
    (async () => {
      const c = await opened(card, { page: page('nothing') }); await c.v.locator('#stage iframe.on').waitFor(); await c.page.waitForTimeout(1200);
      check(await c.button.count() === 0, 'a work with nothing to be heard has no button'); await c.shot('card-nothing-light-1200-inline'); await c.ctx.close();
    })(),
    (async () => {
      // Scrolled away it is silent, and stays so when it is back.
      const c = await opened(card, { page: page('Web Audio') }, { modes: ['inline'] }), play = (x) => x.v.getByRole('button', { name: 'Play Low tide' }).click(); await play(c); await c.button.click(); await until('heard', c.heard);
      await c.page.evaluate(() => { document.body.style.height = '4000px'; document.documentElement.style.height = 'auto'; scrollTo(0, 2400); });
      await until('silent out of sight', async () => await on(c) === 'false'); check(await c.quiet(), 'scrolled out of sight, it is silent');
      await c.page.evaluate(() => scrollTo(0, 0)); check(await c.quiet(900) && await on(c) === 'false', 'back in sight, it waits for a press');
      // Another card of the chat is listened to: this one is silent, and stays where it is.
      await c.button.click(); await until('heard again', c.heard);
      const two = await opened(card, { page: page('audio') }, { modes: ['inline'] }, undefined, c.ctx); check(await on(c) === 'true', 'a card that only comes, silent, leaves this one be');
      await play(two); await two.button.click(); await until('this one let go', async () => !(await c.button.isVisible())); check(await c.quiet() && await two.heard(), 'another card is listened to: this one is silent');
      await c.ctx.close();
    })(),
    // Put away with the tab, or told by the app that it is done with: silent, in the message, beside the chat, and in the row.
    ...[['card', card, {}], ['card in the message', card, { modes: ['inline'] }], ['row', row, { result: { structuredContent: { works: [{ page: PAGE, title: 'Low tide', maker: 'ana', color: '#2f6f86', url: `${HOME}/?p=${PAGE}` }] } } }]].map(async ([what, view, gives]) => {
      const c = await opened(view, { page: page('Web Audio'), [PAGE]: page('Web Audio') }, gives), listen = async () => { await c.v.getByRole('button', { name: 'Play Low tide' }).click(); await c.button.click(); await until(what + ': heard', c.heard); };
      await listen();
      const away = (is) => c.v.locator('html').evaluate((_, is) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => is }); document.dispatchEvent(new Event('visibilitychange')); }, is);
      await away(true); check(await c.quiet() && await on(c) === 'false', `${what}: with the tab away, it is silent`); await away(false); check(await c.quiet(400), `${what}: back, it waits for a press`);
      await c.button.click(); await until(what + ': heard again', c.heard); const work = await c.frame();
      await c.ask('ui/resource-teardown', {}); await c.page.waitForTimeout(500); check(work.isDetached() || !(await work.evaluate(() => window.heard())), `${what}: done with, it is silent`);
      await c.ctx.close();
    }),
    (async () => {
      const works = [1, 2].map((n) => ({ page: 'pg_00000000000' + n, title: ['Low tide', 'High tide'][n - 1], maker: 'ana', color: '#2f6f86', url: `${HOME}/?p=pg_00000000000${n}` }));
      const c = await opened(row, { pg_000000000001: page('audio'), pg_000000000002: page('Web Audio', 'High tide', '#d98f6a', '#6f3b2f') }, { result: { structuredContent: { works } } }, { width: 390, height: 844 });
      await c.v.getByRole('button', { name: 'Play Low tide' }).click(); await c.button.waitFor(); check(await c.quiet(900) && await on(c) === 'false', 'a cover played in the row is silent'); await c.shot('row-silent');
      await c.button.click(); await until('heard in the row', c.heard); await c.shot('row-on');
      await c.v.getByRole('button', { name: 'Play High tide' }).click(); await until('the next', async () => (await c.v.locator('#stage iframe').count()) === 1 && await on(c) === 'false'); check(await c.quiet(900), 'the next work of the row is silent again');
      await c.ctx.close();
    })(),
  ]);
  console.log('card-sound: ok');
} finally { await browser.close(); }
