// Two works put together (CONTEXT.md Ask, src/ask/second.ts): a plus in the line, the works one could mean over it, one press and
// it lies on the corner of the work, one more and an AI of theirs has the two. In a real browser on the real worker (tests/two.mjs).
//   vite build && node tests/ask-second.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { ana, ben, connect, put, sql, done } = await two(8839), app = ana.app;
try {
  connect(ana); const ids = {};
  for (const [n, g, i] of [['Night harbour', '#101C33', '#FFD27A'], ['Paper cranes', '#5A3A1F', '#fff'], ['Snow', '#DDE7F0', '#23405C'], ['Paper boats', '#F4EAD8', '#23405C']]) ids[n] = await put(ana, n, work(n, g, i));
  const theirs = await put(ben, 'Lanterns', work('Lanterns', '#7A1F2B', '#fff')); await ben.j(`/api/pages/${theirs}/lounge`, 'POST', {}); 
  const boats = ids['Paper boats'], asks = async (id) => (await ana.j(`/api/pages/${id}/asks`)).mine;
  const names = () => ana.over.getByRole('button', { name: /^Put “/ }).evaluateAll((b) => b.map((x) => x.title)), plus = ana.over.getByRole('button', { name: 'Put another work with it' });

  // ---- What one has just seen comes first; one press and it is on the work.
  sql(`UPDATE page_checks SET state = 'passed', found = '${JSON.stringify({ says: [], codes: ['VOID'] }).replace(/"/g, '\\"')}' WHERE page_id = '${boats}'`); const chips = () => ana.over.locator('.saying-chip').allTextContents();
  await ana.play(ids['Night harbour']); await ana.play(boats); await ana.open(); await until(async () => (await chips()).includes('Fill the empty part'), 'what a look found of the work alone'); await plus.waitFor(); const at = await plus.boundingBox();
  check(at.width >= 44 && at.height >= 44, 'beside the mark of the AI, a plus, with no empty frame round it to be filled ' + JSON.stringify(at)); await ana.shot('1-line');
  await plus.click(); await until(async () => (await names()).length === 3, 'the works'); check((await names())[0] === 'Night harbour', 'what they had on the stage before it is first'); check(!(await names()).includes('Paper boats'), 'the others of theirs are there as cards, and not the one that plays: ' + await names()); await ana.shot('2-works');
  await ana.over.getByRole('button', { name: 'Put “Night harbour” with it' }).click(); const card = ana.over.getByRole('button', { name: 'Take “Night harbour” off' }); await card.waitFor(); await ana.shot('3-on-it');
  const lies = await until(async () => { const l = await app.evaluate(() => { const c = document.querySelector('.second').getBoundingClientRect(), s = document.querySelector('.scene > .stage').getBoundingClientRect(), l = document.querySelector('.saying-line').getBoundingClientRect(); return { over: c.left < s.right && c.right > s.left && c.top > s.top + s.height / 2 && c.top < s.bottom, clear: c.bottom <= l.top, in: c.right <= innerWidth }; }); return l.over && l.clear && l.in && l; }, 'it to come to rest on the corner of the work');
  check(lies.over, 'it lies on the corner of the work, clear of the line ' + JSON.stringify(lies));
  check(await ana.line.getAttribute('placeholder') === 'Put them together' && await ana.over.getByRole('button', { name: 'Put them together' }).count() === 1, 'and nothing need be written'); check((await chips()).length === 0, 'what is to be mended in the one alone is not offered for the two: ' + await chips());
  // Put away and called back, it is there still; a press takes it off.
  await app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' }); await ana.open(); check(await card.count() === 1, 'put away and called back, it lies there still'); await card.click(); check(await card.count() === 0 && await plus.count() === 1, 'a press takes it off');
  await plus.click(); await ana.over.getByRole('button', { name: 'Put “Night harbour” with it' }).click(); await card.waitFor(); await app.waitForTimeout(500);
  await ana.over.getByRole('button', { name: 'Put them together' }).click(); await ana.over.waitFor({ state: 'detached', timeout: 6000 }); await until(ana.says, 'how it stands'); await ana.shot('4-said');
  const [ask] = await asks(boats); check(ask.words === 'Put these two together' && ask.with.title === 'Night harbour', 'one press more and it is said'); check(await app.locator('.ask-bar .ask-with').count() === 1, 'the line has the other one in it');

  // ---- Their AI has the two, and what it makes comes up where they are.
  const told = await ana.ai('take_ask', { id: ask.id }); check(told.includes(ids['Night harbour']) && told.includes('"Night harbour"'), 'their AI is told which two');
  await ana.ai('update_page', { id: boats, ask: ask.id, html: work('Boats at night', '#101C33', '#F4EAD8'), change_description: 'The boats are in the harbour' });
  await until(async () => (await ana.stage())?.name === 'Boats at night', 'the two as one', 25_000); await ana.shot('5-came'); await ana.press('Keep'); await until(async () => (await ana.j(`/api/pages/${boats}/details`)).with?.[0]?.title === 'Night harbour', 'kept, it names the other'); check(true, 'kept, its Details name the other');
  check((await ana.j(`/api/pages/${ids['Night harbour']}/details`)).with === undefined, 'and the other is as it was');

  // ---- From its More, in words; and by hand, with words of their own.
  await ana.play(ids.Snow); await ana.back(); await app.locator('.app[data-back] .rail').getByRole('button', { name: 'More' }).click(); await app.getByRole('button', { name: 'Put another work with it' }).click(); await until(async () => (await names())[0] === 'Paper boats', 'what was on the stage last, first'); check(true, 'its More has it in words, and what they last had on the stage is first'); await ana.shot('6-more');
  await ana.over.getByRole('button', { name: 'Put “Paper boats” with it' }).click(); await ana.line.fill('Let it snow on the boats'); await app.keyboard.press('Enter'); await ana.over.waitFor({ state: 'detached', timeout: 6000 });
  await until(async () => (await asks(ids.Snow))[0]?.words === 'Let it snow on the boats', 'kept'); check((await asks(ids.Snow))[0].with.page === boats, 'said in their own words, with the other one');
  check(ana.errors.length === 0, 'nothing threw ' + ana.errors.join());
} finally { await done(); }
