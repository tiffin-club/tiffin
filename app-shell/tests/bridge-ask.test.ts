import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { askFrames } from '../web/src/askframe.js';
import { lineOf, QUIET_MS } from '../web/src/asking.js';

/*
 * tiffin.ask(words, {label}) in the bridge (src/play/bridge.client.js): a button in a page proposes words for the person to
 * send to their own AI, in a tap while they play the page; the page never sends by itself. The app still decides (PageAsk.tsx).
 * Two things are the bridge's alone: the name it gives this document as it loads (an ask without it is the page's own
 * message, and refused), and the work's one-time ticket for words it proposes (src/ask/ticket.ts), put in the page as served.
 */
const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const ask = src.slice(src.indexOf('var ASK_MOST'), src.indexOf('// Devices: what a frame with no origin'));

function run(opts: { focused?: boolean; activation?: boolean | undefined; ticket?: string } = {}) {
  const said: { op: string; body: unknown }[] = [], listeners: Record<string, (e: { isTrusted?: boolean }) => void> = {};
  let now = 1000;
  const win: Record<string, unknown> = {
    ADD: { call: (_w: unknown, k: string, f: (e: { isTrusted?: boolean }) => void) => { listeners[k] = f; } },
    window: {}, performance: { now: () => now },
    navigator: opts.activation === undefined ? {} : { userActivation: { isActive: opts.activation } },
    TICKET: opts.ticket ?? '', focused: opts.focused ?? true,
    failed: (code: string, message?: string) => Object.assign(new Error(message || code), { code }),
    ask: (op: string, body: unknown) => { said.push({ op, body }); return Promise.resolve({ ask: { id: 'ak_000000000001' } }); },
  };
  win.window = win;
  runInNewContext(`${ask}\nwindow.tiffinAsk = pageAsk;`, win);
  const call = win.tiffinAsk as (words: unknown, opts?: unknown) => Promise<unknown>;
  return { said, call, at: (t: number) => { now = t; }, gesture: (k = 'pointerdown') => listeners[k]!({ isTrusted: true }), now: () => now };
}

