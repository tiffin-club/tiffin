import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asks, type Ask } from '../src/ask/asks.js';
import { checkPage } from '../src/page/checks.js';
import { linkKey } from '../src/page/link.js';
import { patchData, updatePage } from '../src/page/bundle.js';
import { fakeClock, html, ORIGIN, world, type Box } from './look-world.js';

/*
 * A change an app sends to a work others can reach (src/page/confirm.ts): since 2026-12-28 it lands by itself once its
 * check passes, as a new work goes to the Lounge by itself — the person is not asked to approve every fix. It waits for
 * their word (Everyone, CONTEXT.md) only where it brings something of somebody's own the work did not have before,
 * or where the person asked to see it first (hold true). Held, it is their alone until they keep it: the link, the
 * Lounge, the chat's player and a spin-off all have the page as it was.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
type Held = { change: string; said?: string; app?: string; before: number | string; ready: boolean };
const QUICK: Box = { phone: 1000, rest: 30_000 }, SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

/** A page of the maker's, its look passed, reached by its link. */
async function up(more: Record<string, unknown> = {}, box: Partial<Box> = {}): Promise<{ w: W; id: string; k: string }> {
  const w = world({ ...QUICK }, { VAULT_SECRET: SECRET }), id = ((await w.put({ data: { n: 1 }, ...more })).out[0] as { id: string }).id;
  await w.rest();
  Object.assign(w.b, box);
  return { w, id, k: `?k=${encodeURIComponent((await linkKey(w.env, id, 1)) ?? '')}` };
}
type Said = { out: { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, unknown> } };
const send = async (w: W, id: string, word: string, more: Record<string, unknown> = {}): Promise<Said['out']> => ((await w.call('update_page', { id, html: html(word), change_description: `Now ${word}`, ...more })) as Said).out;
const plays = async (w: W, id: string, who: 'maker' | null, q = ''): Promise<string> => /<h1>(\w+)<\/h1>/.exec(await (await w.web(`/play/${id}${q}`, {}, who)).text())?.[1] ?? 'none';
const on = async (w: W, id: string): Promise<{ held?: Held; mine: Ask[] }> => (await asks(new Request(`${ORIGIN}/api/pages/${id}/asks`, { headers: { cookie: 'tf_sess=tok1tok1tok1tok1' } }), w.env))!.json();
const says = async (w: W, id: string, body: object, who: 'maker' | null = 'maker'): Promise<[number, Record<string, unknown>]> => { const r = (await w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify(body) }, who))).out; return [r.status, await r.json() as Record<string, unknown>]; };
const versions = (w: W, id: string): number => (w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(id) as { n: number }).n;
const apart = (w: W): string[] => [...new Set([...w.kept.keys()].filter((k) => k.startsWith('next/')).map((k) => k.split('/')[2]!))];

describe('what a work stands on, while a change of it waits', () => {
  it('is to its maker what the change stands on, its list and its code, and to anyone else what the page does', async () => {
    const { w, id, k } = await up(), lib = (n: string): object => ({ name: n, url: `https://github.com/ana/${n}`, license: 'MIT' }), of = async (who: 'maker' | null, q = '') => { const d = await (await w.web(`/api/pages/${id}/details${q}`, {}, who)).json() as { openSource?: { name: string }[]; found?: { name: string }[] }; return [d.openSource?.map((o) => o.name) ?? [], d.found?.map((o) => o.name) ?? []]; };
    expect(await of('maker')).toEqual([[], []]);
    await send(w, id, 'Two', { html: html('Two').replace('</body>', '<script type="module">import "https://esm.sh/three@0.170"</script></body>'), hold: true, open_source: [lib('waves')] }); await w.rest();
    expect((await on(w, id)).held).toBeTruthy();
    expect([await of('maker'), await of(null, k)]).toEqual([[['waves'], ['three.js']], [[], []]]);
    await says(w, id, { do: 'keep', change: (await on(w, id)).held!.change }); await w.rest();
    expect(await of(null, k)).toEqual([['waves'], ['three.js']]);
  });
});

