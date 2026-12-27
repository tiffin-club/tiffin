// Said out loud to a work while it plays (CONTEXT.md Ask): the microphone in the line, on the place with no agents of its own. The words
// are written in the line as they are heard and go once the person has gone quiet. In a real browser on the real worker (tests/two.mjs), with a
// microphone the browser stands in, and Scribe's socket stood in.
//   vite build && node tests/ask-speak.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { ana, connect, put, done } = await two(8838), app = ana.app, scribe = { open: null, sound: 0, given: 0, spent: false };
try {
  await ana.ctx.grantPermissions(['microphone', 'clipboard-read', 'clipboard-write']);
  await app.route(/\/api\/hear(\/done|\/log)?$/, (r) => { const p = new URL(r.request().url()).pathname; if (p.endsWith('/done')) scribe.given++; return scribe.spent && r.request().method() === 'POST' && p === '/api/hear' ? r.fulfill({ status: 429, json: { error: 'HEAR_LIMIT' } }) : r.fulfill({ json: p === '/api/hear' && r.request().method() === 'POST' ? { id: 'h1', seconds: 60, url: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime?t=1' } : { ok: true } }); });
  await app.routeWebSocket(/api\.elevenlabs\.io/, (ws) => { scribe.open = ws; ws.onMessage((m) => { if (JSON.parse(m).message_type === 'input_audio_chunk') scribe.sound++; }); ws.onClose(() => { if (scribe.open === ws) scribe.open = null; }); });
  const hears = async () => { scribe.sound = 0; await until(() => scribe.open && scribe.sound > 2, 'the sound going to Scribe'); }, heard = (type, text) => scribe.open.send(JSON.stringify({ message_type: type + '_transcript', text }));
  const speak = ana.over.getByRole('button', { name: 'Speak' }), inLine = () => app.locator('.saying-said').textContent(), said = async () => (await ana.j(`/api/pages/${boats}/asks`)).mine.map((a) => a.words);
  connect(ana); const boats = await put(ana, 'Paper boats', work('Paper boats', '#1F4B5A', '#fff')); await ana.play(boats);

  // ---- In the line, where a mark of a clock was.
  await ana.open(); const at = await speak.boundingBox();
  check(at.width >= 44 && at.height >= 44 && await ana.over.getByRole('button', { name: 'What was said before' }).count() === 0, 'nothing written yet, the line ends in a microphone'); await ana.shot('1-line');
  await speak.click(); await app.locator('.saying-said').waitFor(); check(await inLine() === 'Listening' && await app.evaluate(() => !document.activeElement?.matches('.saying textarea')), 'one press and it listens; the keys are gone'); await ana.shot('2-listens');
  await hears(); heard('partial', 'Make the sea'); await until(async () => /Make the sea/.test(await inLine()), 'the words in the line'); await ana.shot('3-heard');
  heard('committed', 'Make the sea warmer, like evening'); heard('partial', 'and let the boats go slower, one after another, so that I can watch each of them'); await until(async () => /each of them/.test(await inLine()), 'all of them');
  const long = await app.evaluate(() => { const p = document.querySelector('.saying-said'), l = document.querySelector('.saying-field').getBoundingClientRect(), b = p.getBoundingClientRect(); return { all: p.scrollWidth <= p.clientWidth && p.scrollHeight <= p.clientHeight, over: b.bottom <= l.top, lines: Math.round((b.height - 16) / 32), tall: l.height }; });
  check(long.all && long.over && long.lines > 2 && long.tall === 56, 'all that is heard is in sight, large over the field, which stays as high as it was: ' + JSON.stringify(long)); await ana.shot('4-long');
  heard('committed', 'and let the boats go slower.'); await until(() => app.locator('.saying button[data-rests]').count(), 'the ring'); await app.waitForTimeout(700); await ana.shot('5-quiet');
  await ana.over.waitFor({ state: 'detached', timeout: 6000 }); await until(async () => await ana.says() === 'Not with Claude yet', 'how it stands');
  check((await said())[0] === 'Make the sea warmer, like evening and let the boats go slower.', 'gone quiet, it goes, with no other press'); await until(() => scribe.given === 1 && !scribe.open, 'the hearing given back'); check(true, 'the microphone is let go'); await ana.shot('6-said');

  // ---- From the work set back, in one press; and written on, where it was not what they meant.
  const cranes = await put(ana, 'Paper cranes', work('Paper cranes', '#5A3A1F', '#fff')); await ana.play(cranes); await ana.back(); await ana.shot('7-back');
  await ana.press('Speak'); await app.locator('.saying-said').waitFor(); await hears(); heard('partial', 'Fewer cranes'); await until(async () => /Fewer cranes/.test(await inLine()), 'the words');
  check(true, 'set back, its line hears in one press'); await app.locator('.saying-field').click({ position: { x: 120, y: 24 } });
  await until(async () => await ana.line.inputValue() === 'Fewer cranes', 'theirs to write on'); check(await app.evaluate(() => document.activeElement?.matches('.saying textarea')) && await app.locator('.saying-said').count() === 0, 'a press on the words and they are written on, by hand'); await until(() => !scribe.open, 'let go');
  await app.waitForTimeout(1600); check((await ana.j(`/api/pages/${cranes}/asks`)).mine.length === 0, 'and nothing went'); await app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' });

  // ---- Put away, and where nothing can be heard.
  await ana.open(); await ana.line.fill(''); await speak.click(); await hears(); heard('partial', 'No'); await app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' }); await until(() => !scribe.open, 'let go with it'); check((await ana.j(`/api/pages/${cranes}/asks`)).mine.length === 0, 'Escape lets the microphone go and says nothing');
  scribe.spent = true; await ana.open(); await ana.line.fill(''); await speak.click(); await app.getByText('That is all the listening for today').waitFor(); check(await app.locator('.saying-said').count() === 0 && await speak.count() === 1, 'where the day is spent it says so, and the line is there to write in'); await app.keyboard.press('Escape');

  // ---- What was said before is where its words say so.
  await ana.play(boats); await ana.past(); check(/Make the sea warmer/.test(await ana.talk.textContent()), 'what they said and what came of it is one row of the work\'s More'); await ana.shot('8-past');
  check(ana.errors.length === 0, 'nothing threw ' + ana.errors.join());
} finally { await done(); }