describe('tiffin.ask in the bridge', () => {
  it('refuses no words, or more than are read at a glance, before the app is told', async () => {
    const r = run({ activation: true });
    for (const words of [undefined, null, 7, '', '   \n ', 'x'.repeat(301)]) await expect(r.call(words)).rejects.toMatchObject({ code: 'BAD_WORDS' });
    expect(r.said).toEqual([]);
  });
  it('is asked only while the person plays the page, and in a tap by them', async () => {
    await expect(run({ focused: false, activation: true }).call('Angle A')).rejects.toMatchObject({ code: 'OFF_STAGE' });
    const r = run({ focused: true, activation: false });
    await expect(r.call('Angle A')).rejects.toMatchObject({ code: 'NO_GESTURE' });
    expect(r.said).toEqual([]);
    r.gesture(); // a trusted press, inside the last 1500 ms
    await expect(r.call('  Angle   A\nlike this ', { label: '  Angle   A ' })).resolves.toEqual({ ask: { id: 'ak_000000000001' } });
    expect(r.said).toEqual([{ op: 'ask', body: { words: 'Angle A like this', label: 'Angle A' } }]);
    r.at(r.now() + 1501);
    await expect(r.call('Angle B')).rejects.toMatchObject({ code: 'NO_GESTURE' });
    r.gesture('click'); // a click is a tap too
    await expect(r.call('Angle B', { label: 'x'.repeat(200) })).resolves.toBeTruthy();
    expect((r.said[1]!.body as { label: string }).label.length).toBe(60);
  });
  it('takes no browser activation for a tap: a synthetic click after a real one, however recent the browser calls it active, is refused', async () => {
    const r = run({ activation: true }); // navigator.userActivation.isActive, as for ~5 s after any real tap on the page
    await expect(r.call('Angle A')).rejects.toMatchObject({ code: 'NO_GESTURE' });
    expect(r.said).toEqual([]);
    expect(ask).not.toContain('userActivation');
  });
  it('carries the work\'s one-time ticket in the words it proposes, and nothing where the page was served with none', async () => {
    const r = run({ ticket: 'zz1.abcd0123abcd0123.sig' }); r.gesture();
    await expect(r.call('Angle A')).resolves.toBeTruthy();
    expect(r.said[0]!.body).toEqual({ words: 'Angle A', ticket: 'zz1.abcd0123abcd0123.sig' });
    const bare = run(); bare.gesture(); await bare.call('Angle A');
    expect(bare.said[0]!.body).toEqual({ words: 'Angle A' });
  });
  it('names itself as it loads, before any line of the page runs, and takes the ticket off the window', () => {
    const block = src.slice(src.indexOf('var TICKET'), src.indexOf('var asked = {}')), said: unknown[] = [], win = { __tiffinAskTicket: 'tk.1.sig' };
    const sandbox: Record<string, unknown> = { window: win, say: (m: unknown) => said.push(m), crypto: undefined, Math };
    runInNewContext(`${block}`, sandbox);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ tiffin: 'bridge', nonce: expect.stringMatching(/^[0-9a-f]{32}$/) as string });
    expect(win.__tiffinAskTicket).toBeUndefined();
  });
  it('is the ask the worker serves, and never posts itself', async () => {
    const { BRIDGE_CLIENT } = await import('../src/play/bridge.gen.js');
    expect(BRIDGE_CLIENT).not.toContain('userActivation');
    expect(BRIDGE_CLIENT).toContain('NO_GESTURE');
    expect(BRIDGE_CLIENT).toContain('BAD_WORDS');
    expect(BRIDGE_CLIENT).toMatch(/ask:[A-Za-z$_]+/);
    expect(BRIDGE_CLIENT).toContain('tiffin:"bridge"');
    expect(BRIDGE_CLIENT).toContain('__tiffinAskTicket');
    expect(ask).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon/);
  });
});