describe('a change an app sends to a work others can reach lands by itself (opt-out)', () => {
  it('goes live under the same link once its check passes: no Everyone, no question to the person', async () => {
    const { w, id, k } = await up(), out = await send(w, id, 'Two', { title: 'Second' });
    expect(out.isError).toBeFalsy();
    expect(out.content[0]!.text).toMatch(/is changed under the same link/);
    expect(out.content[0]!.text).not.toMatch(/press Everyone|they alone see it/);
    expect(out.structuredContent).not.toHaveProperty('waits_for');
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k), versions(w, id)]).toEqual(['Two', 'Two', 2]);
    await w.rest();
    expect([await plays(w, id, null, k), versions(w, id), apart(w), (await on(w, id)).held]).toEqual(['Two', 2, [], undefined]);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'Second' });
  });

  it('in the Lounge lands once every screen has played it; until then the page plays as it was', async () => {
    const { w, id, k } = await up({ lounge: true });
    await send(w, id, 'Two', { title: 'Second' });
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k), versions(w, id)]).toEqual(['Two', 'Front', 1]);
    await w.rest();
    expect([await plays(w, id, null, k), versions(w, id), apart(w)]).toEqual(['Two', 2, []]);
    expect(w.raw.prepare('SELECT title, cover FROM pages WHERE id = ?').get(id)).toMatchObject({ title: 'Second' });
  });

  it('a change that did not pass its look is not kept: the page goes on as it was', async () => {
    const { w, id, k } = await up({ lounge: true }, { phone: 40_000, errors: ['x is not defined'] });
    await send(w, id, 'Broken'); await w.rest();
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k), versions(w, id)]).toEqual(['Front', 'Front', 1]);
  });
});

