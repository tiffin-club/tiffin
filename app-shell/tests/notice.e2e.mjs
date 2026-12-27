// What an AI of a person's noticed in their page (web/src/AskLine.tsx Pins, src/ask/notice.ts): a dot on the ⋯ tells of it, and nothing lies on
// the work until it is set back; there its mark stands where it was seen, and nothing of the work changes until its person presses it and says it. On a phone and at a desk, in a real browser on the real
// worker (tests/two.mjs).
//   vite build && node tests/notice.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until } from './two.mjs';

const { BASE, sql, ana, ben, connect, put, done } = await two(8836);
const DAYS = [['Mon', 1.2], ['Tue', 1.4], ['Wed', 1.7], ['Thu', 2.9], ['Fri', 2.0], ['Sat', 1.8], ['Sun', 1.5]];
const tide = (more = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tide this week</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;padding:max(9vh,64px) 24px 24px;background:#fff;color:#1c1c1e;font:16px/1.4 system-ui}h1{margin:0;font-size:26px}.b{height:34vh;margin-top:48px;display:flex;align-items:flex-end;gap:8px;border-bottom:1px solid #d1d1d6}.b i{flex:1;background:#3f73d8;font-style:normal;text-align:center}.b b{position:relative;top:-24px;font-weight:400;font-size:14px}.d{display:flex;gap:8px;margin-top:8px}.d span{flex:1;text-align:center}ul{list-style:none;margin:24px 0 0;padding:0}li{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid #e5e5ea}</style></head><body><h1>Tide this week</h1><p style="margin:4px 0 0">Height in metres, at the harbour</p><div class="b">${DAYS.map(([d, h]) => `<i id="${d}" style="height:${h * 30}%"><b>${h}</b></i>`).join('')}</div><div class="d">${DAYS.map(([d]) => `<span>${d}</span>`).join('')}</div><ul>${DAYS.map(([d, h]) => `<li><span>${d}</span><span>${h} m</span></li>`).join('')}</ul>${more}</body></html>`;
try {
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_2', 'ChatGPT', '[]', 0);`);
  for (const p of [ana, ben]) {
    const size = p.app.viewportSize(), at = size.width >= 720 ? 'a desk' : 'a phone'; connect(p);
    const page = await put(p, 'Tide this week', tide()), who = `(SELECT id FROM people WHERE email = '${p.email}')`;
    sql(`INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${p.name}-2', 'refresh', id, 'c_2', ${Date.now() + 3_600_000} FROM people WHERE email = '${p.email}'; DELETE FROM page_checks WHERE page_id = '${page}';`);
    await p.play(page); await p.back(); await until(p.way, 'their AIs'); await p.shot('0-before');
    const pins = () => p.app.evaluate(() => [...document.querySelectorAll('.pin')].map((e) => { const b = e.getBoundingClientRect(); return { is: e.getAttribute('aria-label'), x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; })), told = () => p.app.locator('.focus-more[data-news]').count(), frame = () => p.app.frames().find((f) => f.url().includes(`/play/${page}`));
    check((await pins()).length === 0 && !(await told()), `${at}: nothing noticed, no pin`);
    // Where the wrong bar is on this very screen, as the AI that played it saw it.
    const thu = await frame().evaluate(() => { const b = document.getElementById('Thu').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + 40) }; });
    const was = await p.j(`/api/pages/${page}/asks`), out = await p.ai('notice_page', { id: `${page}@1`, words: 'Thursday is 1.9 m, not 2.9', ...thu, ...size }); check(/Nothing of the page has changed/.test(out), `${at}: ${out}`);
    // ChatGPT's, of the whole page: no point, so no pin.
    sql(`INSERT INTO noticed (page_id, app, words, seen, at) SELECT id, 'ChatGPT', 'Show the wind too', CAST(updated_at AS TEXT), 2 FROM pages WHERE id = '${page}';`);
    await p.play(page); await until(told, 'the dot on the ⋯'); check((await pins()).length === 0, `${at}: a dot on the ⋯ tells of it, and nothing lies on the work`); await p.shot('1-told');
    // Set back, the point is where the work now draws it.
    await p.back(); await p.app.waitForFunction(() => document.querySelector('.stage').getAnimations().length === 0); const spot = await p.app.evaluate(({ x, y }) => { const e = document.querySelector('.stage'), b = e.getBoundingClientRect(), s = b.width / e.offsetWidth; return { x: b.left + x * s, y: b.top + y * s }; }, thu);
    const [pin, ...more] = await until(async () => { const x = await pins(); return x.length && x; }, 'the pin');
    check(pin.is === 'Claude noticed: Thursday is 1.9 m, not 2.9' && !more.length && Math.abs(pin.x - spot.x) <= 1 && Math.abs(pin.y - spot.y) <= 1 && Math.abs(pin.w - 44) < .5 && Math.abs(pin.h - 44) < .5, `${at}: it stands on the bar it is about: ${JSON.stringify(pin)}`);
    check((await p.way())?.is.endsWith('Claude noticed: Thursday is 1.9 m, not 2.9. ChatGPT noticed: Show the wind too'), `${at}: and the line tells of both: ${(await p.way())?.is}`);
    check((await p.j(`/api/pages/${page}/asks`)).mine.length === was.mine.length && await frame().evaluate(() => document.querySelectorAll('li')[3].textContent) === 'Thu2.9 m', `${at}: the page is as it was, and nothing was asked of it`); await p.shot('1-pin');
    // Pressed, the line is up to that AI with its words in it: not said yet.
    await p.app.locator('.pin').click(); await p.line.waitFor(); await p.app.waitForTimeout(300);
    check(await p.line.inputValue() === 'Thursday is 1.9 m, not 2.9' && await p.line.getAttribute('placeholder') === 'Change it with Claude' && (await p.j(`/api/pages/${page}/asks`)).mine.length === 0, `${at}: a press on it brings its words to the line, said to no one yet`);
    check((await pins()).length === 1, `${at}: and the pin stays, to show what they are about`); await p.shot('2-line');
    const chips = () => p.over.locator('.saying-chip').allTextContents(); check((await chips()).join() === 'Hide', `${at}: its words are not there twice: ${await chips()}`);
    await p.over.locator('.saying-to').click(); const other = await p.over.locator('.ai[title^="ChatGPT "]').getAttribute('aria-label'); check(/^ChatGPT, .*, noticed: Show the wind too$/.test(other), `${at}: the other's row says that it noticed something: ${other}`);
    await p.over.locator('.ai[title^="ChatGPT "]').click(); check((await chips()).join('|') === 'Show the wind too|Hide' && (await pins()).length === 0, `${at}: turned to the other, what that one noticed is there: ${await chips()}`); await p.shot('3-other');
    // Hidden, it is gone, and does not come back in other words.
    await p.over.getByRole('button', { name: 'Hide what ChatGPT noticed' }).click(); await until(async () => !(await chips()).length, 'hidden'); check((await p.j(`/api/pages/${page}/asks`)).noticed.length === 1, `${at}: hidden, it is gone`);
    await p.app.keyboard.press('Escape'); await p.over.waitFor({ state: 'detached' });
    // The page moved under it: a pin there would point at something else.
    if (at === 'a phone') { await p.whole(); await frame().evaluate(() => { document.body.style.minHeight = '200vh'; scrollTo(0, 120); }); await p.app.waitForTimeout(300); await p.back(); await p.app.waitForTimeout(300); check((await pins()).length === 0 && /noticed/.test((await p.way()).is), `${at}: scrolled, the pin is gone and the line still tells`); await p.play(page); await p.back(); await until(async () => (await pins()).length, 'opened again, it is back'); }
    // A still press on it is no move of the page; one on a control of its own is.
    const press = (x, y) => (at === 'a phone' ? p.app.touchscreen.tap(x, y) : p.app.mouse.click(x, y)), way = await frame().evaluate(() => { const b = document.createElement('button'); b.textContent = 'In feet'; b.style.cssText = 'position:fixed;top:12px;right:12px;width:96px;height:44px'; b.onclick = () => { document.querySelector('.b').style.height = '20vh'; }; document.body.append(b); const r = b.getBoundingClientRect(); return { x: r.left + 48, y: r.top + 22 }; });
    await p.whole(); await press(40, 40); await p.app.waitForTimeout(900); check((await pins()).length === 1, `${at}: a still press on the page sets it back, with the pin there`);
    await p.whole(); await press(way.x, way.y); await p.app.waitForTimeout(900); await p.back(); check((await pins()).length === 0, `${at}: a press on the page's own control, and it is gone`); await p.play(page); await p.back(); await until(async () => (await pins()).length, 'opened again, it is back');
    // On another size of screen the page is laid out otherwise: no pin, and its words are still on the line.
    await p.app.setViewportSize({ width: size.width, height: Math.round(size.height * .7) }); await p.back(); await until(async () => !(await pins()).length, 'no pin on another screen'); await p.open('Claude'); check((await chips()).join('|') === 'Thursday is 1.9 m, not 2.9|Hide', `${at}: on another size of screen, its words are on the line: ${await chips()}`); await p.shot('4-short');
    await p.app.keyboard.press('Escape'); await p.over.waitFor({ state: 'detached' }); await p.app.setViewportSize(size); await p.app.waitForTimeout(400); await p.back(); await until(async () => (await pins()).length, 'back on its own size');
    // Said: it is an ask as any other, and the mark goes with it. What comes of it is another page, with no mark on it.
    await p.app.locator('.pin').focus(); await p.app.keyboard.press('Enter'); await p.line.waitFor(); await p.app.keyboard.press('Enter'); await p.over.waitFor({ state: 'detached' }); await p.back(); await until(async () => await p.says() === 'Not with Claude yet', 'said'); check((await pins()).length === 0 && !(await p.app.locator('.pin').count()), `${at}: said, the pin is gone`); await p.shot('5-said');
    const ask = (await p.j(`/api/pages/${page}/asks`)).mine[0]; check(ask.words === 'Thursday is 1.9 m, not 2.9' && ask.for === 'Claude', `${at}: to Claude, in its words`);
    await p.ai('take_ask', { id: ask.id }); await p.ai('update_page', { id: page, ask: ask.id, html: tide('<!-- -->').replaceAll('2.9', '1.9').replace('height:87%', 'height:57%'), change_description: 'Thursday reads 1.9 m' });
    await until(async () => await frame()?.evaluate(() => document.querySelectorAll('li')[3]?.textContent).catch(() => null) === 'Thu1.9 m', 'the change'); await p.app.waitForTimeout(500); check((await pins()).length === 0 && !(await p.j(`/api/pages/${page}/asks`)).noticed, `${at}: changed, there is no mark on it`); await p.shot('6-came');
  }
  // Someone else who plays it sees no mark, and an AI leaves none on what is not its person's.
  const hers = (await ana.j('/api/mine')).pages?.[0]?.id; if (hers) check(/is left on a page of the person's own|no such page/.test(await ben.ai('notice_page', { id: hers, words: 'Warmer' })), 'none on someone else\'s page');
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
