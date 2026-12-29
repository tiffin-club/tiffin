// Somebody who came by a link and has no account (Guest.tsx, src/carried), in a real browser on the real worker: what they would change goes
// to an AI of theirs by the line that was copied, its version plays there, and only then are they asked to sign in: node tests/visitor.e2e.mjs
import { two, work, check, until } from './two.mjs';
const t = await two(Number(process.env.PORT ?? 8871)), { ana, ben, sql, put, BASE, browser } = t;
const html = work('Little house', '#8F5A3C', '#ffffff'), night = (name) => work('Little house', '#24344F', '#ffffff').replace('</h1>', `</h1><p id="v">${name}</p>`);
try {
  const id = await put(ana, 'Little house', html); sql(`UPDATE pages SET lounge_at=${Date.now()}, link_gen=1 WHERE id='${id}'`);
  check((await ana.j(`/api/pages/${id}/remixable`, 'POST', { on: true })).on, 'its maker lets others make versions of it');
  // What two people said to it, one of them liked.
  await ben.j('/api/comment', 'POST', { page: id, text: 'I want to open the door' }); const said = (await ana.j('/api/comment', 'POST', { page: id, text: 'A boat at the pier' })).items; await ana.j('/api/comment/vote', 'POST', { id: said.find((c) => /door/.test(c.text)).id, vote: 'up' });
  const person = async (n, w, h) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] }), app = await ctx.newPage(), opened = [], errors = [];
    await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
    // The pictures a browser of tiffin's takes a moment later (src/page/covers.ts) are not taken here: each work has one of its colour.
    const pic = (o) => { if (Array.isArray(o)) o.forEach(pic); else if (o && typeof o === 'object') { if (/^pg_/.test(o.id) && o.color && !o.cover) o.cover = `/pic/${o.color.slice(1)}.svg`; Object.values(o).forEach(pic); } return o; };
    await ctx.route(/\/pic\/\w+\.svg/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844"><rect width="390" height="844" fill="#${/pic\/(\w+)/.exec(r.request().url())[1]}"/><circle cx="195" cy="380" r="90" fill="#fff"/></svg>` }));
    await ctx.route(/\/api\/(?!carried|me|comments)/, async (r) => { if (r.request().method() !== 'GET') return r.continue(); const a = await r.fetch().catch(() => null), j = await a?.json().catch(() => null); return a ? r.fulfill(j ? { response: a, json: pic(j) } : { response: a }) : undefined; });
    app.on('pageerror', (e) => errors.push(e.message)); await ctx.route(/chatgpt\.com|claude\.ai|gemini\.google/, (r) => { opened.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: 'their AI' }); });
    const shot = async (name) => { if (process.env.SHOTS) { await app.waitForTimeout(900); await app.screenshot({ path: `${process.env.SHOTS}/${n}-${name}.png` }); } };
    const plays = (words) => until(async () => { for (const f of app.frames()) if (/\/play\//.test(f.url()) && await f.evaluate((w) => document.body.innerText.includes(w), words).catch(() => false)) return true; return false; }, words + ' on the stage', 25_000);
    const code = async () => /\/c\/[2-9A-Z-]+/.exec(await app.evaluate(() => navigator.clipboard.readText()))?.[0];
    const asksSignIn = () => app.evaluate(() => Boolean(document.querySelector('.reach')));
    const open = async () => { await app.goto(`${BASE}/?p=${id}`); await app.locator('.focus-say').waitFor({ timeout: 20_000 }); await app.waitForTimeout(800); };
    const is = () => app.evaluate(() => { const a = document.querySelector('.app'); return a.hasAttribute('data-alone') ? 'none' : a.hasAttribute('data-small') ? 'small' : 'up'; }), touch = (x, y) => (w < 600 ? app.touchscreen.tap(x, y) : app.mouse.click(x, y));
    /** Their hand on the work twice, and at rest. */
    const hands = async () => { if (await is() !== 'none') return; await touch(w / 2 - 60, 140); await app.waitForTimeout(700); await touch(w / 2 + 60, 160); await until(async () => await is() === 'up', 'the way to say it', 4000); await app.waitForTimeout(450); };
    const say = async (words) => { await hands(); await app.locator('.focus-say').click(); await app.getByRole('textbox').fill(words); await app.keyboard.press('Enter'); await app.locator('.tk-yours').waitFor({ timeout: 8000 }); };
    return { is, touch, hands, ctx, app, opened, errors, shot, plays, code, asksSignIn, open, say };
  };
  const send = (c, body) => fetch(BASE + c, { method: 'POST', headers: { 'content-type': 'text/html' }, body }), read = (c) => fetch(BASE + c + '/page.html').then((r) => r.text());
  const calm = () => sql("DELETE FROM spend WHERE key LIKE 'visit:%' OR key LIKE 'askpage:%'");

  for (const [n, w, h] of [['phone', 390, 844], ['desk', 1440, 900]]) {
    calm(); const v = await person(n, w, h), { app } = v; await v.open();
    // The work alone, whatever is waited; one touch brings nothing, two and a rest bring the way to say something, and it steps back.
    await v.plays('Little house'); await app.waitForTimeout(3600); const seen = () => app.evaluate(() => [...document.querySelectorAll('.focus-exit, .focus-more, .focus-sound, .focus-pause, .focus-hand, .focus-say, .reel-name')].filter((e) => getComputedStyle(e).opacity !== '0' && getComputedStyle(e).visibility !== 'hidden').map((e) => e.className)); check(await v.is() === 'none' && !(await seen()).length, `${n}: opened by its link, the work alone ${await seen()}`); await v.shot('0-alone');
    await v.touch(w / 2 - 60, 140); await app.waitForTimeout(1200); check(await v.is() === 'none', `${n}: one touch is the work's`); await v.touch(w / 2 + 60, 160); await until(async () => await v.is() === 'up', 'the way to say it', 4000); const at = Date.now(); await app.waitForTimeout(500); await v.shot('0-door');
    check(await app.locator('.visit-door .who').count() === 2, `${n}: with the faces of who said something`); await until(async () => await v.is() === 'small', 'a mark', 6000); check(Date.now() - at > 3000, `${n}: left alone, it steps back to a mark`); await v.touch(w / 2 - 60, 140); await v.touch(w / 2 + 60, 160); await app.waitForTimeout(1200); check(await v.is() === 'small', `${n}: and stays one`);
    await app.locator('.focus-say').click(); await app.getByRole('textbox').waitFor(); check(await app.getByPlaceholder('What would you change?').count() === 1, `${n}: the field asks what they would change`); await v.shot('1-field'); await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' });
    await v.say('A night full of stars'); check(await app.locator('.tk-said').first().innerText() === 'A night full of stars', `${n}: what they said stands there`); check((await app.locator('.tk-said p').allInnerTexts()).join() === 'I want to open the door,A boat at the pier', `${n}: over what others said, the most liked first`); check(!await v.asksSignIn(), `${n}: and nothing asks them to sign in`); await v.shot('2-said');
    check(await app.evaluate(() => [...document.querySelectorAll('.tk-yours button, .tk-said button')].every((b) => b.getBoundingClientRect().height >= 44)), `${n}: every way on is 44 px`);
    await app.locator('.tk-said button').first().click(); await app.getByRole('textbox').fill('A night full of falling stars'); await app.keyboard.press('Enter'); await app.locator('.tk-yours').waitFor(); check(await app.locator('.tk-said').first().innerText() === 'A night full of falling stars', `${n}: pressed, it is changed`);
    // The choice, and then the AI straight from the glass.
    await app.getByRole('button', { name: 'Make yours', exact: true }).click(); await app.locator('.cl-six').waitFor(); check((await app.locator('.cl-code').innerText()).includes('“A night full of falling stars”'), `${n}: the slip says their words, not a code`); await v.shot('3-choice'); const first = await v.code();
    await app.keyboard.press('Escape'); await app.locator('.cl-paste').waitFor({ state: 'detached' });
    const t0 = Date.now(); await app.getByRole('button', { name: 'Make yours with Claude' }).click({ timeout: 5000 }); await app.locator('.cl-field').waitFor({ timeout: 5000 }); await until(() => v.opened.length, 'their AI open', 6000); check(Date.now() - t0 >= 1250, `${n}: its AI opens once the place has been seen`);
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
    await app.locator('.keepit-two').waitFor({ timeout: 8000 }); await v.shot('7-yours'); { const b = await app.locator('.keepit-two button').boundingBox(); await app.mouse.move(b.x + 20, b.y + 20); await app.mouse.down(); await app.waitForTimeout(400); check(await app.locator('.focus-over[data-on]').count() === 1, `${n}: held, the one it came from is seen`); await v.shot('7-was'); await app.mouse.up(); check(await app.locator('.focus-over[data-on]').count() === 0, `${n}: let go, theirs`); }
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
  await v.app.getByRole('button', { name: 'Make yours with ChatGPT' }).click({ timeout: 5000 }); await until(() => v.opened.length, 'their AI open', 8000); const now = await v.code(); check(now && now !== old, 'past its time, the press makes a new line, and that is what was copied');
  check((await send(now, night('Snowed'))).ok, 'which their AI sends by'); await v.app.bringToFront(); await v.plays('Snowed'); check(!v.errors.length, 'no error in the page ' + v.errors.join(' | '));
  // A game, with controls of its own at its foot: the way to say something comes over that too.
  const g = await put(ana, 'Pier', `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Pier</title><style>html,body{margin:0;height:100%;background:#24344F;color:#fff;touch-action:none}nav{position:fixed;inset:auto 0 0;height:150px;display:flex;gap:8px}nav button{flex:1;font-size:20px}</style></head><body><h1>Pier</h1><nav><button>Left</button><button>Jump</button><button>Right</button></nav><script>let x=0;for(const k of ['touchstart','pointerdown','touchmove'])addEventListener(k,(e)=>{x++;if(e.cancelable)e.preventDefault()},{passive:false});addEventListener('keydown',()=>x++);(function f(){requestAnimationFrame(f)})()</script></body></html>`);
  sql(`UPDATE pages SET lounge_at=${Date.now()}, link_gen=1 WHERE id='${g}'`); await ana.j(`/api/pages/${g}/remixable`, 'POST', { on: true }); const q = await person('game', 390, 844); await q.app.goto(`${BASE}/?p=${g}`); await q.plays('Pier'); await q.app.locator('.focus-say').waitFor({ state: 'attached', timeout: 15_000 }); await q.app.waitForTimeout(1500); await q.hands(); check(await q.app.locator('.focus-say').isVisible(), 'over a game with controls of its own, it comes all the same'); await q.shot('door'); await q.app.locator('.focus-say').click(); await q.app.getByRole('textbox').waitFor({ timeout: 5000 }); await q.ctx.close();
  // Shut by its maker: no way to say it that would come to nothing.
  await ana.j(`/api/pages/${id}/remixable`, 'POST', { on: false }); const s = await person('shut', 390, 844); await s.app.goto(`${BASE}/?p=${id}`); await s.plays('Little house'); await s.app.waitForTimeout(1500); check(await s.app.locator('.focus-say').count() === 0, 'closed to versions, it offers none');
  console.log('visitor: all ok');
} catch (e) { for (const c of browser.contexts()) for (const p of c.pages()) if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/stop-${Math.random().toString(36).slice(2, 5)}.png` }).catch(() => undefined); console.log('STOP', e.stack); process.exitCode = 1; } finally { await t.done(); process.exit(); }
