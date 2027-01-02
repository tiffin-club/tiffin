import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { patchData, revertPage, toLounge, updatePage } from '../src/page/bundle.js';
import { checkPage, checksDue, PUT_S } from '../src/page/checks.js';
import { fakeClock, html, world, type Box } from './look-world.js';

/*
 * A change is kept apart until its look passes (src/page/next.ts): the page people play stays as it was, its maker alone
 * sees the change, and the next change is made upon it. So in the Lounge; a page that is not there changes at once.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type Out = { id: string; title: string; held?: true; checking?: string; version?: number; error?: string };
type W = ReturnType<typeof world>;

const FINE: Box = { phone: 1000, rest: 1000 }, SLOW: Partial<Box> = { phone: 40_000, rest: 1000 };
/** A page up and passed, `lounge` in the Lounge, on a box that is then `box`. */
async function up(box: Partial<Box>, lounge = false): Promise<{ w: W; id: string }> {
  const w = world({ ...FINE }), id = ((await w.put({ data: { n: 1 }, lounge: true })).out[0] as Out).id;
  await w.rest();
  expect(w.row(id)!.state).toBe('passed');
  if (!lounge) await toLounge(w.db, id, false);
  Object.assign(w.b, box);
  return { w, id };
}
const change = async (w: W, id: string, b: Record<string, unknown>): Promise<Out> => (await w.timed(() => updatePage(w.env, 'g_1', id, b))).out[0] as Out;
const plays = async (w: W, id: string, who: 'maker' | null, k = ''): Promise<string> => (await w.web(`/play/${id}${k}`, {}, who)).text();
const kept = (w: W): string[] => [...w.kept.keys()].filter((k) => k.startsWith('next/'));

describe('a change whose look is not in yet', () => {
  it('plays for its maker alone, and takes the page\'s place once it passes', async () => {
    const { w, id } = await up(SLOW, true), o = await change(w, id, { html: html('Two'), title: 'Second', data: { n: 2 } });
    expect([o.id, o.title, o.held, o.checking, o.version]).toEqual([id, 'Second', true, 'now', undefined]);
    expect(w.text(`pages/${id}/index.html`)).toContain('Front');
    expect(await plays(w, id, null)).toContain('<h1>Front</h1>');
    expect(await plays(w, id, 'maker')).toContain('<h1>Two</h1>');
    await w.rest();
    expect(await plays(w, id, null)).toContain('<h1>Two</h1>');
    expect(JSON.parse(w.text(`pages/${id}/data.json`))).toEqual({ n: 2 });
    expect([w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id), w.row(id)!.state, kept(w)]).toEqual([{ title: 'Second' }, 'passed', []]);
  });

  it('in the Lounge waits for every screen; elsewhere it is up at once, and is played when the Lounge is wanted', async () => {
    for (const lounge of [true, false]) {
      const { w, id } = await up({ phone: 1000, rest: 60_000 }, lounge);
      const calls = w.n.calls, o = await change(w, id, { html: html('Two') });
      expect([lounge, o.held, o.checking]).toEqual([lounge, lounge || undefined, lounge ? 'now' : 'lounge']);
      expect((await plays(w, id, null)).includes('Two') || !lounge).toBe(!lounge);
      await w.rest();
      expect([w.text(`pages/${id}/index.html`).includes('Two'), w.n.calls > calls, w.row(id)?.state]).toEqual([true, lounge, lounge ? 'passed' : undefined]);
    }
  });

  it('that fails leaves the page as it was, for its maker too, with what was found', async () => {
    const { w, id } = await up({ ...SLOW, errors: ['x is not defined'] }, true);
    await change(w, id, { html: html('Broken') });
    await w.rest();
    expect(w.row(id)!.state).toBe('failed');
    for (const who of ['maker', null] as const) expect(await plays(w, id, who)).toContain('<h1>Front</h1>');
    const said = (await w.call('page_status', { id })).out.content[0]!.text;
    expect(said).toMatch(/Its last change did not pass its check, so the page plays as it was before it\.[^]*x is not defined/);
    // Its agent reads the change it is to fix, and the fix takes the page's place.
    expect((await w.call('get_page_source', { id })).out.content.map((c) => c.text).join()).toContain('<h1>Broken</h1>');
    Object.assign(w.b, { phone: 1000, errors: [] });
    await change(w, id, { html: html('Fixed') });
    await w.rest();
    expect(await plays(w, id, null)).toContain('<h1>Fixed</h1>');
    expect(kept(w)).toEqual([]);
  });

  it('that code alone can refuse is refused, and nothing of it is kept', async () => {
    const { w, id } = await up({}, true), calls = w.n.calls, o = await change(w, id, { html: html('Broken', 'let a = ;') });
    expect([o.error, kept(w), w.row(id)!.state, w.n.calls]).toEqual(['CHECK_FAILED', [], 'passed', calls]);
  });

  it('is played by the clock where the queue lost it', async () => {
    const { w, id } = await up({}, true);
    await change(w, id, { html: html('Two') });
    w.sent.length = 0;
    await checksDue(w.env);
    expect(w.sent).toEqual([{ look: id, delay: 0 }]);
    expect((await w.timed(() => checkPage(w.env, id))).out).toEqual({ state: 'passed' });
    expect(w.text(`pages/${id}/index.html`)).toContain('Two');
  });
});

