// What stands at the foot of a page on tiffin's card in a chat, in a real browser (src/connector/view.ts FOOT): the maker's AIs, the
// line said to one of them while the page plays on, a change that waits for their word, and the page as it was.
//   node tests/card-foot.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { chat, read } from './_host/chat.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const HOME = 'https://tiffin.test', ID = 'pg_000000000001';
const { cards, APP_URI } = await read('connector/card.ts'), { pickers, PICK_APP_URI } = await read('connector/picker.ts'), { MARKS } = await read('connector/marks.ts'), { away } = await read('play/away.ts'), { withBridge } = await read('play/bridge.ts');
const view = cards(HOME).find((p) => p.uri === APP_URI), row = pickers(HOME).find((p) => p.uri === PICK_APP_URI);
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const until = async (what, f, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await f().catch(() => false)) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('never came: ' + what); };
const drawn = (sky, sea, sun, boat) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" style="position:absolute;width:100%;height:100%"><rect width="390" height="844" fill="${sky}"/><circle cx="280" cy="240" r="52" fill="${sun}"/><path d="M0 520q98-26 195 0t195 0v324H0z" fill="${sea}"/><path d="M120 500h130l-26 38h-80z" fill="${boat}"/><path d="M184 496V400l58 84z" fill="${sun}"/></svg>`;
const scene = (is, ...c) => away(withBridge(`<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body data-is="${is}" style="margin:0;height:100vh;overflow:hidden;background:${c[0]}">${drawn(...c)}</body></html>`), `${HOME}/play/${ID}/~k/`);
const DAY = ['#8fc3d9', '#2f6f86', '#fff3c4', '#7a3b2a'], NIGHT = ['#14213a', '#0b1424', '#e8ecf5', '#d98f6a'];
const claude = { name: 'Claude', say: 'Claude', face: MARKS.claude }, gpt = { name: 'ChatGPT', say: 'ChatGPT', face: MARKS.openai }, aside = { name: 'Aside', say: 'Aside' };
const AIS = [{ ...claude, hears: true, here: true }, { ...gpt, hears: true }, aside];
const foot = (o = {}) => ({ ais: AIS, to: 'Claude', fixes: ['Make the title readable on a phone'], is: 'idle', ...o });
const page = (is, colours, stamp, o = {}) => ({ title: 'Low tide', url: `${HOME}/?p=${ID}`, html: scene(is, ...colours), data: null, mine: {}, stamp, version: 1, foot: foot(), ...o });
const LOOK = (is, phone, tablet, web) => ({ is, on: { phone, tablet, web }, says: 'In words' }), looked = (v) => v.locator('.looked > i').evaluateAll((s) => s.map((i) => i.getAttribute('data-has')));
const PIC = `${HOME}/mcp/picture/${ID}/1/k`;

const browser = await chromium.launch();
const opened = async (now, gives = {}, size = { width: 1200, height: 860 }, of = view, result = { page: ID, title: 'Low tide' }) => {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, deviceScaleFactor: process.env.SHOTS ? 2 : 1 }), asked = [];
  await ctx.exposeFunction('tool', async ({ name, arguments: a }) => { asked.push({ name, ...a }); return now.answers(name, a); });
  await ctx.route(HOME + '/**', (r) => { const u = r.request().url(); return u === PIC ? r.fulfill({ contentType: 'image/svg+xml', body: drawn(...DAY) }) : u.includes('/mcp/play/') ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: page('day', DAY, '', { foot: undefined }) }) : r.fulfill({ status: 404, body: '' }); });
  return { ...(await chat(ctx, of, { result: { structuredContent: result }, ...gives })), ctx, asked };
};
const is = (v) => v.frameLocator('#stage iframe >> nth=-1').locator('body').getAttribute('data-is'), said = (v) => v.locator('.words span').textContent(), button = (v, name) => v.locator('#foot').getByRole('button', { name, exact: true });
const shot = async (c, name) => { if (process.env.SHOTS) { await c.page.waitForTimeout(600); await c.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
/** Every control of it a finger can take, none over another, all of it on the stage. */
const fits = async (v, what) => {
  const bad = await v.locator('#stage').evaluate(async (s) => {
    await Promise.all(s.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})));
    const S = s.getBoundingClientRect(), bs = [...s.querySelectorAll('#foot button:not(.veil)')].filter((b) => b.offsetParent).map((b) => [b.getAttribute('aria-label'), b.getBoundingClientRect(), !!b.closest('.strip,.faces')]);
    return bs.flatMap(([n, r, slides], i) => [...(r.width < 43.5 || r.height < 43.5 ? [`${n} is ${r.width}x${r.height}`] : []), ...(!slides && (r.left < S.left - 1 || r.right > S.right + 1 || r.bottom > S.bottom + 1 || r.top < S.top - 1) ? [`${n} is off the stage`] : []),
      ...bs.slice(i + 1).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(([m]) => `${n} is over ${m}`)]);
  });
  same(bad, [], what);
};

