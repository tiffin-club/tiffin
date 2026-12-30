// Words lie the way their own language is read (dir="auto"): from the right in Arabic, from the left in English and Korean, as they are written and
// where they are shown: what is said to a work and its answer's room on a phone, a comment at a desk and under the work's name.
//   vite build && node tests/words-lie.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8897), { ana, ben, sql, BASE } = t, AR = 'اجعل البحر أكثر دفئا، من فضلك.', WORDS = [['English', 'Make the sea warmer, please.', 'ltr'], ['Korean', '바다를 더 따뜻하게 해 주세요.', 'ltr'], ['Arabic', AR, 'rtl']];
try {
  const id = (await ana.j('/api/pages', 'POST', { title: 'Harbour', subject: 'Harbour', color: '#22605a', html: work('Harbour', '#22605a', '#fff') })).id; sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1, remix_ok = 1 WHERE id = '${id}'`); t.connect(ana);
  const lies = (at) => at.evaluate((e) => { const c = getComputedStyle(e); return [c.direction, c.textAlign]; }), is = async (at, way, what) => { const [d, a] = await lies(at); check(d === way && ['start', '-webkit-auto', 'auto'].includes(a), `${what}: ${d}, ${a}`); };
  const typed = async (who, field, where) => { for (const [tongue, words, way] of WORDS) { await field.fill(words); await is(field, way, `${where}, ${tongue} as it is written`); await who.shot(`${where.replace(/\W+/g, '-')}-${tongue}`); } };
  const p = ana.app, b = ben.app; for (const x of [p, b]) x.setDefaultTimeout(8000);
  await ana.play(id); await p.locator('.focus-say').click(); const field = p.locator('textarea[aria-label^="Say what to change"]'); await field.waitFor(); await p.waitForTimeout(900);
  await is(field, 'ltr', 'the field with nothing in it'); await typed(ana, field, 'a word to an AI'); await p.keyboard.press('Enter');
  const said = p.locator('.tk-mine > span:last-child'); await said.waitFor(); await is(said, 'rtl', 'what was said, in the talk'); await ana.shot('said');
  await b.goto(BASE + '/'); await until(() => b.locator('.work .card').count(), 'the Lounge'); await b.waitForTimeout(1200); await b.locator('.work .card').first().click(); await b.locator('.beside-say').click();
  const note = b.getByRole('textbox', { name: 'Comment' }); await note.waitFor(); await typed(ben, note, 'a comment'); await b.keyboard.press('Enter');
  const text = b.locator('.c-text').first(); await text.waitFor(); await is(text, 'rtl', 'the comment, in the list'); await ben.shot('commented');
  await b.locator('.beside-say').click(); await b.locator('.beside-remark').waitFor();
  // It is read anew as the list closes, so the line that stands there first makes way for the same one.
  await until(async () => (await lies(b.locator('.beside-remark')))[0] === 'rtl', 'and under the name, where every line begins at the same edge'); await ben.shot('remark');
  const errors = [...ana.errors, ...ben.errors]; check(!errors.length, `no error in the app ${errors}`); console.log('words-lie: ok'); await t.done(); process.exit(0);
} catch (e) { console.error(e); await Promise.all([ana, ben].map((x) => x.shot('failed'))); await t.done(); process.exit(1); }