describe('a change upon a change', () => {
  it('keeps what the one before it sent, and the older look changes nothing', async () => {
    const { w, id } = await up({ phone: 80_000 }, true), file = (name: string, text: string) => ({ name, base64: btoa(text) });
    await change(w, id, { html: html('Two'), title: 'Second', assets: [file('a.css', 'b{color:red}')] });
    // The box is quick again: the look at Three ends while the one at Two still goes on.
    w.b.phone = 30_000;
    await change(w, id, { html: html('Three'), assets: [file('b.css', 'i{color:red}')] });
    expect(new Set(kept(w).map((k) => k.split('/')[2])).size).toBe(1);
    await w.rest();
    expect(await plays(w, id, null)).toContain('<h1>Three</h1>');
    expect([w.kept.has(`pages/${id}/assets/a.css`), w.kept.has(`pages/${id}/assets/b.css`)]).toEqual([true, true]);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'Second' });
    // Two was never the page: the page's past has the first and the third.
    expect(w.count('page_versions')).toBe(2);
  });

  it('gone back from, never takes the page\'s place', async () => {
    const { w, id } = await up(SLOW, true);
    await change(w, id, { html: html('Two') });
    await w.timed(() => revertPage(w.env, 'g_1', id, 1));
    await w.rest();
    expect([await plays(w, id, null).then((t) => t.includes('Front')), kept(w)]).toEqual([true, []]);
  });
});

describe('what comes to a page while a change waits', () => {
  it('data its maker sends goes with a change that has data of its own; a refill is the page\'s', async () => {
    const { w, id } = await up(SLOW, true);
    await change(w, id, { html: html('Two'), data: { m: [1] } });
    const [o, status] = await patchData(w.env, 'g_1', id, { m: [2] });
    expect([status, (o as Out).held, JSON.parse(w.text(`pages/${id}/data.json`))]).toEqual([200, true, { n: 1 }]);
    await patchData(w.env, 'g_1', id, { n: 7 }, 'pipe');
    expect(JSON.parse(w.text(`pages/${id}/data.json`))).toEqual({ n: 7 });
    await w.rest();
    expect(JSON.parse(w.text(`pages/${id}/data.json`))).toEqual({ m: [2] });
  });

  it('a file put to it joins it; a script put to a work in the Lounge is a change of its own', async () => {
    for (const waits of [true, false]) {
      const { w, id } = await up(waits ? SLOW : {}, true);
      if (waits) await change(w, id, { html: html('Two') });
      const put = async (name: string) => (await w.web(`/api/pages/${id}/assets/${name}`, { method: 'PUT', body: 'let a = 1;' })).json();
      expect(await Promise.all([put('a.js'), put('b.js')])).toMatchObject([{ ok: true, held: true }, { ok: true, held: true }]);
      expect(w.kept.has(`pages/${id}/assets/a.js`)).toBe(false);
      expect(w.sent.at(-1)).toEqual({ look: id, delay: PUT_S + 1 });
      await w.rest();
      expect([w.kept.has(`pages/${id}/assets/a.js`), w.kept.has(`pages/${id}/assets/b.js`), kept(w)]).toEqual([true, true, []]);
      expect(w.text(`pages/${id}/index.html`)).toContain(waits ? 'Two' : 'Front');
    }
  });

  it('its files are at an address of its own, and the page\'s where it has none', async () => {
    const { w, id } = await up(SLOW, true), css = (t: string) => [{ name: 'a.css', base64: btoa(t) }];
    await change(w, id, { html: html('Two'), assets: css('b{color:red}') });
    const at = /\/play\/pg_\w+\/(?:~v\w+\/)?~n[a-f0-9]{20}\//.exec(await plays(w, id, 'maker'))![0];
    expect(await (await w.web(at + 'a.css', {}, null)).text()).toBe('b{color:red}');
    expect((await w.web(`/play/${id}/a.css`, {}, null)).status).toBe(404);
    expect((await w.web(`/play/${id}/~n${'0'.repeat(20)}/a.css`, {}, null)).status).toBe(404);
  });
});