describe('what the app takes an ask from', () => {
  const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
  it('takes an ask only from the bridge of its own frame, carrying the name that bridge gave itself', () => {
    expect(pages).toContain("if (m.tiffin === 'bridge') {");
    expect(pages).toMatch(/typeof m\.nonce === 'string' && \/\^\[0-9a-f\]\{32\}\$\/\.test\(m\.nonce\) && !bridgeAsk\.current\.has\(id\)\) bridgeAsk\.current\.set\(id, m\.nonce\)/);
    expect(pages).toMatch(/if \(typeof m\.nonce !== 'string' \|\| m\.nonce !== bridgeAsk\.current\.get\(id\)\) \{ refuse\(m, e\.source as Window, 'NO_GESTURE'\); return; \}/);
    // A frame made anew, taken from a card, or loaded again by the app is asked for its name again, never keeping the old one.
    // Its frame ref is made once for the page's id (askframe.ts): React 19 calls an inline ref with null and the element again
    // on every render, which forgot the name a moment after the bridge gave it.
    expect(pages).toMatch(/ref=\{frameOf\(p\.id\)\}/);
    expect(pages).not.toMatch(/ref=\{\(el\) => \{ if \(el\) \{ frames\.current\[p\.id\] = el/);
    expect(pages).toMatch(/frames\.current\[id\] = el; take\(id, el\); drewIn\(id, el\); bridgeAsk\.current\.delete\(id\);/);
    expect(pages).toMatch(/letGo\.current\[current\.id\] = Date\.now\(\); bridgeAsk\.current\.delete\(current\.id\);/);
  });
  it('reads the work\'s ticket from the body the bridge sent it in (body.ticket), not only from the top of the message', () => {
    expect(pages).toContain('const b = m.body && typeof m.body === \'object\' ? m.body as { ticket?: unknown } : null, ticket = b?.ticket ?? m.ticket;');
    expect(pages).toMatch(/typeof ticket === 'string' \? \{ ticket \} : \{\}/);
    expect(pages).not.toMatch(/typeof m\.ticket === 'string' \? \{ ticket: m\.ticket \}/);
  });
  it('keeps the name of a page\'s bridge across a React re-render of the stage, and forgets it only when its frame is gone or another took its place', async () => {
    const frames: { current: Record<string, unknown> } = { current: {} }, names = { current: new Map<string, string>() }, gone: string[] = [];
    const frameOf = askFrames(frames, names, (id) => gone.push(id)), el = { of: 'first' }, next = { of: 'next' };
    // The same callback for a page's id each render: React leaves a ref whose function did not change alone.
    expect(frameOf('pg_a')).toBe(frameOf('pg_a'));
    frameOf('pg_a')(el); names.current.set('pg_a', 'a'.repeat(32));
    frameOf('pg_a')(el);
    expect(names.current.get('pg_a')).toBe('a'.repeat(32));
    // Another frame in its place (a newer version of the page): its bridge is asked for its name again.
    frameOf('pg_a')(null); frameOf('pg_a')(next);
    await new Promise((r) => setTimeout(r, 0));
    expect(frames.current['pg_a']).toBe(next); expect(names.current.has('pg_a')).toBe(false); expect(gone).toEqual([]);
    // Gone: the name goes, and what waited on the page is told LEFT.
    names.current.set('pg_a', 'b'.repeat(32)); frameOf('pg_a')(null);
    await new Promise((r) => setTimeout(r, 0));
    expect(gone).toEqual(['pg_a']); expect(names.current.has('pg_a')).toBe(false);
  });
  it('keeps the bridge\'s name through a real React 19 re-render where an inline ref loses it', async () => {
    const { parseHTML } = await import('linkedom'), { createElement, act } = await import('react'), { createRoot } = await import('react-dom/client');
    const { window, document } = parseHTML('<!doctype html><html><body><div id="r"></div></body></html>');
    vi.stubGlobal('window', window); vi.stubGlobal('document', document); vi.stubGlobal('HTMLElement', window.HTMLElement); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const frames: { current: Record<string, unknown> } = { current: {} }, names = { current: new Map<string, string>() };
    const frameOf = askFrames(frames, names, () => undefined);
    // A stage that renders as a page does: a new element of the same page on each render.
    const Stage = ({ tick, inline }: { tick: number; inline?: boolean }) => createElement('div', {
      ...(inline ? { ref: (el: unknown) => { if (el) { frames.current['inline'] = el; names.current.delete('inline'); } else { delete frames.current['inline']; names.current.delete('inline'); } } } : { ref: frameOf('pg_a') as never }), 'data-tick': tick,
    });
    const root = createRoot(document.getElementById('r') as never);
    try {
      await act(async () => root.render(createElement(Stage, { tick: 0 })));
      expect(frames.current['pg_a']).toBeTruthy(); names.current.set('pg_a', 'a'.repeat(32));
      await act(async () => root.render(createElement(Stage, { tick: 1 })));
      expect(names.current.get('pg_a')).toBe('a'.repeat(32));
      // The same stage with an inline ref: React 19 hands it null and the element again, and the name is lost at once.
      await act(async () => root.render(createElement(Stage, { tick: 0, inline: true })));
      names.current.set('inline', 'c'.repeat(32));
      await act(async () => root.render(createElement(Stage, { tick: 1, inline: true })));
      expect(names.current.has('inline')).toBe(false);
    } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
  });
  it('the worker puts the ticket in the page as it serves it, and the bridge reads it there (src/play/bridge.ts)', async () => {
    const { withBridge } = await import('../src/play/bridge.js');
    const html = withBridge('<!doctype html><html><head><title>t</title></head><body><script>window.__x=1</script></body></html>', 'zz1.abcd0123abcd0123.sig');
    expect(html).toContain('<script>window.__tiffinAskTicket="zz1.abcd0123abcd0123.sig"</script>');
    // The ticket is in the page before the bridge and before any line the page wrote, and the bridge reads it and takes it off.
    expect(html.indexOf('__tiffinAskTicket')).toBeLessThan(html.indexOf('NO_GESTURE'));
    expect(html.indexOf('__tiffinAskTicket')).toBeLessThan(html.indexOf('window.__x'));
    expect(withBridge('<!doctype html><html><head></head><body></body></html>')).not.toContain('<script>window.__tiffinAskTicket=');
  });
});

describe('what the ask line says while an AI has it', () => {
  const T = 1_000_000_000, taken = { id: 'ak_000000000001', page: 'pg_1', as: 'pg_1', words: 'Warmer', at: T, state: 'taken' as const, app: 'Claude', taken: T, heard: T };
  it('says what the AI that took it last said of how its work goes (take_ask with working), and that it is on it where it said nothing', () => {
    expect(lineOf({ ...taken, working: { said: 'Making the sea warmer.', at: T + 1000 } }, [], T + 60_000)).toBe('Making the sea warmer.');
    expect(lineOf({ ...taken, model: 'claude-opus-5-6', thinking: 'medium', working: { said: '  Halfway: the sky is warm now.  ', at: T + 1000 } }, [], T + 60_000)).toBe('Halfway: the sky is warm now.');
    expect(lineOf({ ...taken, working: { said: '   ', at: T + 1000 } }, [], T + 60_000)).toBe('Claude is on it');
    expect(lineOf(taken, [], T + 60_000)).toBe('Claude is on it');
    // Gone quiet, it is said so whatever it last said it was doing.
    expect(lineOf({ ...taken, working: { said: 'Making the sea warmer.', at: T } }, [], T + QUIET_MS + 60_000)).toBe('No word from Claude for 11m');
  });
});

describe('how long an ask waits', () => {
  const calls = src.slice(src.indexOf('var asked = {}'), src.indexOf('// tiffin.ask(words, {label})'));
  const at = src.indexOf('var d = e.data;\n    if (e.source !== parent || !d || d.tiffin !== "answer"'), heard = src.slice(src.lastIndexOf('ADD.call(', at), src.indexOf('// Tone:', at));
  function live() {
    const said: { n: number }[] = [], parent = {}; let hear: (e: { source: unknown; data: unknown }) => void = () => undefined;
    const win: Record<string, unknown> = { ADD: { call: (_w: unknown, _k: string, f: typeof hear) => { hear = f; } }, parent, setTimeout, clearTimeout, say: (m: { n: number }) => said.push(m), crypto: undefined, window: {}, NONCE: 'a'.repeat(32) };
    win.window = win; runInNewContext(`${calls}\n${heard}\nwindow.asks = ask;`, win);
    return { ask: win.asks as (op: string, body: unknown) => Promise<unknown>, answer: (m: object) => hear({ source: parent, data: { tiffin: 'answer', n: said.at(-1)!.n, ...m } }) };
  }
  it('is as long as the person reads: once the sheet is up, a Send 15 seconds later is heard', async () => {
    vi.useFakeTimers();
    try {
      const w = live(), sent = w.ask('ask', { words: 'Next' });
      vi.advanceTimersByTime(300); w.answer({ held: true }); vi.advanceTimersByTime(15_000);
      w.answer({ ok: true, body: { ask: { id: 'ak_1' } } }); await expect(sent).resolves.toEqual({ ask: { id: 'ak_1' } });
      const no = w.ask('ask', { words: 'Next' }); w.answer({ held: true }); vi.advanceTimersByTime(60_000); w.answer({ ok: false, body: { error: 'CANCELLED' } }); await expect(no).rejects.toMatchObject({ code: 'CANCELLED' });
    } finally { vi.useRealTimers(); }
  });
  it('is 8 seconds where no sheet came up', async () => {
    vi.useFakeTimers();
    try { const w = live(), none = w.ask('ask', { words: 'Next' }); vi.advanceTimersByTime(8000); await expect(none).rejects.toMatchObject({ code: 'TIMEOUT' }); } finally { vi.useRealTimers(); }
  });
});
