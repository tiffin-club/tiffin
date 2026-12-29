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
  await ctx.route(HOME + '/**', (r) => { const u = r.request().url(); return u === PIC ? r.fulfill({ contentType: 'image/svg+xml', body: drawn(...DAY) }) : u.includes('/mcp/play/') ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: page('day', DAY, '', { foot: undefined, ...(u.includes('000003') ? { html: scene('day', ...DAY).replace('<head>', '<head><meta name="tiffin-mode" content="play">') } : {}) }) }) : r.fulfill({ status: 404, body: '' }); });
  return { ...(await chat(ctx, of, { result: { structuredContent: result }, ...gives })), ctx, asked };
};
const is = (v) => v.frameLocator('#stage iframe >> nth=-1').locator('body').getAttribute('data-is'), said = (v) => v.locator('.said').textContent(), button = (v, name) => v.locator('#under').getByRole('button', { name, exact: true }), field = (v) => v.locator('.tell input'), ais = (v) => v.locator('.strip .ai'), names = (v) => ais(v).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')));
const everyone = (v) => v.getByRole('radio', { name: 'Everyone' });
const shot = async (c, name) => { if (process.env.SHOTS) { await c.page.waitForTimeout(600); await c.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
/** Every control of it a finger can take, none over another, all of it on the stage. */
const fits = async (v, what) => {
  const bad = await v.locator('body').evaluate(async (s) => {
    await Promise.all(s.getAnimations({ subtree: true }).filter((a) => a.animationName !== 'goes').map((a) => a.finished.catch(() => {})));
    const S = s.getBoundingClientRect(), bs = [...document.querySelectorAll('#under button, #foot button:not(.veil)')].filter((b) => b.offsetParent).map((b) => [b.getAttribute('aria-label'), ((r) => (getComputedStyle(b, '::after').position === 'absolute' ? new DOMRect(r.x, r.y - 8, r.width, r.height + 16) : r))(b.getBoundingClientRect()), !!b.closest('.strip,.faces,.hand')]);
    return bs.flatMap(([n, r, slides], i) => [...(r.width < 43.5 || r.height < 43.5 ? [`${n} is ${r.width}x${r.height}`] : []), ...(!slides && (r.left < S.left - 1 || r.right > S.right + 1 || r.bottom > S.bottom + 1 || r.top < S.top - 1) ? [`${n} is off the stage`] : []),
      ...bs.slice(i + 1).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(([m]) => `${n} is over ${m}`)]);
  });
  same(bad, [], what);
};

try {
  await Promise.all([
    (async () => {
      // Where a new work stands to the Lounge: one button, as in the app. Held on its way it goes on from there; in the Lounge it says first what it would do.
      const MIN = 60_000, sent = [], to = { false: { lounge: 'rest', left: 7.5 * MIN, spins: true }, on: { lounge: 'goes', left: 7.5 * MIN, spins: true }, true: { lounge: 'in', spins: true }, out: { lounge: 'out' } }; let inn = false;
      const at = { ...page('day', DAY, 'w.1', { foot: undefined }), spins: true, lounge: 'goes', left: 7.5 * MIN };
      const c = await opened({ answers(name, a) { if (name === 'open_page') return { structuredContent: at }; sent.push([a.lounge, a.by_itself]); const r = inn ? to.out : to[a.by_itself ? 'on' : a.lounge]; return { structuredContent: r }; } }), v = c.view, w = v.locator('.whr'), says = async () => (await w.locator('.ww > span').first().textContent());
      await until('its place', async () => await w.count() === 1); same([await says(), await w.getAttribute('aria-label')], ['Loungein 8 min', 'Goes to the Lounge in 8 min. Hold it'], 'on its way'); await fits(v, 'with where it stands'); await shot(c, 'where-goes');
      await w.click(); await until('held', async () => await says() === 'Held'); await shot(c, 'where-held'); await w.click(); await until('let go on', async () => await says() === 'Loungein 8 min'); same(sent, [[false, undefined], [true, true]], 'one press each');
      at.lounge = 'in'; at.stamp = 'w.2'; delete at.left; inn = true; const d = await opened({ answers(name, a) { if (name === 'open_page') return { structuredContent: at }; sent.push([a.lounge, a.by_itself]); return { structuredContent: to.out }; } }), dv = d.view, all = dv.locator('.dots'); await until('the row that is settled', async () => await all.count() > 0); await all.first().click(); const x = dv.locator('.whr');
      await x.click(); same([await x.getAttribute('aria-label'), sent.length], ['Take out', 2], 'it says first what it would do'); await shot(d, 'where-arm'); await d.page.waitForTimeout(400); await x.click(); await until('taken out', async () => await dv.locator('.whr[data-st=held]').count() === 1); same(sent.at(-1), [false, undefined], 'and does it when pressed again');
      await c.ctx.close(); await d.ctx.close();
    })(),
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
      await until('the page playing', async () => (await is(v)) === 'day'); await fits(v, 'at rest'); await shot(c, 'rest');
      // The line under the work, taken up: over it whom it can go to. The page plays on.
      await field(v).click(); same(await names(v), ['Claude, hears you', 'ChatGPT, hears you', 'Aside, waits to be opened'], 'who there is');
      await ais(v).nth(1).click();
      same([await field(v).evaluate((i) => [i === document.activeElement, i.placeholder]), await v.locator('html').getAttribute('data-mode'), await v.locator('#stage iframe').count()], [[true, 'Change something with ChatGPT'], null, 1], 'the line, to the one they chose');
      await fits(v, 'the line'); await shot(c, 'line');
      // Escape puts it away alone, and what was typed is there still.
      await field(v).pressSequentially('Make it n'); await field(v).press('Escape');
      same([await v.locator('.strip').isVisible(), await field(v).inputValue()], [false, 'Make it n'], 'put away, and kept'); await field(v).click();
      // The page changes while they type: neither the words nor the keys are lost.
      at = page('dusk', ['#d98f6a', '#6f3b2f', '#ffe9c4', '#2b1a16'], 'd.2'); await c.page.evaluate(() => 0);
      const again = await chat(c.ctx, view, { result: { structuredContent: { page: ID, title: 'Low tide' } } }); await c.page.bringToFront();
      await until('a change while they type', async () => (await is(v)) === 'dusk', 9000); await again.page.close(); await field(v).focus(); await field(v).press('End');
      await field(v).pressSequentially('ight'); same(await field(v).inputValue(), 'Make it night', 'what they were typing'); await field(v).press('Enter');
      await until('asked', async () => (await said(v)) === 'Sent to ChatGPT');
      same([asks, c.asked.filter((a) => a.ask).map((a) => [a.ask, a.to]), await field(v).inputValue(), (await c.said('ui/message')).length], [1, [['Make it night', 'ChatGPT'], ['Make it night', 'ChatGPT']], '', 0], 'said once, to the one they chose');
      await fits(v, 'waiting'); await shot(c, 'waiting');
      at = { ...at, foot: foot({ ais: AIS.map((x) => (x.name === 'ChatGPT' ? { ...x, has: 'on' } : x)), to: 'ChatGPT', is: 'taken', text: 'ChatGPT is on it', by: gpt, has: 'on' }) };
      await until('taken', async () => (await said(v)) === 'ChatGPT is on it', 9000); await shot(c, 'taken');
      at = page('night', NIGHT, 'n.1', { version: undefined, said: 'It is night, and the moon has a path', foot: foot({ to: 'ChatGPT', is: 'held', text: 'It is night, and the moon has a path', by: gpt, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude }, look: LOOK('failed', 'ok', 'ok', 'fix') }) });
      await until('the change', async () => (await is(v)) === 'night' && (await said(v)).startsWith('It is night'), 9000);
      same(await looked(v), ['ok', 'ok', 'fix'], 'where it plays, beside what changed');
      same(await v.locator('.two button').evaluateAll((b) => b.map((x) => [x.textContent, x.getAttribute('aria-checked')])), [['Only you', 'true'], ['Everyone', 'false']], 'who sees it'); await fits(v, 'the change'); await shot(c, 'held');
      await button(v, 'Before').click(); await until('as it was', async () => (await is(v)) === 'was');
      same(await v.locator('.way').allTextContents(), ['Undo', 'After'], 'what can be done there'); await shot(c, 'before');
      await new Promise((r) => setTimeout(r, 6500)); same(await is(v), 'was', 'it stands until they turn it back');
      await button(v, 'After').click(); await until('as it is', async () => (await is(v)) === 'night');
      await everyone(v).click(); await until('shown', async () => (await said(v)) === 'Shown to everyone'); await shot(c, 'kept');
      await until('at rest', async () => !(await v.locator('.two').isVisible())); same(c.asked.filter((a) => a.keep).map((a) => a.keep), ['ab'.repeat(10)], 'their yes, once, to the change they saw');
      await c.ctx.close();
    })(),
    (async () => {
      // A phone, with no room beside the chat. What is said to the AI they are talking to is their own next line there; where the app will not pass it on, it is there to take.
      const at = page('day', DAY, 'd.1'), now = { at: { ...at, foot: foot({ look: LOOK('waiting', 'unchecked', 'unchecked', 'unchecked') }) }, answers: (name, a) => ({ structuredContent: a.have === now.at.stamp ? { same: a.have, foot: now.at.foot } : now.at }) };
      const c = await opened(now, { modes: ['inline'], maxHeight: 560, theme: 'dark' }, { width: 390, height: 844 }), v = c.view;
      await until('the page', async () => (await is(v)) === 'day'); await fits(v, 'at rest on a phone'); await shot(c, 'phone');
      // Just put up, tiffin's look at it is seen while it is on, a moment once it is in, then gone.
      await until('its look, on', async () => (await looked(v)).join() === 'unchecked,unchecked,unchecked', 9000); await fits(v, 'the look on a phone'); await shot(c, 'phone-look');
      now.at = { ...at, foot: foot({ look: LOOK('passed', 'ok', 'ok', 'ok') }) }; await until('its look, in', async () => (await looked(v)).join() === 'ok,ok,ok', 9000); await shot(c, 'phone-looked');
      await until('gone by itself', async () => !(await looked(v)).length, 6000); now.at = at;
      await field(v).tap(); await fits(v, 'the line on a phone'); await shot(c, 'phone-line');
      await button(v, 'Make the title readable on a phone').tap();
      await until('said in the chat', async () => (await c.said('ui/message')).length === 1);
      same([(await c.said('ui/message'))[0].content[0].text, c.asked.some((a) => a.ask), await v.locator('.strip').isVisible()], [`Change tiffin ${ID}@1: Make the title readable on a phone`, false, false], 'their own words, about this page');
      // The AI answers with a card of its own. The change comes up in this one too, where it was asked for.
      now.at = page('night', NIGHT, 'n.1', { version: undefined, foot: foot({ is: 'held', text: 'It is night', by: claude, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude }, look: LOOK('passed', 'ok', 'ok', 'fix') }) });
      same(await is(v), 'day', 'nothing yet');
      const next = await chat(c.ctx, view, { modes: ['inline'], maxHeight: 560, result: { structuredContent: { page: ID, title: 'Low tide' } } });
      await until('the change on both', async () => (await is(next.view)) === 'night' && (await is(v)) === 'night' && (await said(v)) === 'It is night' && (await everyone(v).isVisible()));
      await c.ctx.close(); now.at = at;
      const d = await opened(now, { modes: ['inline'], maxHeight: 560, refuseSay: true }, { width: 320, height: 568 }), w = d.view;
      await until('the page', async () => (await is(w)) === 'day'); await fits(w, 'at rest on the smallest phone');
      await field(w).tap(); await field(w).fill('Warmer'); await fits(w, 'the line on the smallest phone'); await button(w, 'Send').tap();
      await until('there to take', async () => (await w.locator('.tells').textContent()) === `Change tiffin ${ID}@1: Warmer`); same(await field(w).inputValue(), 'Warmer', 'and not lost');
      await d.ctx.close();
    })(),
    (async () => {
      // What two of their AIs noticed: a mark on each face, and its words on the line to it alone, one press from being said or put away.
      let theirs = [{ ...claude, hears: true, here: true, noticed: 'Thursday is 1.9 m, not 2.9' }, { ...gpt, hears: true }, { ...aside, noticed: 'Show the wind too' }];
      const at = () => page('day', DAY, 'd.1', { foot: foot({ ais: theirs }) }), now = { answers(name, a) {
        if (name === 'open_page') return { structuredContent: a.have === 'd.1' ? { same: 'd.1', foot: at().foot } : at(), _meta: { 'tiffin/press': 'k' } };
        theirs = theirs.map((x) => (x.name === (a.hide ?? a.to) ? { ...x, noticed: undefined, ...(a.ask ? { has: 'asked' } : {}) } : x)); return { structuredContent: { foot: at().foot } };
      } };
      const c = await opened(now, { modes: ['inline'], maxHeight: 560 }, { width: 390, height: 844 }), v = c.view, chips = () => v.locator('.strip .chip').allTextContents();
      await until('the page', async () => (await is(v)) === 'day'); await field(v).tap();
      same(await chips(), ['Thursday is 1.9 m, not 2.9', 'Make the title readable on a phone', 'Hide'], 'what this one noticed, first'); await fits(v, 'the line with what it noticed'); await shot(c, 'noticed-line');
      await ais(v).nth(1).tap(); same(await chips(), ['Make the title readable on a phone'], 'nothing by this one');
      await ais(v).nth(2).tap(); same(await chips(), ['Show the wind too', 'Make the title readable on a phone', 'Hide'], 'and by the other');
      await button(v, 'Show the wind too').tap(); await until('said', async () => c.asked.some((a) => a.ask)); same(c.asked.filter((a) => a.ask).map((a) => [a.ask, a.to]), [['Show the wind too', 'Aside']], 'to the one that noticed it');
      await until('put away', async () => !(await v.locator('.strip').isVisible())); await field(v).tap(); await ais(v).first().tap(); await button(v, 'Hide what Claude noticed').tap(); await until('hidden', async () => (await chips()).join() === 'Make the title readable on a phone'); same(c.asked.filter((a) => a.hide).map((a) => a.hide), ['Claude'], 'put away once');
      await c.ctx.close();
    })(),
    (async () => {
      // Said to one that nothing reaches by itself: it is not with it yet, with its words to copy, and its mark is there once, with no ring that says it was asked.
      const at = page('day', DAY, 'd.1', { foot: foot({ is: 'waiting', text: 'Not with Aside yet', by: aside, has: 'unsent', copy: 'Take ask ak_1 from tiffin: "Warmer"' }) }), c = await opened({ answers: () => ({ structuredContent: at }) }, {}, { width: 390, height: 844 }), v = c.view;
      await until('not with it', async () => (await said(v)) === 'Not with Aside yet'); await fits(v, 'the way to it'); await shot(c, 'unsent');
      same([await button(v, 'Copy for Aside').isVisible(), await v.locator('.chg .face').evaluate((f) => getComputedStyle(f, '::after').content)], [true, 'none'], 'its mark, and the way to it');
      await c.ctx.close();
    })(),
    (async () => {
      // An app that keeps nothing for the card: their yes is given on tiffin. The longest words there are leave every button whole.
      const long = 'The headline now holds on one line at every size and the boat leaves a wake that follows the tide', at = page('night', NIGHT, 'n.1', { version: undefined, foot: foot({ is: 'held', text: long, by: aside, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude }, look: LOOK('passed', 'ok', 'ok', 'fix') }) });
      const now = { answers: (name) => ({ structuredContent: name === 'open_page' ? at : { error: 'PRESS' } }) };
      const c = await opened(now, { modes: ['inline'], maxHeight: 560 }, { width: 320, height: 568 }), v = c.view;
      await until('the change', async () => (await said(v)) === long); await fits(v, 'long words on the smallest phone'); await shot(c, 'phone-held');
      await everyone(v).tap(); await until('tiffin opened', async () => (await c.said('ui/open-link')).length === 1);
      same([(await c.said('ui/open-link'))[0].url, await said(v)], [`${HOME}/?p=${ID}`, long], 'where it is kept, and that it is not yet');
      await c.ctx.close();
    })(),
    (async () => {
      // Someone else's work in the row, open to spin-offs: the one word stands in the bar, off the work, and the words go to the chat. One that is not has nothing there.
      const works = [{ page: ID, title: 'Low tide', maker: 'marina', template: true, url: `${HOME}/?p=${ID}` }, { page: 'pg_000000000002', title: 'High tide', maker: 'marina', template: false, url: `${HOME}/?p=pg_000000000002` }, { page: 'pg_000000000003', title: 'Slack tide', maker: 'marina', template: true, url: `${HOME}/?p=pg_000000000003` }];
      const c = await opened({ answers: () => { throw new Error('nothing of theirs to ask for'); } }, {}, { width: 390, height: 844 }, row, { works }), v = c.view;
      await v.getByRole('button', { name: 'Play Low tide' }).tap(); const word = v.locator('#bar').getByRole('button', { name: 'Spin it off', exact: true });
      await until('the one word', () => word.isVisible()); same([await word.innerText(), await v.locator('#foot').isVisible()], ['Spin-off', false], 'in the bar, and nothing on the work'); await fits(v, 'the word on someone else’s'); same(await v.locator('#bar .pick').isVisible(), true, 'and the pick stays beside it on a phone'); await shot(c, 'theirs');
      await word.tap(); same(await v.locator('#foot input').getAttribute('placeholder'), 'Spin it off', 'the line says it');
      await v.locator('#foot input').fill('Half'); await word.tap(); same([await v.locator('#foot input').count(), await v.locator('#foot input').inputValue()], [1, 'Half'], 'pressed again, the one line and what is written stay'); await v.locator('#foot input').fill('Set it at night'); await v.locator('#foot input').press('ArrowRight'); same(await is(v), 'day', 'the arrows are the field’s');
      await shot(c, 'theirs-line'); await v.locator('#foot input').press('Enter');
      await until('said', async () => (await c.said('ui/message')).length === 1); same((await c.said('ui/message'))[0].content[0].text, `Make me a spin-off of tiffin ${ID}@1, as a new private page: Set it at night`, 'as their own');
      await v.locator('#row .play').nth(1).tap(); await until('the next', async () => (await v.locator('#bar .name').textContent()) === 'High tide' && (await v.locator('#stage iframe.on').count()) === 1); same([await v.locator('#foot').isVisible().catch(() => false), await word.isVisible()], [false, false], 'nothing there');
      // One played with the hands has it too: held while the line is up, and it goes on as the line goes.
      await v.locator('#row .play').nth(2).tap(); await until('a game', async () => (await v.locator('#bar .name').textContent()) === 'Slack tide' && await word.isVisible());
      const held = () => v.frameLocator('#stage iframe').locator('html').evaluate((h) => h.hasAttribute('data-tf-still'));
      await word.tap(); await until('held', held); await v.locator('#foot input').press('Escape'); await until('on it goes', async () => !(await held())); same(await v.locator('#foot').isVisible(), false, 'and nothing over it');
      await c.ctx.close();
    })(),
    (async () => {
      // Beside the chat nothing asked for lies on a work that plays. Paused, the word stands by it; the line comes up over its foot, and what they said is seen on the word until it is done.
      let at = page('day', DAY, 'd.1'); const now = { answers(name, a) { if (name === 'open_page') return { structuredContent: a.have === at.stamp ? { same: at.stamp, foot: at.foot } : at, _meta: { 'tiffin/press': 'k' } }; if (a.ask) { at = { ...at, foot: foot({ is: 'waiting', text: 'Sent to ChatGPT', by: gpt, has: 'asked' }) }; return { structuredContent: { foot: at.foot } }; } return { structuredContent: { mine: {} } }; } };
      const c = await opened(now, {}), v = c.view, word = v.getByRole('button', { name: 'Change something', exact: true });
      await until('the page', async () => (await is(v)) === 'day'); await v.getByRole('button', { name: 'Play Low tide' }).click(); await until('beside the chat', async () => (await v.locator('html').getAttribute('data-mode')) === 'fullscreen');
      same([await word.isVisible(), await v.locator('#under').isVisible()], [false, false], 'nothing asked for as it plays'); await shot(c, 'panel');
      await v.getByRole('button', { name: 'Pause', exact: true }).click(); await until('the word', () => word.isVisible()); same(await word.innerText(), 'Change', 'one word'); await shot(c, 'panel-paused');
      await word.click(); await until('the line', () => field(v).evaluate((i) => i === document.activeElement && i.offsetWidth > 0)); await fits(v, 'the line beside the chat'); await shot(c, 'panel-line');
      await field(v).press('Escape'); same([await field(v).isVisible(), await v.locator('html').getAttribute('data-mode')], [false, 'fullscreen'], 'Escape puts the line away alone');
      await word.click(); await ais(v).nth(1).click(); await field(v).fill('Make it night'); await field(v).press('Enter');
      await until('said', async () => c.asked.some((a) => a.ask === 'Make it night' && a.to === 'ChatGPT')); await until('with it', () => v.locator('#say .three').isVisible()); await shot(c, 'panel-sent');
      at = page('night', NIGHT, 'n.1', { version: undefined, foot: foot({ is: 'held', text: 'It is night', by: gpt, change: 'ab'.repeat(10), before: { at: 1, picture: PIC, by: claude } }) });
      await until('the change, in its place', async () => (await is(v)) === 'night', 9000); await until('a word to give', () => v.locator('#say[data-word]').isVisible());
      await v.locator('#say').click(); await until('who sees it', () => everyone(v).isVisible()); await fits(v, 'the change beside the chat'); await shot(c, 'panel-change');
      await field(v).press('Escape'); await v.getByRole('button', { name: 'Play', exact: true }).click(); same(await v.locator('#say').isVisible(), false, 'gone as it plays');
      await c.ctx.close();
    })(),
  ]);
  console.log('card-foot: ok');
} finally { await browser.close(); }
