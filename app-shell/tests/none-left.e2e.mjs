// One agent at least (web/src/one-agent.ts), in a real browser on the real worker: a new account that leaves in the middle of connecting is
// back at the same step, one whose agents are all gone is brought to connecting as they speak to a work, and what they said is kept.
//   vite build && node tests/none-left.e2e.mjs        (SHOTS=<dir> to keep screenshots, SWAP=1 at a desk)
import { check, two, work } from './two.mjs';

const { BASE, sql, ana, connect, put, done } = await two(8871);
try {
  await ana.app.emulateMedia({ reducedMotion: 'reduce' });
  const room = ana.app.locator('.signin.room[aria-label="Bring your agent"]'), pair = room.locator('.pair'), line = ana.app.locator('.cl-paste'), over = () => ana.app.evaluate(() => { const r = document.querySelector('.cl-copy').getBoundingClientRect(); return Boolean(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.cl-copy')); }), email = 'ana.new@example.com';
  const boats = await put(ana, 'Paper boats', work('Paper boats', '#F4EAD8', '#23405C'));
  // As an account is that Google has just made: no agent yet.
  sql(`UPDATE people SET email = '${email}', agent_at = NULL WHERE email = '${ana.email}'`); ana.email = email;
  await ana.app.goto(BASE + '/'); await room.waitFor(); check(true, 'a new account is at its first agent'); await ana.shot('1-new');
  await pair.click(); await line.waitFor(); await ana.app.waitForTimeout(800); check(await over(), 'the line hangs over the screen it was asked for on'); await ana.app.reload(); await room.waitFor(); await ana.app.waitForTimeout(800);
  check(await line.count() === 0 && await pair.isVisible(), 'gone in the middle of it and back, they are at the same step, with a line to take anew'); await ana.shot('2-back');
  await pair.click(); await line.waitFor(); const code = /[2-9A-Z]{4}(?:-[2-9A-Z]{4}){2}/.exec(await line.innerText())[0];
  await ana.app.goto('about:blank');
  check((await fetch(BASE + '/oauth/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, client_name: 'Pickle' }) })).ok, 'the agent takes the line while they are away');
  await ana.app.goto(BASE + '/'); await ana.app.waitForTimeout(2500); check(await room.count() === 0, 'back again, they are in'); await ana.shot('3-in');

  // Its keys run out.
  sql('DELETE FROM app_tokens');
  await ana.play(boats); check(await room.count() === 0, 'with none left, a work is there to watch all the same');
  const speak = async (words) => { ana.app.setDefaultTimeout(6000); try { await ana.app.locator('.focus-more').click(); await ana.app.waitForTimeout(900); await ana.shot('s1-' + words.length); await ana.app.getByRole('button', { name: 'Change it', exact: true }).click(); await ana.app.waitForTimeout(900); await ana.shot('s2-' + words.length); await ana.line.fill(words); } catch (e) { console.log('BTN', await ana.app.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetWidth && getComputedStyle(b).visibility !== 'hidden').map((b) => b.getAttribute('aria-label') || b.textContent).join(' | '))); throw e; } await ana.app.keyboard.press('Enter'); };
  await speak('Make the sea warmer');
  await room.waitFor({ timeout: 10000 }); await ana.app.waitForTimeout(1500); check(await room.getByRole('button', { name: 'Back to the work' }).isVisible(), 'as they speak to it, they are brought to connecting'); await ana.shot('4-none-left');
  await pair.click(); await line.waitFor(); await ana.app.waitForTimeout(800); await ana.shot('4-line'); check(await over(), 'here too the line hangs over it'); await ana.app.keyboard.press('Escape'); await line.waitFor({ state: 'detached' }); check(await room.count() === 1, 'Escape puts the line away, and the screen stays');
  await ana.app.keyboard.press('Escape'); await room.waitFor({ state: 'detached' });
  const kept = () => ana.app.evaluate(async (id) => JSON.stringify(await (await fetch(`/api/pages/${id}/asks`, { credentials: 'same-origin' })).json()).includes('Make the sea warmer'), boats);
  check((await ana.stage())?.id === boats && await kept(), 'one Escape, and the work is there, what they said kept'); await ana.shot('5-kept');
  await speak('And the boats slower'); await room.waitFor({ timeout: 10000 });
  connect(ana); await room.waitFor({ state: 'detached', timeout: 10000 });
  check((await ana.stage())?.id === boats && await kept(), 'connected, the work comes back by itself, and their words are still there'); await ana.shot('6-on');
  check(!ana.errors.length, 'nothing broke: ' + ana.errors.join(' | '));
} finally { await done(); }
