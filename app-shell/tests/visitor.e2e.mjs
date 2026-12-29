// Somebody who came by a link and has no account (Guest.tsx, src/carried), in a real browser on the real worker: what they would change goes
// to an AI of theirs by the line that was copied, its version plays there, and only then are they asked to sign in: node tests/visitor.e2e.mjs
import { two, work, check, until } from './two.mjs';
const t = await two(Number(process.env.PORT ?? 8871)), { ana, sql, put, BASE, browser } = t;
const html = work('Little house', '#8F5A3C', '#ffffff'), night = (name) => work('Little house', '#24344F', '#ffffff').replace('</h1>', `</h1><p id="v">${name}</p>`);
try {
  const id = await put(ana, 'Little house', html); sql(`UPDATE pages SET lounge_at=${Date.now()}, link_gen=1 WHERE id='${id}'`);
  check((await ana.j(`/api/pages/${id}/remixable`, 'POST', { on: true })).on, 'its maker lets others make versions of it');
  const person = async (n, w, h) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] }), app = await ctx.newPage(), opened = [], errors = [];
    await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
    // Safari's rule for a tab, in this browser: it opens in a press, or in a timer begun in one and no more than a second after it (WebKit, DOMTimer.cpp, UserGestureIndicator.h).
    await ctx.addInitScript(() => { let press = null; const timer = window.setTimeout, open = window.open; window.__shut = 0; addEventListener('click', () => { press = performance.now(); }, true); addEventListener('click', () => { press = null; });
      window.setTimeout = (f, ms, ...x) => { const its = press; return timer.call(window, typeof f !== 'function' ? f : () => { press = its !== null && performance.now() - its <= 1000 ? its : null; try { f(...x); } finally { queueMicrotask(() => { press = null; }); } }, ms); };
      window.open = (...x) => { if (press === null) { window.__shut++; return null; } return open.apply(window, x); }; });
    app.on('pageerror', (e) => errors.push(e.message)); await ctx.route(/chatgpt\.com|claude\.ai|gemini\.google/, (r) => { opened.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: 'their AI' }); });
    const shot = async (name) => { if (process.env.SHOTS) { await app.waitForTimeout(900); await app.screenshot({ path: `${process.env.SHOTS}/${n}-${name}.png` }); } };
    const plays = (words) => until(async () => { for (const f of app.frames()) if (/\/play\//.test(f.url()) && await f.evaluate((w) => document.body.innerText.includes(w), words).catch(() => false)) return true; return false; }, words + ' on the stage', 25_000);
    const code = async () => /\/c\/[2-9A-Z-]+/.exec(await app.evaluate(() => navigator.clipboard.readText()))?.[0];
    const asksSignIn = () => app.evaluate(() => Boolean(document.querySelector('.reach')));
    const open = async () => { await app.goto(`${BASE}/?p=${id}`); await app.locator('.focus-say').waitFor({ timeout: 20_000 }); await app.waitForTimeout(800); };
    const say = async (words) => { await app.locator('.focus-say').click(); await app.getByRole('textbox').fill(words); await app.keyboard.press('Enter'); await app.locator('.tk-yours').waitFor({ timeout: 8000 }); };
    return { ctx, app, opened, errors, shot, plays, code, asksSignIn, open, say };
  };
  const send = (c, body) => fetch(BASE + c, { method: 'POST', headers: { 'content-type': 'text/html' }, body }), read = (c) => fetch(BASE + c + '/page.html').then((r) => r.text());
  const calm = () => sql("DELETE FROM spend WHERE key LIKE 'visit:%' OR key LIKE 'askpage:%'");

  for (const [n, w, h] of [['phone', 390, 844], ['desk', 1440, 900]]) {
    calm(); const v = await person(n, w, h), { app } = v; await v.open();
    await app.locator('.focus-say').click(); await app.getByRole('textbox').waitFor(); check(await app.getByPlaceholder('What would you change?').count() === 1, `${n}: the field asks what they would change`); await v.shot('1-field'); await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' });
    await v.say('A night full of stars'); check(await app.locator('.tk-said').innerText() === 'A night full of stars', `${n}: what they said stands there`); check(!await v.asksSignIn(), `${n}: and nothing asks them to sign in`); await v.shot('2-said');
    check(await app.evaluate(() => [...document.querySelectorAll('.tk-yours button, .tk-said button')].every((b) => b.getBoundingClientRect().height >= 44)), `${n}: every way on is 44 px`);
    await app.locator('.tk-said button').click(); await app.getByRole('textbox').fill('A night full of falling stars'); await app.keyboard.press('Enter'); await app.locator('.tk-yours').waitFor(); check(await app.locator('.tk-said').innerText() === 'A night full of falling stars', `${n}: pressed, it is changed`);
    // The choice, and then the AI straight from the glass.
    await app.getByRole('button', { name: 'Make yours', exact: true }).click(); await app.locator('.cl-six').waitFor(); check((await app.locator('.cl-code').innerText()).includes('“A night full of falling stars”'), `${n}: the slip says their words, not a code`); await v.shot('3-choice'); const first = await v.code();
    await app.keyboard.press('Escape'); await app.locator('.cl-paste').waitFor({ state: 'detached' });
    const t0 = Date.now(); await app.getByRole('button', { name: 'Make yours with Claude' }).click({ timeout: 5000 }); await app.locator('.cl-field').waitFor({ timeout: 5000 }); await until(() => v.opened.length, 'their AI open', 6000); check(Date.now() - t0 >= 800, `${n}: its AI opens once the place has been seen, and while the press still counts`);
    const code = await v.code(); check(code && code === first, `${n}: the line is the same one, for the AI it may be with already`); check(v.opened.length === 1 && !v.opened.some((u) => u.includes(code.slice(3))), `${n}: and its code is in no address that opens`);
    check((await app.locator('.cl-typed').innerText()).startsWith('I was watching') && !(await app.locator('.cl-typed').innerText()).includes('/c/'), `${n}: the field shows their words alone`); await app.bringToFront(); await v.shot('4-place');
    // The AI reads it, and cannot send. The tab was let go of meanwhile.
    const src = await read(code); check(src.includes('Little house'), `${n}: the AI reads the work`); await app.locator('.cl-came').waitFor({ timeout: 9000 }); await app.locator('.cl-paste').waitFor({ state: 'detached', timeout: 6000 }); await app.locator('.tk-room[data-state="on"]').waitFor(); await v.shot('5-with');
    await v.open(); await app.locator('.focus-say').click(); await app.locator('.tk-room[data-state="on"]').waitFor({ timeout: 8000 }); check(true, `${n}: loaded again, it is still with their AI`);
    await app.getByRole('button', { name: 'Add the file' }).waitFor({ timeout: 30_000 }); await v.shot('6-late');
    const files = async (body) => { const c = app.waitForEvent('filechooser'); await app.getByRole('button', { name: 'Add the file' }).click(); await (await c).setFiles({ name: 'page.html', mimeType: 'text/html', buffer: Buffer.from(body) }); };
    await files(html); await app.getByText('It came back', { exact: true }).waitFor({ timeout: 15_000 }); check(true, `${n}: a file that is the work as it was is told so`);
    if (n === 'phone') await files(night('By hand')); else check((await send(code, night('By hand'))).ok, `${n}: or their AI sends it`);
    await v.plays('By hand'); await app.locator('.keepit').waitFor({ timeout: 8000 }); check(!await v.asksSignIn(), `${n}: their version plays, and asks for nothing`); await v.shot('7-yours');
    // The same talk goes on in their AI, and what plays is its next version.
    check((await send(code, night('Again'))).ok, `${n}: the AI sends it once more`);
    if (n === 'phone') {
      await v.open().catch(() => undefined); await v.plays('Again'); check(true, `${n}: come back by the same link, what plays is theirs, as it is now`);
      await app.locator('.keepit').waitFor({ timeout: 8000 }); await app.getByRole('button', { name: 'Sign in to keep it' }).click(); await until(v.asksSignIn, 'the sign-in'); await v.shot('8-signin');
      await app.getByRole('button', { name: /test person/ }).click(); const room = app.locator('.signin.room'); await room.getByRole('button', { name: 'Skip' }).click({ timeout: 25_000 }); await room.getByRole('button', { name: 'Agree', exact: true }).click({ timeout: 8000 }); await app.waitForTimeout(2500); const j = (p, m = 'GET', b) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [p, m, b]);
      console.log('     after the sign-in:', app.url(), JSON.stringify((await j('/api/me'))?.person?.name ?? (await j('/api/me')))); await v.shot('9-signed');
      const mine = await until(async () => { const m = JSON.stringify(await j('/api/mine/tiffins')); return /Little house/.test(m) && m; }, 'it in Mine', 12_000).catch(() => null); check(mine, `${n}: signed in, it is in Mine`); check(!await app.locator('.keepit').count(), `${n}: and nothing asks to keep it any more`); await v.shot('10-kept');
    }
    check(!v.errors.length, `${n}: no error in the page ${v.errors.join(' | ')}`); await v.ctx.close();
  }
  // Nobody took it in its five minutes: a new code, by the press that sends it.
  calm(); const v = await person('late', 390, 844); await v.open(); await v.say('Snow'); await v.app.getByRole('button', { name: 'Make yours', exact: true }).click(); await v.app.locator('.cl-six').waitFor(); const old = await v.code(); await v.app.keyboard.press('Escape'); await v.app.locator('.cl-paste').waitFor({ state: 'detached' });
  await v.app.evaluate(() => { const l = JSON.parse(localStorage.getItem('tiffin.carry')); localStorage.setItem('tiffin.carry', JSON.stringify({ ...l, until: Date.now() - 1 })); }); await v.open(); await v.app.locator('.focus-say').click(); await v.app.locator('.tk-yours').waitFor(); check(true, 'opened again, what they said stands there');
  await v.app.getByRole('button', { name: 'Make yours with ChatGPT' }).click({ timeout: 5000 }); /* The new line is the server's, and by then the press is over: the place stands there, and its own button opens the AI. */ await v.app.locator('.cl-goes').click({ timeout: 8000 }); await until(() => v.opened.length, 'their AI open', 8000); const now = await v.code(); check(now && now !== old, 'past its time, the press makes a new line, and that is what was copied');
  check((await send(now, night('Snowed'))).ok, 'which their AI sends by'); await v.app.bringToFront(); await v.plays('Snowed'); check(!v.errors.length, 'no error in the page ' + v.errors.join(' | '));
  // Shut by its maker: no way to say it that would come to nothing.
  await ana.j(`/api/pages/${id}/remixable`, 'POST', { on: false }); const s = await person('shut', 390, 844); await s.app.goto(`${BASE}/?p=${id}`); await s.plays('Little house'); await s.app.waitForTimeout(1500); check(await s.app.locator('.focus-say').count() === 0, 'closed to versions, it offers none');
  console.log('visitor: all ok');
} catch (e) { for (const c of browser.contexts()) for (const p of c.pages()) if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/stop-${Math.random().toString(36).slice(2, 5)}.png` }).catch(() => undefined); console.log('STOP', e.stack); process.exitCode = 1; } finally { await t.done(); process.exit(); }