try {
  await Promise.all([
    (async () => {
      // The whole way round: said to another AI of theirs, taken, changed, looked at beside the one before, kept.
      let at = page('day', DAY, 'd.1'), press = 'old', asks = 0;
      const now = { answers(name, a) {
        if (name === 'open_page') { const beside = { _meta: { 'tiffin/press': press } }; return a.was ? { structuredContent: page('was', DAY, '', { foot: undefined }), ...beside } : { structuredContent: a.have === at.stamp ? { same: at.stamp, foot: at.foot } : at, ...beside }; }
        // What the card was given has run out once.
        if (a.press !== 'new') { press = 'new'; return { structuredContent: { error: 'PRESS' } }; }
        if (a.ask) { asks++; at = { ...at, foot: foot({ ais: AIS.map((x) => (x.name === a.to ? { ...x, has: 'asked' } : x)), is: 'waiting', text: 'Sent to ChatGPT', by: gpt, has: 'asked', open: 'https://chatgpt.com/?q=x' }) }; return { structuredContent: { foot: at.foot } }; }
        at = { ...at, version: 2, foot: foot({ before: { at: 1, picture: PIC, by: claude } }) }; return { structuredContent: { foot: at.foot, kept: true } };
      } };
      const c = await opened(now, { before: 'Make me a page of the tide where I grew up', after: 'It is in your Mine, private.' }), v = c.view;
      await until('the page playing, with their AIs', async () => (await is(v)) === 'day' && (await v.locator('.faces button').count()) === 3);
      same(await v.locator('.faces button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label'))), ['Change it, with Claude', 'ChatGPT, hears you', 'Aside, waits to be opened'], 'who there is');
      await fits(v, 'the row in the message'); await shot(c, 'rest');
      // In the message, with the page playing on: a face, then the words.
      await button(v, 'ChatGPT, hears you').click();
      same([await v.locator('#foot input').evaluate((i) => [i === document.activeElement, i.placeholder]), await v.locator('html').getAttribute('data-mode'), await v.locator('#stage iframe').count()], [[true, 'Change it with ChatGPT'], null, 1], 'the line, over the page');
      await fits(v, 'the line'); await shot(c, 'line');
      // Escape puts the line away alone, and what was typed is there again.
      await v.locator('#foot input').pressSequentially('Make it n'); await v.locator('#foot input').press('Escape');
      same(await v.locator('#foot .saying').count(), 0, 'put away');
      await button(v, 'Play Low tide').count(); await v.getByRole('button', { name: 'Play Low tide' }).click(); await until('beside the chat', async () => (await v.locator('html').getAttribute('data-mode')) === 'fullscreen');
      await v.locator('.faces button').nth(1).click(); same(await v.locator('#foot input').inputValue(), 'Make it n', 'what was typed');
      // The page changes under them while they type: neither the words nor the keys are lost.
      at = page('dusk', ['#d98f6a', '#6f3b2f', '#ffe9c4', '#2b1a16'], 'd.2');
      await until('a change while they type', async () => (await is(v)) === 'dusk', 9000);
      await v.locator('#foot input').pressSequentially('ight');
      same(await v.locator('#foot input').evaluate((i) => [i.value, i === document.activeElement]), ['Make it night', true], 'what they were typing');
      await v.locator('#foot input').press('Enter');
      await until('asked', async () => (await said(v)) === 'Sent to ChatGPT');
      same([asks, c.asked.filter((a) => a.ask).map((a) => [a.ask, a.to]), await v.locator('#foot .saying').count(), (await c.said('ui/message')).length], [1, [['Make it night', 'ChatGPT'], ['Make it night', 'ChatGPT']], 0, 0], 'said once, to the one they chose');
      await fits(v, 'waiting'); await shot(c, 'waiting');
      // Back in the message it is looked in on still.
      await v.getByRole('button', { name: 'Back to the chat' }).click();
      at = { ...at, foot: foot({ ais: AIS.map((x) => (x.name === 'ChatGPT' ? { ...x, has: 'on' } : x)), to: 'ChatGPT', is: 'taken', text: 'ChatGPT is on it', by: gpt, has: 'on' }) };
      await until('taken', async () => (await said(v)) === 'ChatGPT is on it', 9000); await shot(c, 'taken');
      at = page('night', NIGHT, 'n.1', { version: undefined, said: 'It is night, and the moon has a path', foot: foot({ to: 'ChatGPT', is: 'held', text: 'It is night, and the moon has a path', by: gpt, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude }, look: LOOK('passed', 'ok', 'ok', 'fix') }) });
      await until('the change', async () => (await is(v)) === 'night' && (await said(v)).startsWith('It is night'), 9000);
      same(await looked(v), ['ok', 'ok', 'fix'], 'where it plays, under what changed');
      same(await v.locator('.said').textContent(), 'Yours alone until you show everyone', 'whose it is'); await fits(v, 'the change'); await shot(c, 'held');
      await v.getByRole('button', { name: 'Play Low tide' }).click(); await until('beside the chat', async () => (await v.locator('html').getAttribute('data-mode')) === 'fullscreen');
      await button(v, 'Before').click(); await until('as it was', async () => (await is(v)) === 'was' && (await said(v)) === 'Before');
      same(await v.locator('.ways button').allTextContents(), ['Undo'], 'what can be done there'); await shot(c, 'before');
      await new Promise((r) => setTimeout(r, 6500)); same(await is(v), 'was', 'it stands until they turn it back');
      await button(v, 'After').click(); await until('as it is', async () => (await is(v)) === 'night');
      await button(v, 'Show everyone').click(); await until('shown', async () => (await said(v)) === 'Shown to everyone'); await shot(c, 'kept');
      await until('at rest', async () => !(await v.locator('.pill').isVisible())); same(c.asked.filter((a) => a.keep).map((a) => a.keep), ['ab'.repeat(10)], 'their yes, once, to the change they saw');
      await c.ctx.close();
    })(),
    (async () => {
      // A phone, with no room beside the chat. What is said to the AI they are talking to is their own next line there; where the app will not pass it on, it is there to take.
      const at = page('day', DAY, 'd.1'), now = { at: { ...at, foot: foot({ look: LOOK('waiting', 'unchecked', 'unchecked', 'unchecked') }) }, answers: (name, a) => ({ structuredContent: a.have === now.at.stamp ? { same: a.have, foot: now.at.foot } : now.at }) };
      const c = await opened(now, { modes: ['inline'], maxHeight: 560, theme: 'dark' }, { width: 390, height: 844 }), v = c.view;
      await until('their AIs', async () => (await v.locator('.faces button').count()) === 3); await fits(v, 'the row on a phone'); await shot(c, 'phone');
      // Just put up, tiffin's look at it is seen while it is on, a moment once it is in, then gone; the row is as it was.
      await until('its look, on', async () => (await looked(v)).join() === 'unchecked,unchecked,unchecked', 9000); same(await v.locator('.faces button').first().innerText(), 'Change it', 'the word beside them'); await fits(v, 'the look on a phone'); await shot(c, 'phone-look');
      now.at = { ...at, foot: foot({ look: LOOK('passed', 'ok', 'ok', 'ok') }) }; await until('its look, in', async () => (await looked(v)).join() === 'ok,ok,ok', 9000); await shot(c, 'phone-looked');
      await until('gone by itself', async () => !(await v.locator('.pill').isVisible()), 6000); now.at = at;
      await button(v, 'Change it, with Claude').tap(); await fits(v, 'the line on a phone'); await shot(c, 'phone-line');
      await button(v, 'Make the title readable on a phone').tap();
      await until('said in the chat', async () => (await c.said('ui/message')).length === 1);
      same([(await c.said('ui/message'))[0].content[0].text, c.asked.some((a) => a.ask), await v.locator('#foot .saying').count()], [`Change tiffin ${ID}@1: Make the title readable on a phone`, false, 0], 'their own words, about this page');
      // The AI answers with a card of its own. The change comes up in this one too, where it was asked for.
      now.at = page('night', NIGHT, 'n.1', { version: undefined, foot: foot({ is: 'held', text: 'It is night', by: claude, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude }, look: LOOK('passed', 'ok', 'ok', 'fix') }) });
      same(await is(v), 'day', 'nothing yet');
      const next = await chat(c.ctx, view, { modes: ['inline'], maxHeight: 560, result: { structuredContent: { page: ID, title: 'Low tide' } } });
      await until('the change on both', async () => (await is(next.view)) === 'night' && (await is(v)) === 'night' && (await said(v)) === 'It is night' && (await button(v, 'Keep').isVisible()));
      await c.ctx.close(); now.at = at;
      const d = await opened(now, { modes: ['inline'], maxHeight: 560, refuseSay: true }, { width: 320, height: 568 }), w = d.view;
      await until('their AIs', async () => (await w.locator('.faces button').count()) === 3); await fits(w, 'the row on the smallest phone');
      await button(w, 'Change it, with Claude').tap(); await w.locator('#foot input').fill('Warmer'); await fits(w, 'the line on the smallest phone'); await button(w, 'Send').tap();
      await until('there to take', async () => (await w.locator('.tells').textContent()) === `Change tiffin ${ID}@1: Warmer`); same(await w.locator('#foot input').inputValue(), 'Warmer', 'and not lost');
      await d.ctx.close();
    })(),
    (async () => {
      // What two of their AIs noticed: a mark on each face, and its words on the line to it alone, one press from being said or put away.
      let ais = [{ ...claude, hears: true, here: true, noticed: 'Thursday is 1.9 m, not 2.9' }, { ...gpt, hears: true }, { ...aside, noticed: 'Show the wind too' }];
      const at = () => page('day', DAY, 'd.1', { foot: foot({ ais }) }), now = { answers(name, a) {
        if (name === 'open_page') return { structuredContent: a.have === 'd.1' ? { same: 'd.1', foot: at().foot } : at(), _meta: { 'tiffin/press': 'k' } };
        ais = ais.map((x) => (x.name === (a.hide ?? a.to) ? { ...x, noticed: undefined, ...(a.ask ? { has: 'asked' } : {}) } : x)); return { structuredContent: { foot: at().foot } };
      } };
      const c = await opened(now, { modes: ['inline'], maxHeight: 560 }, { width: 390, height: 844 }), v = c.view, chips = () => v.locator('.strip .chip').allTextContents();
      await until('their AIs', async () => (await v.locator('.faces button').count()) === 3);
      same(await v.locator('.faces button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label'))), ['Change it, with Claude, noticed: Thursday is 1.9 m, not 2.9', 'ChatGPT, hears you', 'Aside, waits to be opened, noticed: Show the wind too'], 'who noticed what');
      await fits(v, 'the row with marks'); await shot(c, 'noticed');
      await v.locator('.faces button').first().tap(); same(await chips(), ['Thursday is 1.9 m, not 2.9', 'Make the title readable on a phone', 'Hide'], 'what this one noticed, first'); await fits(v, 'the line with a mark'); await shot(c, 'noticed-line');
      await v.locator('.strip .ai').nth(1).tap(); same(await chips(), ['Make the title readable on a phone'], 'nothing by this one');
      await v.locator('.strip .ai').nth(2).tap(); same(await chips(), ['Show the wind too', 'Make the title readable on a phone', 'Hide'], 'and by the other');
      await button(v, 'Show the wind too').tap(); await until('said', async () => c.asked.some((a) => a.ask)); same(c.asked.filter((a) => a.ask).map((a) => [a.ask, a.to]), [['Show the wind too', 'Aside']], 'to the one that noticed it');
      await v.locator('.faces button').first().tap(); await button(v, 'Hide what Claude noticed').tap(); await until('hidden', async () => (await chips()).join() === 'Make the title readable on a phone'); same(c.asked.filter((a) => a.hide).map((a) => a.hide), ['Claude'], 'put away once');
      await c.ctx.close();
    })(),
    (async () => {
      // Said to one that nothing reaches by itself: it is not with it yet, with its words to copy, and its mark is there once, with no ring that says it was asked.
      const at = page('day', DAY, 'd.1', { foot: foot({ is: 'waiting', text: 'Not with Aside yet', by: aside, has: 'unsent', copy: 'Take ask ak_1 from tiffin: "Warmer"' }) }), c = await opened({ answers: () => ({ structuredContent: at }) }, {}, { width: 390, height: 844 }), v = c.view;
      await until('not with it', async () => (await said(v)) === 'Not with Aside yet'); await fits(v, 'the way to it'); await shot(c, 'unsent');
      same([await button(v, 'Copy for Aside').isVisible(), await v.locator('.words .face').evaluate((f) => getComputedStyle(f, '::after').content), await v.locator('.faces .ai[data-out]').evaluateAll((b) => b.map((x) => x.title)), await v.locator('.faces .face').count()], [true, 'none', ['Aside'], 2], 'one mark for it, and the way to it');
      await c.ctx.close();
    })(),
    (async () => {
      // An app that keeps nothing for the card: their yes is given on tiffin. The longest words there are leave every button whole.
      const long = 'The headline now holds on one line at every size and the boat leaves a wake that follows the tide', at = page('night', NIGHT, 'n.1', { version: undefined, foot: foot({ is: 'held', text: long, by: aside, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude }, look: LOOK('passed', 'ok', 'ok', 'fix') }) });
      const now = { answers: (name) => ({ structuredContent: name === 'open_page' ? at : { error: 'PRESS' } }) };
      const c = await opened(now, { modes: ['inline'], maxHeight: 560 }, { width: 320, height: 568 }), v = c.view;
      await until('the change', async () => (await said(v)) === long); await fits(v, 'long words on the smallest phone'); await shot(c, 'phone-held');
      await button(v, 'Show everyone').tap(); await until('tiffin opened', async () => (await c.said('ui/open-link')).length === 1);
      same([(await c.said('ui/open-link'))[0].url, await said(v)], [`${HOME}/?p=${ID}`, long], 'where it is kept, and that it is not yet');
      await c.ctx.close();
    })(),
    (async () => {
      // Someone else's work in the row, open to spin-offs: one press, and the words go to the chat. One that is not has nothing there.
      const works = [{ page: ID, title: 'Low tide', maker: 'marina', template: true, url: `${HOME}/?p=${ID}` }, { page: 'pg_000000000002', title: 'High tide', maker: 'marina', template: false, url: `${HOME}/?p=pg_000000000002` }];
      const c = await opened({ answers: () => { throw new Error('nothing of theirs to ask for'); } }, {}, { width: 390, height: 844 }, row, { works }), v = c.view;
      await v.getByRole('button', { name: 'Play Low tide' }).tap(); await until('the one word', async () => (await v.locator('#foot').innerText()).trim() === 'Change it'); await fits(v, 'the word on someone else’s'); await shot(c, 'theirs');
      await button(v, 'Change it').tap(); await v.locator('#foot input').fill('Set it at night'); await v.locator('#foot input').press('ArrowRight'); same(await is(v), 'day', 'the arrows are the field’s');
      await shot(c, 'theirs-line'); await v.locator('#foot input').press('Enter');
      await until('said', async () => (await c.said('ui/message')).length === 1); same((await c.said('ui/message'))[0].content[0].text, `Make me a spin-off of tiffin ${ID}@1, as a new private page: Set it at night`, 'as their own');
      await v.locator('#row .play').nth(1).tap(); await until('the next', async () => (await v.locator('#bar .name').textContent()) === 'High tide' && (await v.locator('#stage iframe.on').count()) === 1); same(await v.locator('#foot').isVisible().catch(() => false), false, 'nothing there');
      await c.ctx.close();
    })(),
  ]);
  console.log('card-foot: ok');
} finally { await browser.close(); }