describe('a change that waits for the person\'s word: something of somebody\'s own, or where they asked to see it first', () => {
  it('holds where the agent says personal, and plays for its owner alone until they keep it, and by its link as it was', async () => {
    const { w, id, k } = await up(), out = await send(w, id, 'Two', { title: 'Second', personal: ['name'] });
    expect(out.isError).toBeFalsy();
    expect(out.content[0]!.text).toMatch(/they alone see it until they press Everyone/);
    expect(out.structuredContent).toMatchObject({ held: true, waits_for: 'the person' });
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k)]).toEqual(['Two', 'Front']);
    await w.rest();
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k), versions(w, id)]).toEqual(['Two', 'Front', 1]);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'Banff' });
    const { held } = await on(w, id);
    expect(held).toMatchObject({ said: 'Now Two', app: 'Claude', before: 1, ready: true });
    expect(await says(w, id, { change: held!.change, do: 'keep' })).toEqual([200, { ok: true, kept: true, version: 2, before: 1 }]);
    expect([await plays(w, id, null, k), versions(w, id), apart(w), (await on(w, id)).held]).toEqual(['Two', 2, [], undefined]);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'Second' });
  });

  it('holds where tiffin itself reads something of somebody\'s own the work did not have, even when the agent said []', async () => {
    const { w, id, k } = await up(), out = await send(w, id, '010-2345-6789', { personal: [] });
    expect(out.content[0]!.text).toMatch(/press Everyone/);
    expect(await plays(w, id, null, k)).toBe('Front');
    expect((await w.call('page_status', { id })) as Said).toMatchObject({ out: { content: [{ text: expect.stringMatching(/waits for the person's word/) }] } });
  });

  it('does not hold again for something of somebody\'s own the work already had', async () => {
    const { w, id, k } = await up({ html: html('Call 010-2345-6789') });
    const out = await send(w, id, 'Two');
    expect(out.content[0]!.text).not.toMatch(/press Everyone/);
    expect(await plays(w, id, null, k)).toBe('Two');
  });

  it('holds where the person asked to see it first (hold true)', async () => {
    const { w, id, k } = await up(), out = await send(w, id, 'Two', { hold: true });
    expect(out.content[0]!.text).toMatch(/press Everyone/);
    expect(await plays(w, id, null, k)).toBe('Front');
  });

  it('says to the app that sent it whose word it waits for, and never that it is up', async () => {
    const { w, id } = await up(), said = (await send(w, id, 'Two', { hold: true })).content[0]!.text;
    expect(said).toMatch(/they alone see it/i); expect(said).toMatch(/press Everyone/);
    expect(said).not.toMatch(/is changed under the same link|by itself once its check passes/);
    await w.rest();
    const stands = ((await w.call('page_status', { id })) as Said).out.content[0]!.text;
    expect(stands).toMatch(/waits for the person's word/); expect(stands).not.toMatch(/screens and it plays\./);
    // It is no version yet, and no tool of an app's says yes for them.
    expect(((await w.call('list_page_versions', { id })) as Said).out.content[0]!.text).toMatch(/waits for the person's word[^]*version 1 \(now\)/);
  });

  it('in the Lounge keeps its title, its picture and what plays there; a spin-off is made of that', async () => {
    const { w, id } = await up({ lounge: true });
    await send(w, id, 'Two', { title: 'Second', hold: true }); await w.rest();
    expect(await plays(w, id, null)).toBe('Front');
    expect(w.raw.prepare('SELECT title, cover FROM pages WHERE id = ?').get(id)).toMatchObject({ title: 'Banff' });
    expect(w.text(`pages/${id}/index.html`)).toContain('Front');
  });

  it('is kept by its owner alone, by its own name, and once however often it is pressed', async () => {
    const { w, id } = await up(); await send(w, id, 'Two', { hold: true }); await w.rest();
    const change = (await on(w, id)).held!.change;
    expect((await says(w, id, { change, do: 'keep' }, null))[0]).toBe(401);
    expect(await says(w, id, { change: '0'.repeat(20), do: 'keep' })).toEqual([409, { error: 'MOVED' }]);
    const both = await w.timed(() => Promise.all([1, 2].map(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify({ change, do: 'keep' }) }))));
    expect(both.out.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(versions(w, id)).toBe(2);
  });

  it('kept before its look is in lands at once where the phone has played it, and in the Lounge once every screen has', async () => {
    for (const lounge of [false, true]) {
      const { w, id, k } = await up({ lounge }, { rest: 60_000 });
      await send(w, id, 'Two', { hold: true });
      const { held } = await on(w, id);
      expect([lounge, held!.ready]).toEqual([lounge, !lounge]);
      expect(await says(w, id, { change: held!.change, do: 'keep' })).toMatchObject([200, { ok: true, kept: !lounge }]);
      expect(await plays(w, id, null, k)).toBe(lounge ? 'Front' : 'Two');
      await w.rest();
      expect([await plays(w, id, null, k), versions(w, id), apart(w)]).toEqual(['Two', 2, []]);
    }
  });

  it('is not played until its owner says yes; in the Lounge it is then, and one that does not pass leaves the page as it was', async () => {
    const { w, id } = await up({ lounge: true }), calls = w.n.calls;
    Object.assign(w.b, { errors: ['x is not defined'] });
    await send(w, id, 'Broken', { hold: true }); const change = (await on(w, id)).held!.change; await w.rest();
    expect([w.n.calls, await plays(w, id, 'maker'), w.page(id).lounge_at !== null]).toEqual([calls, 'Broken', true]);
    expect(await says(w, id, { change, do: 'keep' })).toMatchObject([200, { ok: true, kept: false }]); await w.rest();
    expect([w.n.calls > calls, await plays(w, id, 'maker'), await plays(w, id, null), (await on(w, id)).held]).toEqual([true, 'Front', 'Front', undefined]);
    expect((await says(w, id, { change, do: 'keep' }))[0]).toBe(409);
  });

  it('however often its agent changes it, wakes one look: that of the one its owner keeps', async () => {
    const { w, id } = await up({ lounge: true }), one = w.n.calls;
    for (const word of ['Two', 'Three', 'Four', 'Five']) { await send(w, id, word, { hold: true }); await w.rest(); }
    expect(w.n.calls).toBe(one);
    await says(w, id, { change: (await on(w, id)).held!.change, do: 'keep' }); await w.rest();
    expect([await plays(w, id, null), w.n.calls]).toEqual(['Five', one * 2]);
  });

  it('that a person at tiffin has to open waits for both: whichever yes comes last lands it', async () => {
    for (const first of ['tiffin', 'owner']) {
      // Its own look is still going, however slow the machine: over by now, it would be known to pass, and the owner's yes alone would do.
      const { w, id } = await up({ lounge: true }, { rest: 60_000 }); await send(w, id, 'Two', { hold: true });
      const change = (await on(w, id)).held!.change;
      w.raw.prepare("UPDATE page_checks SET state = 'stuck', next_at = 0 WHERE page_id = ?").run(id);
      const plays0 = async (): Promise<void> => { w.raw.prepare("UPDATE page_checks SET eye = 'plays', state = 'waiting', next_at = 0 WHERE page_id = ?").run(id); await w.timed(() => checkPage(w.env, id)); await w.rest(); };
      const yes = (): Promise<unknown> => says(w, id, { change, do: 'keep' });
      await (first === 'tiffin' ? plays0 : yes)();
      expect([first, await plays(w, id, null), versions(w, id)]).toEqual([first, 'Front', 1]);
      await (first === 'tiffin' ? yes : plays0)(); await w.rest();
      expect([first, await plays(w, id, null), versions(w, id), apart(w)]).toEqual([first, 'Two', 2, []]);
    }
  });

  it('is let go of, brought back, and kept then', async () => {
    const { w, id, k } = await up(); await send(w, id, 'Two', { hold: true }); await w.rest();
    const change = (await on(w, id)).held!.change;
    expect((await says(w, id, { change, do: 'undo' }))[0]).toBe(200);
    expect([await plays(w, id, 'maker'), (await on(w, id)).held]).toEqual(['Front', undefined]);
    expect((await says(w, id, { change, do: 'back' }))[0]).toBe(200);
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k)]).toEqual(['Two', 'Front']);
    await says(w, id, { change, do: 'keep' });
    expect(await plays(w, id, null, k)).toBe('Two');
  });
});

describe('one change upon another, neither kept', () => {
  it('is seen against the one before it, and undone to it; that one can be kept', async () => {
    const { w, id, k } = await up(); await send(w, id, 'Two', { hold: true }); await w.rest(); const one = (await on(w, id)).held!.change;
    await send(w, id, 'Three'); await w.rest(); const { held } = await on(w, id);
    expect(held).toMatchObject({ said: 'Now Three', before: one });
    expect([await plays(w, id, 'maker'), await plays(w, id, 'maker', `?was=${one}`), await plays(w, id, null, k)]).toEqual(['Three', 'Two', 'Front']);
    // No one else is played it by its name.
    expect(await plays(w, id, null, `${k}&was=${one}`)).toBe('Front');
    await says(w, id, { change: held!.change, do: 'undo' });
    expect([await plays(w, id, 'maker'), (await on(w, id)).held!.change]).toEqual(['Two', one]);
    await says(w, id, { change: one, do: 'keep' });
    expect([await plays(w, id, null, k), versions(w, id), apart(w)]).toEqual(['Two', 2, []]);
  });

  it('undone to the one before it, that one is the one played as it is kept', async () => {
    const { w, id } = await up({ lounge: true }); await send(w, id, 'Two', { hold: true }); await w.rest(); const one = (await on(w, id)).held!.change;
    await send(w, id, 'Three'); await w.rest();
    // Its agent reads the last one, which is what it goes on from.
    expect(((await w.call('get_page_source', { id })) as Said).out.content.map((c) => c.text).join()).toContain('<h1>Three</h1>');
    await says(w, id, { change: (await on(w, id)).held!.change, do: 'undo' });
    expect([await plays(w, id, 'maker'), (await on(w, id)).held!.change]).toEqual(['Two', one]);
    expect((await says(w, id, { change: one, do: 'keep' }))[0]).toBe(200); await w.rest();
    expect(await plays(w, id, null)).toBe('Two');
  });

  it('made by whoever changes the page next is held too, so what is not kept is in nothing others see', async () => {
    const { w, id, k } = await up(); await send(w, id, 'Two', { hold: true, assets: [{ name: 'a.css', base64: btoa('b{}') }] }); await w.rest();
    const [out] = (await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Three') }))).out;
    expect(out).toMatchObject({ held: true }); await w.rest();
    expect([await plays(w, id, null, k), w.kept.has(`pages/${id}/assets/a.css`)]).toEqual(['Front', false]);
  });
});

describe('what comes to a page while a change waits for its owner', () => {
  it('data of the change is the change\'s, and is not shown to anyone else', async () => {
    const { w, id } = await up(); await send(w, id, 'Two', { data: { m: [1] }, hold: true }); await w.rest();
    await w.call('set_page_data', { id, data: { m: [2] } });
    expect(JSON.parse(w.text(`pages/${id}/data.json`))).toEqual({ n: 1 });
    expect(await (await w.web(`/api/pages/${id}/load`)).json()).toMatchObject({ data: { m: [2] } });
    await says(w, id, { change: (await on(w, id)).held!.change, do: 'keep' });
    expect(JSON.parse(w.text(`pages/${id}/data.json`))).toEqual({ m: [2] });
  });

  it('what the page\'s pipe brought while it waited is not taken back by it', async () => {
    const { w, id } = await up({ data: { n: 1, note: 'old' } });
    const source = { kind: 'api', url: 'https://api.example.com/n', gives: ['a number'], pick: ['n'], into: { n: 'n' }, page: id };
    w.raw.prepare('UPDATE tracks SET upkeep = ? WHERE id = (SELECT track_id FROM pages WHERE id = ?)').run(JSON.stringify({ grows: 'one', watch: ['n'], note: 'kept', sources: [source] }), id);
    await send(w, id, 'Two', { data: { n: 2, note: 'new' }, hold: true }); await w.rest();
    await w.timed(() => patchData(w.env, 'g_1', id, { n: 9, note: 'old' }, 'pipe', null, ['n']));
    // The page as it plays for the rest goes on being kept up; the change is as it was sent.
    expect(JSON.parse(w.text(`pages/${id}/data.json`)!)).toEqual({ n: 9, note: 'old' });
    await says(w, id, { change: (await on(w, id)).held!.change, do: 'keep' });
    expect(JSON.parse(w.text(`pages/${id}/data.json`)!)).toEqual({ n: 9, note: 'new' });
  });

  it('a file put to it joins it and does not land it', async () => {
    for (const lounge of [false, true]) {
      const { w, id, k } = await up({ lounge }); await send(w, id, 'Two', { hold: true }); await w.rest();
      await w.web(`/api/pages/${id}/assets/a.css`, { method: 'PUT', body: 'b{}' });
      await vi.advanceTimersByTimeAsync(30_000);
      await w.timed(async () => (await import('../src/page/checks.js')).checkPage(w.env, id));
      expect([await plays(w, id, null, k), w.kept.has(`pages/${id}/assets/a.css`)]).toEqual(['Front', false]);
      expect((await says(w, id, { change: (await on(w, id)).held!.change, do: 'keep' }))[1]).toMatchObject({ ok: true, kept: !lounge }); await w.rest();
      expect([await plays(w, id, null, k), w.kept.has(`pages/${id}/assets/a.css`)]).toEqual(['Two', true]);
    }
  });

  it('a wish for the Lounge puts it there as it was, and says so', async () => {
    const { w, id } = await up(); await send(w, id, 'Two', { hold: true }); await w.rest();
    const r = await (await w.web(`/api/pages/${id}/lounge`, { method: 'POST', body: '{"on":true}' })).json();
    expect(r).toMatchObject({ lounge: 'waits', held: true }); await w.rest();
    expect([w.page(id).lounge_at !== null, await plays(w, id, null), await plays(w, id, 'maker')]).toEqual([true, 'Front', 'Two']);
  });
});

describe('what lands at once, as before', () => {
  it('a change of a page nobody else can reach, the person\'s own upload, and a page with no look to wait for', async () => {
    const { w, id } = await up({ private: true });
    await send(w, id, 'Two');
    expect([w.text(`pages/${id}/index.html`).includes('Two'), (await on(w, id)).held]).toEqual([true, undefined]);
    const b = await up(); await b.w.timed(() => updatePage(b.w.env, 'g_1', b.id, { html: html('Mine') }));
    expect(await plays(b.w, b.id, null, b.k)).toBe('Mine');
  });

  it('a change its agent was woken for, and one that answers an ask: both land by themselves', async () => {
    const woken = async (): Promise<{ w: W; id: string; k: string }> => {
      const r = await up(), now = Date.now();
      r.w.raw.prepare("INSERT INTO page_maintainers (page_id, place, mode, trigger, every_s, cooldown_s, max_daily, created_at, updated_at, updated_by) VALUES (?, '', 'agent', 'schedule', 86400, 300, 3, ?, ?, 'person')").run(r.id, now, now);
      r.w.raw.prepare("INSERT INTO page_maintainer_triggers (page_id, place, person_id, reason, state, delivered_at, delivered_to, tries, created_at, expires_at) VALUES (?, '', 'g_1', 'schedule', 'delivered', ?, 'app:Claude', 1, ?, ?)").run(r.id, now, now, now + 86_400_000);
      return r;
    };
    const a = await woken(); await send(a.w, a.id, 'Two');
    expect(await plays(a.w, a.id, null, a.k)).toBe('Two');
    const b = await woken(), ask = ((await (await asks(new Request(`${ORIGIN}/api/pages/${b.id}/asks`, { method: 'POST', headers: { cookie: 'tf_sess=tok1tok1tok1tok1', 'x-tiffin': '1' }, body: '{"words":"Warmer"}' }), b.w.env))!.json()) as { ask: Ask }).ask;
    await b.w.call('take_ask', { id: ask.id }); await send(b.w, b.id, 'Two', { ask: ask.id });
    expect(await plays(b.w, b.id, null, b.k)).toBe('Two');
    // It was answered all the same: the page is not left as one no agent came to.
    expect(b.w.raw.prepare('SELECT state FROM page_maintainer_triggers WHERE page_id = ?').get(b.id)).toEqual({ state: 'done' });
  });
});

describe('what came of an ask: it lands by itself unless it brings something of somebody\'s own', () => {
  const ask = async (w: W, id: string, words: string): Promise<Ask> => ((await (await asks(new Request(`${ORIGIN}/api/pages/${id}/asks`, { method: 'POST', headers: { cookie: 'tf_sess=tok1tok1tok1tok1', 'x-tiffin': '1' }, body: JSON.stringify({ words }) }), w.env))!.json()) as { ask: Ask }).ask;
  it('is the version it became at once, with no keep to wait for', async () => {
    const { w, id } = await up(), a = await ask(w, id, 'Two please');
    await w.call('take_ask', { id: a.id }); await send(w, id, 'Two', { ask: a.id }); await w.rest();
    const made = (await on(w, id)).mine.find((m) => m.id === a.id)!.made;
    expect(made).toEqual({ page: id, version: 2, before: 1 });
  });

  it('that brings something of somebody\'s own waits for the person\'s word, and one undone never claims a later one', async () => {
    const { w, id } = await up(), a = await ask(w, id, 'Two please'), b = await ask(w, id, 'Three please');
    await w.call('take_ask', { id: a.id }); await send(w, id, '010-2345-6789', { ask: a.id, personal: ['contact'] }); await w.rest();
    const one = (await on(w, id)).held!.change, made = async (x: Ask): Promise<unknown> => (await on(w, id)).mine.find((m) => m.id === x.id)!.made;
    expect(await made(a)).toEqual({ page: id, version: null, before: 1, change: one, check: 'yours' });
    await w.call('take_ask', { id: b.id }); await send(w, id, 'Three', { ask: b.id, hold: true }); await w.rest();
    const two = (await on(w, id)).held!.change;
    expect([await made(a), await made(b)]).toEqual([{ page: id, version: null, before: 1, check: 'yours' }, { page: id, version: null, before: one, change: two, check: 'yours' }]);
    await says(w, id, { change: two, do: 'undo' });
    expect(await made(b)).toEqual({ page: id, version: null });
    await says(w, id, { change: one, do: 'keep' });
    expect([await made(a), await made(b)]).toEqual([{ page: id, version: 2, before: 1 }, { page: id, version: null }]);
  });

  it('a second AI that read the page before the first one\'s change is told to read it again, once', async () => {
    const { w, id } = await up(), a = await ask(w, id, 'Warmer'), b = await ask(w, id, 'Slower');
    await w.call('take_ask', { id: a.id }); await w.call('take_ask', { id: b.id });
    await send(w, id, 'Warm', { ask: a.id }); await w.rest();
    const late = await send(w, id, 'Slow', { ask: b.id });
    expect([late.content[0]!.text.includes('the page moved on since you took this ask ("Now Warm")')]).toEqual([true]);
    expect(await plays(w, id, 'maker')).toBe('Warm');
    expect((await send(w, id, 'Both', { ask: b.id })).isError).toBeFalsy();
    expect(await plays(w, id, 'maker')).toBe('Both');
  });
});

describe('what everyone has is its owner\'s alone again', () => {
  it('goes back for everyone else, waits for the same press, and loses no version', async () => {
    const { w, id, k } = await up(); await send(w, id, 'Two', { title: 'Second' }); await w.rest();
    expect(await says(w, id, { do: 'only', version: 2, before: 1 }, null)).toEqual([401, { error: 'SIGN_IN' }]);
    expect((await says(w, id, { do: 'only', version: 1, before: 1 }))[0]).toBe(409);
    expect((await says(w, id, { do: 'only', version: 2, before: 1 }))[0]).toBe(200);
    const held = (await on(w, id)).held!;
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k), versions(w, id), held.ready]).toEqual(['Two', 'Front', 3, true]);
    expect((await says(w, id, { change: held.change, do: 'keep' }))[1]).toMatchObject({ ok: true, kept: true });
    expect([await plays(w, id, null, k), versions(w, id), apart(w)]).toEqual(['Two', 4, []]);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'Second' });
  });
});
