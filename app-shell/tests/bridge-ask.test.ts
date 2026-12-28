import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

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
    expect(pages).toMatch(/frames\.current\[p\.id\] = el; bridgeAsk\.current\.delete\(p\.id\);/);
    expect(pages).toMatch(/frames\.current\[id\] = el; take\(id, el\); drewIn\(id, el\); bridgeAsk\.current\.delete\(id\);/);
    expect(pages).toMatch(/letGo\.current\[current\.id\] = Date\.now\(\); bridgeAsk\.current\.delete\(current\.id\);/);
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
